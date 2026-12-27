//! The engine's calls for JavaScript. Trees cross as text, resolved nodes and patches as JSON text.
use std::cell::{Cell, RefCell};
use std::collections::{BTreeSet, HashMap};
use std::rc::Rc;

use engine::values::{entries, from_json, to_json};
use engine::{read_view, Change, Effect, Host, MemorySource, Session, Source, View};
use serde_json::{json, Value as Json};
use ui_tree::{Node, Val};
use wasm_bindgen::prelude::*;
use we_expr::Value;

struct Page(js_sys::Function);

impl Host for Page {
    fn function(&self, name: &str, args: &[Value]) -> Option<Value> {
        let args = Json::Array(args.iter().map(|a| to_json(a).unwrap_or(Json::Null)).collect());
        let answer = self.0.call2(&JsValue::NULL, &name.into(), &args.to_string().into()).ok()?.as_string()?;
        serde_json::from_str(&answer).ok().map(|j| from_json(&j))
    }
}

/// A tree as JSON: `[symbol, value, reference?, children]`.
fn node_json(n: &Node) -> Json {
    let value = n.value.as_ref().and_then(|v| to_json(&engine::values::from_val(v))).unwrap_or(Json::Null);
    json!([n.symbol, value, matches!(n.value, Some(Val::Hole(_))), n.children.iter().map(node_json).collect::<Vec<_>>()])
}

/// Text that reads back as a bare word.
fn bare(s: &str) -> bool {
    s.starts_with(|c: char| c.is_alphabetic()) && !s.contains(|c: char| c.is_whitespace() || "(),\"<>".contains(c)) && !["true", "false", "null"].contains(&s)
}

/// The same back. JSON has one kind of text: names and addresses, under the words of the form, are words.
fn node_from(json: &Json) -> Option<Node> {
    let [symbol, value, reference, children] = json.as_array()?.as_slice() else { return None };
    let symbol = symbol.as_str()?;
    let named = !symbol.contains(|c: char| c.is_lowercase());
    let value = match value {
        Json::String(s) if reference == &Json::Bool(true) => Some(Val::Hole(s.clone())),
        Json::String(s) if named && bare(s) => Some(Val::Word(s.clone())),
        Json::String(s) => Some(Val::Str(s.clone())),
        Json::Number(n) => n.as_f64().map(Val::Num),
        Json::Bool(b) => Some(Val::Bool(*b)),
        _ => None,
    };
    Some(Node { symbol: symbol.into(), value, children: children.as_array()?.iter().map(node_from).collect::<Option<_>>()? })
}

/// A source on the page's side of the port: the same three calls, with trees as JSON text.
#[wasm_bindgen]
extern "C" {
    #[wasm_bindgen(js_namespace = console)]
    fn warn(text: &str);
    pub type PageSource;
    #[wasm_bindgen(method, catch)]
    fn open(this: &PageSource, address: &str, ask: Option<String>) -> Result<Option<String>, JsValue>;
    #[wasm_bindgen(method, catch)]
    fn act(this: &PageSource, action: &str) -> Result<String, JsValue>;
    /// `[next, [[address, tree] or [address, null, shape], …]]`
    #[wasm_bindgen(method, catch)]
    fn changes(this: &PageSource, since: f64) -> Result<String, JsValue>;
}

/// With whether it was said already that its changes can not be read.
struct Port(PageSource, Cell<bool>);

impl Port {
    fn read(text: &str) -> Option<Node> {
        node_from(&serde_json::from_str(text).ok()?)
    }
}

impl Source for Port {
    fn open(&self, address: &str, ask: Option<&Node>) -> Option<Rc<Node>> {
        let text = self.0.open(address, ask.map(|a| node_json(a).to_string())).ok()??;
        Self::read(&text).map(Rc::new)
    }
    fn act(&self, action: &Node) -> Node {
        self.0.act(&node_json(action).to_string()).ok().and_then(|t| Self::read(&t)).unwrap_or_else(|| {
            use ui_tree::vocab::data::{KIND, REFUSAL, WHAT};
            Node::new(REFUSAL).child(Node::with(KIND, Val::Word("unavailable".into()))).child(Node::with(WHAT, Val::Str("the source did not answer".into())))
        })
    }
    fn changes(&self, since: usize) -> (Vec<Change>, usize) {
        let text = self.0.changes(since as f64).unwrap_or_default();
        let (list, next, whole) = read_changes(&text, since);
        if whole {
            self.1.set(false);
        } else if !self.1.replace(true) {
            warn(&format!("a source told of changes that can not be read, so everything is read again: {}", text.chars().take(200).collect::<String>()));
        }
        (list, next)
    }
}

/// A source for a view that is not trusted: it reads as it is, and every action goes to the page first. The page answers
/// with a receipt that has a ticket, asks the person, and tells how it went (`Engine::tell`).
struct Asked {
    inner: Rc<dyn Source>,
    page: js_sys::Function,
    told: Told,
}
type Told = Rc<RefCell<Vec<Node>>>;

impl Source for Asked {
    fn open(&self, address: &str, ask: Option<&Node>) -> Option<Rc<Node>> {
        self.inner.open(address, ask)
    }
    fn act(&self, action: &Node) -> Node {
        let answer = self.page.call1(&JsValue::NULL, &node_json(action).to_string().into()).ok().and_then(|a| a.as_string());
        answer.and_then(|t| Port::read(&t)).unwrap_or_else(|| Node::new(ui_tree::vocab::data::REFUSAL))
    }
    fn changes(&self, since: usize) -> (Vec<Change>, usize) {
        let (mut list, next) = self.inner.changes(since);
        // One session looks at this source, so each answer is told once.
        list.extend(self.told.take().into_iter().map(|t| Change::Put { address: "asked".into(), tree: Rc::new(t) }));
        (list, next)
    }
}

/// Changes as the page's side tells them, and whether all could be read. What can not be read may be anything: then
/// there is also what a source says when everything may be different.
fn read_changes(text: &str, since: usize) -> (Vec<Change>, usize, bool) {
    let one = |c: &Json| -> Option<Change> {
        let address = c.get(0)?.as_str()?.to_string();
        Some(match c.get(2).and_then(Json::as_str) {
            Some(shape) => Change::Gone { address, shape: shape.into() },
            None => Change::Put { address, tree: Rc::new(node_from(c.get(1)?)?) },
        })
    };
    let json: Json = serde_json::from_str(text).unwrap_or(Json::Null);
    let next = json.get(0).and_then(Json::as_u64);
    let told = json.get(1).and_then(Json::as_array);
    let mut list: Vec<Change> = told.into_iter().flatten().filter_map(one).collect();
    let whole = next.is_some() && told.is_some_and(|t| t.len() == list.len());
    if !whole {
        list.push(Change::Put { address: String::new(), tree: Rc::new(Node::new("SPACE")) });
    }
    (list, next.map_or(since, |n| n as usize), whole)
}

/// Every shape an `ASK` names outright, in a view's tree.
fn asked(node: &Node, into: &mut BTreeSet<String>) {
    use ui_tree::vocab::{ASK, OF, VALUE};
    if node.symbol == ASK {
        into.extend(node.get(OF).into_iter().flat_map(|of| of.all(VALUE)).filter_map(|v| v.value.as_ref()?.text().map(String::from)));
    }
    node.children.iter().for_each(|c| asked(c, into));
}

#[wasm_bindgen]
pub struct Engine {
    host: Rc<dyn Host>,
    sources: HashMap<String, Rc<dyn Source>>,
    asks: HashMap<String, Vec<String>>,
    views: HashMap<String, Rc<View>>,
    sessions: HashMap<u32, Session>,
    /// Answers for the sessions whose actions are asked about.
    told: HashMap<u32, Told>,
    next: u32,
}

fn fail(e: impl std::fmt::Display) -> JsError {
    JsError::new(&e.to_string())
}

fn effects(list: Vec<Effect>) -> String {
    Json::Array(list.into_iter().map(|e| json!({ "call": e.call, "profile": e.profile, "name": e.name, "args": e.args })).collect()).to_string()
}

#[wasm_bindgen]
impl Engine {
    /// `host(name, argsJson)` answers a function the engine has not got, as JSON text or null.
    #[wasm_bindgen(constructor)]
    pub fn new(host: js_sys::Function) -> Self {
        Self { host: Rc::new(Page(host)), sources: HashMap::new(), asks: HashMap::new(), views: HashMap::new(), sessions: HashMap::new(), told: HashMap::new(), next: 0 }
    }

    /// Keep a `SPACE` tree in memory as the source of that name. Answers how many nodes it has.
    #[wasm_bindgen(js_name = addSource)]
    pub fn add_source(&mut self, name: &str, tree: &str) -> Result<usize, JsError> {
        let tree = ui_tree::parse(tree).map_err(|e| fail(format!("{name}: {e}")))?;
        let count = tree.count();
        self.sources.insert(name.into(), Rc::new(MemorySource::new(tree)));
        Ok(count)
    }

    /// Take a source of the page's own under that name, or let it go.
    #[wasm_bindgen(js_name = addPort)]
    pub fn add_port(&mut self, name: &str, source: PageSource) {
        self.sources.insert(name.into(), Rc::new(Port(source, Cell::new(false))));
    }
    #[wasm_bindgen(js_name = dropSource)]
    pub fn drop_source(&mut self, name: &str) {
        self.sources.remove(name);
    }

    #[wasm_bindgen(js_name = addView)]
    pub fn add_view(&mut self, name: &str, tree: &str) -> Result<usize, JsError> {
        let tree = ui_tree::parse(tree).map_err(|e| fail(format!("{name}: {e}")))?;
        let view = read_view(&tree).map_err(|e| fail(format!("{name}: {e}")))?;
        self.views.insert(name.into(), Rc::new(view));
        let mut shapes = BTreeSet::new();
        asked(&tree, &mut shapes);
        self.asks.insert(name.into(), shapes.into_iter().collect());
        Ok(tree.count())
    }

    /// The shapes and kinds a view says it is for.
    pub fn fits(&self, view: &str) -> Vec<String> {
        self.views.get(view).map_or(vec![], |v| v.fits.clone())
    }

    /// The shapes a view asks for by name.
    pub fn asks(&self, view: &str) -> Vec<String> {
        self.asks.get(view).cloned().unwrap_or_default()
    }

    /// The tree at an address as text: what the raw view prints. `ask` is a question about a group, as text too.
    pub fn open(&self, source: &str, address: &str, ask: Option<String>) -> Option<String> {
        let ask = ask.and_then(|a| ui_tree::parse(&a).ok());
        self.sources.get(source)?.open(address, ask.as_ref()).map(|t| ui_tree::print(&t))
    }

    /// The same tree, and the question, as JSON `[symbol, value, reference?, children]`.
    #[wasm_bindgen(js_name = openJson)]
    pub fn open_json(&self, source: &str, address: &str, ask: Option<String>) -> Option<String> {
        let ask = ask.and_then(|a| node_from(&serde_json::from_str(&a).ok()?));
        self.sources.get(source)?.open(address, ask.as_ref()).map(|t| node_json(&t).to_string())
    }

    /// Send an action, as a tree. Answers the RECEIPT or the REFUSAL.
    pub fn act(&self, source: &str, action: &str) -> Result<String, JsError> {
        let action = ui_tree::parse(action).map_err(fail)?;
        let source = self.sources.get(source).ok_or_else(|| fail(format!("no source {source}")))?;
        Ok(ui_tree::print_line(&source.act(&action)))
    }

    /// The same with trees as JSON.
    #[wasm_bindgen(js_name = actJson)]
    pub fn act_json(&self, source: &str, action: &str) -> Option<String> {
        Some(node_json(&self.sources.get(source)?.act(&Port::read(action)?)).to_string())
    }
    /// How an action went that the page was asked about: a `LAST` with its ticket.
    pub fn tell(&self, session: u32, last: &str) {
        if let (Some(told), Some(last)) = (self.told.get(&session), Port::read(last)) {
            told.borrow_mut().push(last);
        }
    }
    /// What a handler of a session would send if it ran now, as JSON.
    #[wasm_bindgen(js_name = wouldSend)]
    pub fn would_send(&self, session: u32, handler: u32) -> String {
        Json::Array(self.sessions.get(&session).map_or(vec![], |s| s.would_send(handler)).iter().map(node_json).collect()).to_string()
    }

    /// Changes since a number: `[next, [[address, gone], …]]`.
    pub fn changes(&self, source: &str, since: usize) -> String {
        let Some(source) = self.sources.get(source) else { return "[0,[]]".into() };
        let (list, next) = source.changes(since);
        let list: Vec<Json> = list
            .iter()
            .map(|c| match c {
                engine::Change::Put { address, .. } => json!([address, false]),
                engine::Change::Gone { address, .. } => json!([address, true]),
            })
            .collect();
        json!([next, list]).to_string()
    }

    /// Mount a view over a source. `host_tree` is a `HOST` tree: `PROFILE name ( ENTRY … )`.
    /// `ask` is given for a view that is not trusted: it gets every action of the view before the source does.
    pub fn mount(&mut self, view: &str, source: &str, host_tree: &str, path: &str, ask: Option<js_sys::Function>) -> Result<u32, JsError> {
        let v = self.views.get(view).ok_or_else(|| fail(format!("no view {view}")))?.clone();
        let s = self.sources.get(source).ok_or_else(|| fail(format!("no source {source}")))?.clone();
        let told = Told::default();
        let s = match ask {
            Some(page) => Rc::new(Asked { inner: s, page, told: told.clone() }) as Rc<dyn Source>,
            None => s,
        };
        let session = Session::new(v, s, self.host.clone(), source);
        if !host_tree.is_empty() {
            for p in &ui_tree::parse(host_tree).map_err(|e| fail(format!("host of {view}: {e}")))?.children {
                let name = p.value.as_ref().and_then(ui_tree::Val::text).unwrap_or_default();
                let value = match p.symbol.as_str() {
                    "VIEW_NAV" => {
                        session.nav.borrow_mut().views = p.children.iter().map(entries).collect::<Vec<_>>().into();
                        continue;
                    }
                    _ => p.children.iter().find(|c| c.symbol == "VALUE").map_or_else(|| entries(p), engine::values::from_tree),
                };
                session.provide(name, value);
            }
        }
        session.nav.borrow_mut().go(path);
        self.next += 1;
        self.sessions.insert(self.next, session);
        self.told.insert(self.next, told);
        Ok(self.next)
    }

    /// Give a session a value under a name: what the host lends it, changed.
    pub fn provide(&self, session: u32, name: &str, value: &str) -> Result<(), JsError> {
        let value: Json = serde_json::from_str(value).map_err(fail)?;
        if let Some(s) = self.sessions.get(&session) {
            s.provide(name, from_json(&value));
        }
        Ok(())
    }

    /// A tree in its text form as JSON `[symbol, value, reference?, children]`: for a source that is written for the page.
    pub fn tree(&self, text: &str) -> Result<String, JsError> {
        Ok(node_json(&ui_tree::parse(text).map_err(fail)?).to_string())
    }

    /// The entries of a tree as JSON: a theme, for the function that applies it.
    pub fn read(&self, tree: &str) -> Result<String, JsError> {
        let tree = ui_tree::parse(tree).map_err(fail)?;
        Ok(to_json(&entries(&tree)).unwrap_or(Json::Null).to_string())
    }

    pub fn unmount(&mut self, session: u32) {
        self.sessions.remove(&session);
        self.told.remove(&session);
    }

    /// What the source answered to actions a session sent, as the effects of the steps for that, or nothing.
    pub fn settled(&self, session: u32) -> Option<String> {
        let list = self.sessions.get(&session)?.settled();
        (!list.is_empty()).then(|| effects(list))
    }

    /// How many actions of a session have no answer yet.
    pub fn waiting(&self, session: u32) -> usize {
        self.sessions.get(&session).map_or(0, Session::waiting)
    }

    /// The questions of a session that were answered in part, as `[[shape, shown, total], …]`.
    pub fn partial(&self, session: u32) -> String {
        let list = self.sessions.get(&session).map_or(vec![], Session::partial);
        Json::Array(list.into_iter().map(|p| json!([p.shape, p.shown, p.total])).collect()).to_string()
    }

    /// Whether something in a session took more steps than it may, and was left out.
    pub fn limited(&self, session: u32) -> bool {
        self.sessions.get(&session).is_some_and(Session::limited)
    }

    /// The patches since the last call, as JSON text, or nothing.
    pub fn flush(&self, session: u32) -> Option<String> {
        let patches = self.sessions.get(&session)?.flush();
        (!patches.is_empty()).then(|| Json::Array(patches).to_string())
    }

    pub fn fire(&self, session: u32, handler: u32, event: &str) -> Result<String, JsError> {
        let event: Json = serde_json::from_str(event).map_err(fail)?;
        Ok(self.sessions.get(&session).map_or("[]".into(), |s| effects(s.fire(handler, &event))))
    }

    pub fn answered(&self, session: u32, call: u32, ok: bool, result: &str) -> Result<String, JsError> {
        let result: Json = serde_json::from_str(result).map_err(fail)?;
        Ok(self.sessions.get(&session).map_or("[]".into(), |s| effects(s.answered(call, ok, &result))))
    }

    /// `[nodes, patches, expressions]` of the last flush.
    pub fn stats(&self, session: u32) -> Vec<usize> {
        self.sessions.get(&session).map_or(vec![], |s| {
            let s = s.stats();
            vec![s.nodes, s.patches, s.evals]
        })
    }

    pub fn path(&self, session: u32) -> Option<String> {
        self.sessions.get(&session).map(|s| s.nav.borrow().path())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn told(text: &str) -> (Vec<String>, usize, bool) {
        let (list, next, whole) = read_changes(text, 7);
        let name = |c: &Change| match c {
            Change::Put { address, .. } => format!("+{address}"),
            Change::Gone { address, .. } => format!("-{address}"),
        };
        (list.iter().map(name).collect(), next, whole)
    }

    #[test]
    fn changes_that_can_not_be_read_mean_that_all_may_be_different() {
        assert_eq!(told(r#"[9,[["a",["RECORD","a",false,[]]],["b",null,"Thing"]]]"#), (vec!["+a".into(), "-b".into()], 9, true));
        assert_eq!(told("[9,[]]"), (vec![], 9, true));
        for none in ["", "null", "not json", "[]", "[null,[]]"] {
            assert_eq!(told(none), (vec!["+".into()], 7, false), "{none}");
        }
        assert_eq!(told("[9]"), (vec!["+".into()], 9, false));
        // One of them: the others are told all the same.
        assert_eq!(told(r#"[9,[["a",["RECORD","a",false,[]]],["b",["RECORD"]],["c",null]]]"#), (vec!["+a".into(), "+".into()], 9, false));
    }
}
