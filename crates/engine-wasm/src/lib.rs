//! The engine's calls for JavaScript. Trees cross as text, resolved nodes and patches as JSON text.
use std::collections::HashMap;
use std::rc::Rc;

use engine::values::{entries, from_json, to_json};
use engine::{read_view, Effect, Host, MemorySource, Session, Source, View};
use serde_json::{json, Value as Json};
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

#[wasm_bindgen]
pub struct Engine {
    host: Rc<dyn Host>,
    sources: HashMap<String, Rc<MemorySource>>,
    views: HashMap<String, Rc<View>>,
    sessions: HashMap<u32, Session>,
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
        Self { host: Rc::new(Page(host)), sources: HashMap::new(), views: HashMap::new(), sessions: HashMap::new(), next: 0 }
    }

    /// Keep a `SPACE` tree in memory as the source of that name. Answers how many nodes it has.
    #[wasm_bindgen(js_name = addSource)]
    pub fn add_source(&mut self, name: &str, tree: &str) -> Result<usize, JsError> {
        let tree = ui_tree::parse(tree).map_err(|e| fail(format!("{name}: {e}")))?;
        let count = tree.count();
        self.sources.insert(name.into(), Rc::new(MemorySource::new(tree)));
        Ok(count)
    }

    #[wasm_bindgen(js_name = addView)]
    pub fn add_view(&mut self, name: &str, tree: &str) -> Result<usize, JsError> {
        let tree = ui_tree::parse(tree).map_err(|e| fail(format!("{name}: {e}")))?;
        let view = read_view(&tree).map_err(|e| fail(format!("{name}: {e}")))?;
        self.views.insert(name.into(), Rc::new(view));
        Ok(tree.count())
    }

    /// The shapes and kinds a view says it is for.
    pub fn fits(&self, view: &str) -> Vec<String> {
        self.views.get(view).map_or(vec![], |v| v.fits.clone())
    }

    /// The tree at an address, as text: what the raw view prints.
    pub fn open(&self, source: &str, address: &str) -> Option<String> {
        self.sources.get(source)?.open(address, None).map(|t| ui_tree::print(&t))
    }

    /// The same tree, or one page of a group, as JSON `[symbol, value, reference?, children]`.
    #[wasm_bindgen(js_name = openJson)]
    pub fn open_json(&self, source: &str, address: &str, from: Option<usize>, many: Option<usize>) -> Option<String> {
        fn json(n: &ui_tree::Node) -> Json {
            let value = n.value.as_ref().and_then(|v| to_json(&engine::values::from_val(v))).unwrap_or(Json::Null);
            json!([n.symbol, value, matches!(n.value, Some(ui_tree::Val::Hole(_))), n.children.iter().map(json).collect::<Vec<_>>()])
        }
        self.sources.get(source)?.open(address, many.map(|m| (from.unwrap_or(0), m))).map(|t| json(&t).to_string())
    }

    /// Send an action, as a tree. Answers the RECEIPT or the REFUSAL.
    pub fn act(&self, source: &str, action: &str) -> Result<String, JsError> {
        let action = ui_tree::parse(action).map_err(fail)?;
        let source = self.sources.get(source).ok_or_else(|| fail(format!("no source {source}")))?;
        Ok(ui_tree::print_line(&source.act(&action)))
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
    pub fn mount(&mut self, view: &str, source: &str, host_tree: &str, path: &str) -> Result<u32, JsError> {
        let v = self.views.get(view).ok_or_else(|| fail(format!("no view {view}")))?.clone();
        let s = self.sources.get(source).ok_or_else(|| fail(format!("no source {source}")))?.clone();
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

    /// The entries of a tree as JSON: a theme, for the function that applies it.
    pub fn read(&self, tree: &str) -> Result<String, JsError> {
        let tree = ui_tree::parse(tree).map_err(fail)?;
        Ok(to_json(&entries(&tree)).unwrap_or(Json::Null).to_string())
    }

    pub fn unmount(&mut self, session: u32) {
        self.sessions.remove(&session);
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
