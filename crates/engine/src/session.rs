//! One mounted view: resolves it, keeps its local state, runs its handlers, reports what changed.
use std::cell::{Cell, RefCell};
use std::collections::{HashMap, HashSet};
use std::rc::Rc;
use std::sync::Arc;

use serde_json::{json, Map, Value as Json};
use ui_tree::vocab::data::*;
use ui_tree::vocab::{ARG, ASK, LIMIT, LIST, ORDER, TEXT, VALUE, WHERE};
use ui_tree::{Node, Val};
use we_expr::{callback_value, eval, matches_where, size, Env, MapNamespace, Value};

use crate::functions;
use crate::navigation::Navigation;
use crate::source::{has_text, Change, Question, Source};
use crate::values::{from_json, from_record, get, text, to_field, to_json, Obj};
use crate::view::*;

/// What only the host can answer.
pub trait Host {
    /// A function the engine has not got. `None` when the host has none of that name either.
    fn function(&self, name: &str, args: &[Value]) -> Option<Value>;
}

/// Something a handler asked for that is not the engine's to do.
pub struct Effect {
    pub call: u32,
    pub profile: String,
    pub name: String,
    pub args: Vec<Json>,
}

#[derive(Default, Clone, Copy)]
pub struct Stats {
    pub nodes: usize,
    pub patches: usize,
    pub evals: usize,
}

type Names = Vec<(Arc<str>, Value)>;

struct Scope {
    parent: Option<Rc<Scope>>,
    names: Names,
    /// The node whose local state this scope declares.
    owner: Option<(u32, Rc<Decl>)>,
}

#[derive(Clone, PartialEq)]
struct Flat {
    ty: Rc<str>,
    props: Map<String, Json>,
    on: Vec<(Rc<str>, u32)>,
    slot: Option<Rc<str>>,
    text: Option<String>,
    kids: Vec<u32>,
}

struct Local {
    value: Value,
    /// The initial value and the address text last seen, to follow either when it changes.
    initial: Value,
    seen: Option<String>,
    touched: bool,
}

struct Asked {
    rows: Value,
    /// `{ state, total, partial, … }`, what the view reads as `<name>Status`.
    status: Value,
    /// Not everything that was asked for: which shape, how many came, of how many.
    partial: Option<Partial>,
    /// The shapes they were read from, and the records read by their address.
    from: HashSet<String>,
    /// One of those changed: ask again, and keep every row that comes back the same.
    stale: bool,
    turn: u32,
}

/// A question a source answered in part.
#[derive(Clone, PartialEq, Debug)]
pub struct Partial {
    pub shape: String,
    pub shown: usize,
    pub total: usize,
}

struct Memo {
    from: Vec<Value>,
    answer: Value,
    /// It took more than it may.
    cut: bool,
    turn: u32,
}

/// More records than these are not kept beside the rows of the questions.
const RECORDS: usize = 2000;

/// The steps one expression may take, and all of them in one go. A view and the data in it are other people's, and the
/// page stands still meanwhile: a step is about 26 ns. The feed of Coasys takes 0.6 million for one expression with 60 cards,
/// and four times that with twice as many.
const STEPS: (usize, usize) = (20_000_000, 60_000_000);

type Handler = (Rc<Vec<Step>>, Rc<Scope>);

/// An action that was sent and has no answer yet.
struct Sent {
    ticket: String,
    /// What was sent, to know the same one again.
    action: String,
    id: String,
    after: Rc<After>,
    scope: Rc<Scope>,
}

pub struct Session {
    view: Rc<View>,
    source: Rc<dyn Source>,
    host: Rc<dyn Host>,
    roots: RefCell<HashMap<String, Value>>,
    pub nav: RefCell<Navigation>,
    /// What the host said about `layout`; the engine adds the lanes it folded.
    lent: RefCell<Value>,
    collapsed: RefCell<Vec<String>>,
    panels: RefCell<HashMap<String, (bool, Value)>>,
    ids: RefCell<HashMap<(u32, Rc<str>), u32>>,
    next: Cell<u32>,
    locals: RefCell<HashMap<(u32, Rc<str>), Local>>,
    handlers: RefCell<HashMap<u32, Handler>>,
    waiting: RefCell<HashMap<u32, (Rc<After>, Rc<Scope>)>>,
    sent: RefCell<Vec<Sent>>,
    /// Those that were answered, with the answer, until their steps are run.
    answers: RefCell<Vec<(Sent, Node)>>,
    drawn: RefCell<HashMap<u32, Flat>>,
    /// Records read by their address, kept until the source reports a change in them, and the turn they were last of use.
    records: RefCell<HashMap<String, (Value, u32)>>,
    /// Rows by question.
    asked: RefCell<HashMap<String, Asked>>,
    /// The rows an ask had last. They stay while its question, being another now, is on its way.
    had: RefCell<HashMap<(u32, Rc<str>), Value>>,
    reading: RefCell<HashSet<String>>,
    /// The ask being worked out met something that is still on its way.
    pending: Cell<bool>,
    /// The last answer of an expression at a node, with the values it was worked out from.
    memo: RefCell<HashMap<(usize, u32), Memo>>,
    turn: Cell<u32>,
    /// The node being resolved. 0 outside a resolve: a handler remembers nothing.
    node: Cell<u32>,
    seen: Cell<usize>,
    dirty: Cell<bool>,
    evals: Cell<usize>,
    /// The steps that are left, for the expression and in all.
    left: Cell<(usize, usize)>,
    /// Something was not worked out to its end.
    cut: Cell<bool>,
    stats: Cell<Stats>,
}

struct Pass {
    out: HashMap<u32, Flat>,
    handlers: HashMap<u32, Handler>,
    owners: HashSet<u32>,
    outlets: Vec<(Rc<Vec<Route>>, usize)>,
}

struct Names2<'a> {
    s: &'a Session,
    scope: &'a Rc<Scope>,
}

impl Env for Names2<'_> {
    fn root(&self, name: &str) -> Option<Value> {
        let mut at = Some(self.scope);
        while let Some(scope) = at {
            if let Some((_, v)) = scope.names.iter().rev().find(|(n, _)| &**n == name) {
                return Some(v.clone());
            }
            at = scope.parent.as_ref();
        }
        match name {
            "$localMeta" => return Some(self.s.meta(self.scope)),
            "$localScopeFields" => return Some(Vec::<Value>::new().into()),
            _ => {}
        }
        self.s.roots.borrow().get(name).cloned()
    }
    fn call(&self, name: &str, args: &[Value]) -> Value {
        // To put in order is to look at each many times.
        let times = if name == "sortBy" { 16 } else { 1 };
        if !self.step(times * args.iter().map(size).sum::<usize>()) {
            return Value::Undefined;
        }
        let answer = functions::call(name, args, &self.s.cut).or_else(|| self.s.host.function(name, args)).unwrap_or(Value::Undefined);
        self.step(size(&answer));
        answer
    }
    fn step(&self, cost: usize) -> bool {
        let (one, all) = self.s.left.get();
        let left = (one.saturating_sub(cost), all.saturating_sub(cost));
        self.s.left.set(left);
        let goes = left.0 > 0 && left.1 > 0;
        if !goes {
            self.s.cut.set(true);
        }
        goes
    }
}

fn child(parent: &Rc<Scope>, names: Names) -> Rc<Scope> {
    Rc::new(Scope { parent: Some(parent.clone()), names, owner: None })
}

fn bag(entries: Vec<(Arc<str>, Value)>) -> Value {
    Value::namespace(MapNamespace::new(entries.into_iter().collect()))
}

impl Session {
    pub fn new(view: Rc<View>, source: Rc<dyn Source>, host: Rc<dyn Host>, space: &str) -> Self {
        let (_, seen) = source.changes(usize::MAX);
        let s = Self {
            view,
            source,
            host,
            roots: RefCell::default(),
            nav: RefCell::new(Navigation::new(space)),
            lent: RefCell::new(Value::Undefined),
            collapsed: RefCell::default(),
            panels: RefCell::default(),
            ids: RefCell::default(),
            next: Cell::new(1),
            locals: RefCell::default(),
            handlers: RefCell::default(),
            waiting: RefCell::default(),
            sent: RefCell::default(),
            answers: RefCell::default(),
            drawn: RefCell::default(),
            records: RefCell::default(),
            had: RefCell::default(),
            asked: RefCell::default(),
            reading: RefCell::default(),
            pending: Cell::new(false),
            memo: RefCell::default(),
            turn: Cell::new(0),
            node: Cell::new(0),
            seen: Cell::new(seen),
            dirty: Cell::new(true),
            evals: Cell::new(0),
            left: Cell::new(STEPS),
            cut: Cell::new(false),
            stats: Cell::default(),
        };
        for p in &s.view.panels {
            s.panels.borrow_mut().insert(p.id.clone(), (p.open, Value::Undefined));
        }
        s
    }

    /// A profile or a plain name the host provides, such as `identity` or `me`.
    pub fn provide(&self, name: &str, value: Value) {
        if name == "layout" {
            *self.lent.borrow_mut() = value.clone();
        }
        self.roots.borrow_mut().insert(name.into(), value);
        self.dirty.set(true);
    }
    pub fn stats(&self) -> Stats {
        self.stats.get()
    }

    /// Whether something of what is drawn was not worked out to its end, because it took too much.
    pub fn limited(&self) -> bool {
        self.cut.get()
    }

    // ---- expressions ----

    fn eval(&self, v: &V, scope: &Rc<Scope>) -> Value {
        match v {
            V::Lit(v) => v.clone(),
            V::Ex(e) => self.answer(e, scope),
            V::List(l) => l.iter().map(|v| self.eval(v, scope)).collect::<Vec<_>>().into(),
            V::Obj(o) => o.iter().map(|(k, v)| (k.as_str().into(), self.eval(v, scope))).collect::<Obj>().into(),
            V::Do(_) => Value::Undefined,
        }
    }

    /// The same names with the same values give the same answer: work it out once. A list or an object
    /// counts as the same when it is the same one, and rows stay the same ones until their shape changes.
    fn answer(&self, e: &Rc<Ex>, scope: &Rc<Scope>) -> Value {
        let names = Names2 { s: self, scope };
        let work = || {
            self.evals.set(self.evals.get() + 1);
            self.left.set((STEPS.0, self.left.get().1));
            eval(&e.expr, &names)
        };
        let (Some(reads), node @ 1..) = (&e.reads, self.node.get()) else { return work() };
        let local = names.root("local");
        let from: Vec<Value> = reads
            .iter()
            .map(|(name, member)| match (member, &local) {
                (Some(m), Some(Value::Namespace(ns))) => ns.get(m),
                (Some(_), _) => Value::Undefined,
                (None, _) => names.root(name).unwrap_or(Value::Undefined),
            })
            .collect();
        let key = (Rc::as_ptr(e) as usize, node);
        if let Some(m) = self.memo.borrow_mut().get_mut(&key) {
            if m.from.iter().zip(&from).all(|(a, b)| a.strict_eq(b)) {
                m.turn = self.turn.get();
                self.cut.set(self.cut.get() || m.cut);
                return m.answer.clone();
            }
        }
        let before = self.cut.replace(false);
        let answer = work();
        let cut = self.cut.get();
        self.cut.set(before || cut);
        self.memo.borrow_mut().insert(key, Memo { from, answer: answer.clone(), cut, turn: self.turn.get() });
        answer
    }

    /// A prop for the renderer. A handler inside a value becomes `{ "$do": n }`.
    fn prop(&self, v: &V, scope: &Rc<Scope>, id: u32, path: &str, pass: &mut Pass) -> Option<Json> {
        match v {
            V::Do(steps) => Some(json!({ "$do": self.handler(id, path, steps, scope, pass) })),
            V::Obj(o) if holds_do(v) => Some(Json::Object(
                o.iter().filter_map(|(k, v)| Some((k.clone(), self.prop(v, scope, id, &format!("{path}.{k}"), pass)?))).collect(),
            )),
            V::List(l) if holds_do(v) => Some(Json::Array(
                l.iter().enumerate().map(|(i, v)| self.prop(v, scope, id, &format!("{path}.{i}"), pass).unwrap_or(Json::Null)).collect(),
            )),
            v => to_json(&self.eval(v, scope)),
        }
    }

    fn handler(&self, id: u32, event: &str, steps: &Rc<Vec<Step>>, scope: &Rc<Scope>, pass: &mut Pass) -> u32 {
        let h = self.id(id, &format!("on:{event}"));
        pass.handlers.insert(h, (steps.clone(), scope.clone()));
        h
    }

    fn id(&self, parent: u32, key: &str) -> u32 {
        *self.ids.borrow_mut().entry((parent, key.into())).or_insert_with(|| {
            self.next.set(self.next.get() + 1);
            self.next.get()
        })
    }

    // ---- local state ----

    fn open_scope(&self, decl: &Rc<Decl>, id: u32, outer: &Rc<Scope>, pass: &mut Pass) -> Rc<Scope> {
        pass.owners.insert(id);
        let mut names = match (Names2 { s: self, scope: outer }).root("local") {
            Some(Value::Namespace(ns)) => ns.keys().into_iter().map(|k| { let v = ns.get(&k); (k, v) }).collect(),
            _ => vec![],
        };
        for f in &decl.fields {
            let initial = self.eval(&f.initial, outer);
            let param = f.param.as_ref().map(|p| self.nav.borrow().params.get(p).cloned());
            let mut locals = self.locals.borrow_mut();
            let key = (id, f.name.clone());
            let read = |text: &Option<String>| text.as_ref().map(|t| read_param(t, &f.ty)).unwrap_or_else(|| initial.clone());
            let local = locals.entry(key).or_insert_with(|| Local {
                value: param.as_ref().map_or_else(|| initial.clone(), read),
                initial: initial.clone(),
                seen: param.clone().flatten(),
                touched: false,
            });
            if !same(&local.initial, &initial) {
                local.initial = initial.clone();
                local.value = initial.clone();
            }
            if let Some(now) = param.filter(|now| *now != local.seen) {
                local.value = read(&now);
                local.seen = now;
            }
            names.push((f.name.to_string().into(), local.value.clone()));
        }
        let mut scope = Rc::new(Scope { parent: Some(outer.clone()), names: vec![("local".into(), bag(names.clone()))], owner: Some((id, decl.clone())) });
        for ask in &decl.asks {
            let state = |s: &str| Value::from([("state".into(), s.into())].into_iter().collect::<Obj>());
            let key = (id, ask.name.clone());
            let (rows, status) = match self.ask(ask, &scope) {
                Some((rows, status)) => {
                    self.had.borrow_mut().insert(key, rows.clone());
                    (rows, status)
                }
                None if self.pending.get() => (self.had.borrow().get(&key).cloned().unwrap_or_else(|| Vec::<Value>::new().into()), state("loading")),
                None => (Vec::<Value>::new().into(), state("loading")),
            };
            names.push((ask.name.to_string().into(), rows));
            names.push((format!("{}Status", ask.name).into(), status));
            scope = Rc::new(Scope { parent: Some(outer.clone()), names: vec![("local".into(), bag(names.clone()))], owner: Some((id, decl.clone())) });
        }
        scope
    }

    /// What the form functions read. The prototype keeps `touched`, and no validation rules.
    fn meta(&self, scope: &Rc<Scope>) -> Value {
        let mut out = Obj::new();
        let mut at = Some(scope);
        while let Some(s) = at {
            if let Some((id, decl)) = &s.owner {
                for f in &decl.fields {
                    let touched = self.locals.borrow().get(&(*id, f.name.clone())).is_some_and(|l| l.touched);
                    let entry: Obj = [
                        ("touched".into(), Value::Callable(we_expr::CallableRef::new("touched", move |_| touched.into()))),
                        ("errors".into(), Value::Callable(we_expr::CallableRef::new("errors", |_| Vec::<Value>::new().into()))),
                    ]
                    .into_iter()
                    .collect();
                    out.entry(f.name.to_string().into()).or_insert_with(|| entry.into());
                }
            }
            at = s.parent.as_ref();
        }
        out.into()
    }

    fn find_local(&self, scope: &Rc<Scope>, name: &str) -> Option<(u32, Rc<Decl>, usize)> {
        let mut at = Some(scope);
        while let Some(s) = at {
            if let Some((id, decl)) = &s.owner {
                if let Some(i) = decl.fields.iter().position(|f| &*f.name == name) {
                    return Some((*id, decl.clone(), i));
                }
            }
            at = s.parent.as_ref();
        }
        None
    }

    fn with_local(&self, scope: &Rc<Scope>, name: &str, change: impl FnOnce(&mut Local)) {
        let Some((id, decl, i)) = self.find_local(scope, name) else { return };
        let field = &decl.fields[i];
        let mut locals = self.locals.borrow_mut();
        let Some(local) = locals.get_mut(&(id, field.name.clone())) else { return };
        change(local);
        if let Some(p) = &field.param {
            let value = if same(&local.value, &local.initial) { Value::Null } else { local.value.clone() };
            let mut nav = self.nav.borrow_mut();
            nav.set_param(p, &value);
            local.seen = nav.params.get(p).cloned();
        }
        self.dirty.set(true);
    }

    // ---- data ----

    /// A record anywhere, by its address.
    fn record(&self, id: &str) -> Value {
        self.reading.borrow_mut().insert(id.into());
        if let Some((v, turn)) = self.records.borrow_mut().get_mut(id) {
            *turn = self.turn.get();
            return v.clone();
        }
        let Some(tree) = self.source.open(id, None).filter(|t| t.symbol == RECORD) else { return Value::Undefined };
        if tree.get(PENDING).is_some() {
            self.pending.set(true);
            return Value::Undefined;
        }
        let row = from_record(&tree);
        self.records.borrow_mut().insert(id.into(), (row.clone(), self.turn.get()));
        row
    }

    fn include(&self, row: &Value, with: &Value) -> Value {
        let (Value::Obj(o), Value::Obj(wanted)) = (row, with) else { return row.clone() };
        let mut out = (**o).clone();
        for (name, inner) in wanted.iter() {
            // `node: { include: { … } }` includes in turn; anything else is one level.
            let inner = get(inner, "include");
            let resolve = |v: &Value| {
                let r = text(v).map_or(Value::Undefined, |id| self.record(id));
                self.include(&r, &inner)
            };
            match out.get(name) {
                Some(Value::List(l)) => {
                    let rows: Vec<Value> = l.iter().map(resolve).filter(|v| !v.is_undefined()).collect();
                    out.insert(name.clone(), rows.into());
                }
                Some(v @ Value::Str(_)) => {
                    let r = resolve(v);
                    out.insert(name.clone(), r);
                }
                _ => {}
            }
        }
        // A placement says what kind of thing it places.
        out.into()
    }

    /// The rows and their status, `None` while something the ask needs is not known yet.
    ///
    /// The source is asked the question itself. What it leaves is worked out here, over what came.
    fn ask(&self, ask: &Ask, scope: &Rc<Scope>) -> Option<(Value, Value)> {
        let part = |v: &Option<V>| v.as_ref().map(|v| self.eval(v, scope));
        self.pending.set(false);
        if part(&ask.when).is_some_and(|w| !w.truthy()) {
            return None;
        }
        let of = self.eval(&ask.of, scope);
        let (filter, with, within) = (part(&ask.filter), part(&ask.with), part(&ask.within));
        let (order, limit, from, words) = (part(&ask.order), part(&ask.limit), part(&ask.from), part(&ask.text));
        let parts = [Some(of.clone()), filter.clone(), with.clone(), within.clone(), order.clone(), limit.clone(), from.clone(), words.clone()];
        let key = parts.iter().map(|w| w.as_ref().and_then(to_json).map(|j| j.to_string()).unwrap_or_default()).collect::<Vec<_>>().join("\n");
        if let Some(a) = self.asked.borrow_mut().get_mut(&key) {
            a.turn = self.turn.get();
            if !a.stale {
                return Some((a.rows.clone(), a.status.clone()));
            }
        }
        self.reading.borrow_mut().clear();
        let shapes: Vec<Value> = match &of {
            Value::List(l) => l.to_vec(),
            v => vec![v.clone()],
        };
        let several = matches!(of, Value::List(_));
        let count = |v: Option<Value>| v.filter(|v| matches!(v, Value::Num(_))).map(|v| v.to_number().max(0.0) as usize);
        let question = Question {
            // A field that is asked to be nothing can not be asked for: it is looked at here.
            filter: filter.filter(|w| matches!(w, Value::Obj(_))),
            order: order.as_ref().map_or(vec![], Question::keys),
            text: words.map_or(String::new(), |t| if t.truthy() { t.to_text().to_string() } else { String::new() }),
            from: count(from).unwrap_or(0),
            limit: count(limit),
        };
        // Inside one record: what a list of it holds, or no limit when nothing is named.
        let inside = within.as_ref().and_then(|w| {
            let anchor = get(w, "anchorId");
            let id = text(&anchor).filter(|t| !t.is_empty())?.to_string();
            Some((id, text(&get(w, "via")).unwrap_or("children").to_string()))
        });
        let ask_tree = self.question(&question, inside.as_ref(), shapes.len() > 1);
        let (mut rows, mut left_any, mut total, mut partial, mut refused) = (vec![], shapes.len() > 1, 0, None, None);
        for shape in shapes.iter().filter_map(text) {
            self.reading.borrow_mut().insert(shape.into());
            let Some(tree) = self.source.open(shape, Some(&ask_tree)).filter(|t| t.symbol == GROUP) else { continue };
            if tree.get(PENDING).is_some() {
                self.pending.set(true);
                continue;
            }
            refused = refused.or_else(|| tree.get(REFUSAL).and_then(|r| r.text_of(WHAT)).map(String::from));
            let left: Vec<&str> = tree.get(LEFT).map_or(vec![], |l| l.all(VALUE).filter_map(|v| v.value.as_ref()?.text()).collect());
            left_any |= !left.is_empty();
            let held = match &inside {
                Some((id, via)) if left.contains(&"tie") => match get(&self.record(id), via) {
                    Value::List(l) => Some(l.to_vec()),
                    v => Some(vec![v]),
                },
                _ => None,
            };
            let number = |w: &str| tree.get(w).and_then(|c| c.value.as_ref()).and_then(|v| if let Val::Num(n) = v { Some(*n as usize) } else { None });
            let before = rows.len();
            for record in tree.all(RECORD) {
                let row = from_record(record);
                if held.as_ref().is_some_and(|ids| !ids.iter().any(|i| i.strict_eq(&get(&row, "id")))) {
                    continue;
                }
                if question.filter.as_ref().is_some_and(|w| !matches_where(&row, w)) || (left.contains(&"text") && !has_text(&row, &question.text)) {
                    continue;
                }
                rows.push(match (several, row) {
                    (true, Value::Obj(o)) => {
                        let mut o = (*o).clone();
                        o.insert("$entity".into(), shape.into());
                        o.into()
                    }
                    (_, row) => row,
                });
            }
            // Of what is left to be worked out here nobody knows how many there are.
            total += if left.is_empty() { number(COUNT).unwrap_or(rows.len() - before) } else { rows.len() - before };
            if let Some(all) = number(PARTIAL) {
                partial = Some(Partial { shape: shape.into(), shown: tree.all(RECORD).count(), total: all });
            }
        }
        question.sort(&mut rows, |r| r);
        if left_any {
            rows = question.cut(rows);
        }
        if let Some(with) = &with {
            rows = rows.iter().map(|r| self.include(r, with)).collect();
        }
        if self.pending.get() {
            return None;
        }
        let mut asked = self.asked.borrow_mut();
        let old = asked.get(&key);
        let rows = match old.map(|a| &a.rows) {
            Some(Value::List(old)) => keep_same(old, rows),
            _ => rows.into(),
        };
        let mut status: Obj = [("state".into(), if refused.is_some() { "error" } else { "ready" }.into()), ("total".into(), total.into()), ("partial".into(), partial.is_some().into())].into_iter().collect();
        if let Some(p) = &partial {
            status.insert("of".into(), p.total.into());
        }
        if let Some(why) = refused {
            status.insert("message".into(), why.as_str().into());
        }
        // The same status stays the same value, for what remembers it.
        let status = old.map(|a| a.status.clone()).filter(|s| same(s, &status.clone().into())).unwrap_or_else(|| status.into());
        asked.insert(key, Asked { rows: rows.clone(), status: status.clone(), partial, from: self.reading.take(), stale: false, turn: self.turn.get() });
        Some((rows, status))
    }

    /// The question as the tree a source gets. Of several shapes each is asked for as many as may be shown in all.
    fn question(&self, q: &Question, inside: Option<&(String, String)>, several: bool) -> Node {
        fn known(v: &Value) -> Value {
            match v {
                Value::Obj(o) => o.iter().filter(|(_, v)| !v.is_undefined()).map(|(k, v)| (k.clone(), known(v))).collect::<Obj>().into(),
                Value::List(l) => l.iter().map(known).collect::<Vec<_>>().into(),
                v => v.clone(),
            }
        }
        let mut ask = Node::new(ASK);
        let mut add = |n: Node| ask.children.push(n);
        let whole = matches!(&q.filter, Some(Value::Obj(o)) if o.values().any(Value::is_undefined));
        if let Some(w) = q.filter.as_ref().map(known).filter(|w| matches!(w, Value::Obj(o) if !o.is_empty())) {
            add(to_field(WHERE, &w));
        }
        if !q.order.is_empty() {
            let keys: Obj = q.order.iter().map(|(k, down)| (k.as_str().into(), if *down { "desc" } else { "asc" }.into())).collect();
            add(to_field(ORDER, &keys.into()));
        }
        if !q.text.is_empty() {
            add(Node::with(TEXT, Val::Str(q.text.clone())));
        }
        if let Some((id, via)) = inside {
            add(Node::new(TIE).child(Node::with(NODE, Val::Hole(id.clone()))).child(Node::with(LIST, Val::Word(via.clone()))));
        }
        let number = |w: &str, n: usize| Node::with(w, Val::Num(n as f64));
        match (q.limit, several) {
            _ if whole => {}
            (limit, false) => {
                if q.from > 0 {
                    add(number(FROM, q.from));
                }
                limit.into_iter().for_each(|l| add(number(LIMIT, l)));
            }
            (limit, true) => limit.into_iter().for_each(|l| add(number(LIMIT, l + q.from))),
        }
        ask
    }

    /// The questions of this view that were answered in part, for the host to say so.
    pub fn partial(&self) -> Vec<Partial> {
        let mut out: Vec<Partial> = vec![];
        for p in self.asked.borrow().values().filter_map(|a| a.partial.clone()) {
            if !out.contains(&p) {
                out.push(p);
            }
        }
        out.sort_by(|a, b| a.shape.cmp(&b.shape));
        out
    }

    fn take_changes(&self) {
        let (changes, now) = self.source.changes(self.seen.get());
        if changes.is_empty() {
            return;
        }
        self.seen.set(now);
        self.dirty.set(true);
        // Whatever was read from a shape or from a record that is another now is asked for again.
        let mut touched: HashSet<String> = HashSet::new();
        let mut all = false;
        let mut records = self.records.borrow_mut();
        for c in changes {
            match c {
                Change::Put { tree, .. } if tree.symbol == LAST => {
                    let ticket = ticket_of(&tree);
                    let mut sent = self.sent.borrow_mut();
                    let outcome = tree.children.iter().find(|c| [OK, REFUSAL, UNKNOWN].contains(&c.symbol.as_str()));
                    if let (Some(outcome), Some(i)) = (outcome, sent.iter().position(|s| Some(&s.ticket) == ticket.as_ref())) {
                        self.answers.borrow_mut().push((sent.remove(i), outcome.clone()));
                    }
                }
                // The space itself: anything may be different.
                Change::Put { address, .. } if address.is_empty() => all = true,
                Change::Put { address, tree } => {
                    touched.insert(tree.text_of(OF).unwrap_or_default().to_string());
                    match records.get_mut(&address) {
                        // A group can be reported too, and a record that is on its way again.
                        Some(had) if tree.symbol == RECORD && tree.get(PENDING).is_none() => had.0 = from_record(&tree),
                        Some(_) => drop(records.remove(&address)),
                        None => {}
                    }
                    touched.insert(address);
                }
                Change::Gone { address, shape } => {
                    records.remove(&address);
                    touched.extend([address, shape]);
                }
            }
        }
        touched.remove("");
        self.asked.borrow_mut().values_mut().for_each(|a| a.stale |= all || !a.from.is_disjoint(&touched));
        if all {
            records.clear();
        }
    }

    // ---- resolving ----

    fn draw(&self, list: &[Tpl], scope: &Rc<Scope>, parent: u32, base: &str, pass: &mut Pass, out: &mut Vec<u32>) {
        for (i, tpl) in list.iter().enumerate() {
            self.node.set(0);
            let key = tpl.key.as_ref().map(|k| self.eval(k, scope)).filter(|k| k.truthy());
            let key = key.map_or_else(|| format!("{base}{i}"), |k| format!("{base}k{}", k.to_text()));
            let id = self.id(parent, &key);
            self.node.set(id);
            let own;
            let scope = match &tpl.scope {
                Some(d) => {
                    own = self.open_scope(d, id, scope, pass);
                    &own
                }
                None => scope,
            };
            match &tpl.kind {
                Kind::Text(v) => {
                    let text = self.eval(v, scope).to_text().to_string();
                    pass.out.insert(id, Flat { ty: "#".into(), props: Map::new(), on: vec![], slot: None, text: Some(text), kids: vec![] });
                    out.push(id);
                }
                Kind::El { ty, props, on, slot, children } => {
                    let props = props.iter().filter_map(|(k, v)| Some((k.to_string(), self.prop(v, scope, id, k, pass)?))).collect();
                    let on = on.iter().map(|(e, steps)| (e.clone(), self.handler(id, e, steps, scope, pass))).collect();
                    let mut kids = vec![];
                    self.draw(children, scope, id, "", pass, &mut kids);
                    pass.out.insert(id, Flat { ty: ty.clone(), props, on, slot: slot.clone(), text: None, kids });
                    out.push(id);
                }
                Kind::Group(list) => self.draw(list, scope, id, "", pass, out),
                Kind::If { test, then, other } => {
                    if self.eval(test, scope).truthy() {
                        self.draw(then, scope, id, "t", pass, out);
                    } else {
                        self.draw(other, scope, id, "e", pass, out);
                    }
                }
                Kind::Each { items, name, body } => {
                    let Value::List(rows) = self.eval(items, scope) else { continue };
                    let mut used: HashSet<String> = HashSet::new();
                    for (n, row) in rows.iter().enumerate() {
                        let mut key = match (row, get(row, "id")) {
                            (_, Value::Str(id)) => id.to_string(),
                            (Value::Str(s), _) => s.to_string(),
                            _ => format!("#{n}"),
                        };
                        if !used.insert(key.clone()) {
                            key = format!("{key}#{n}");
                            used.insert(key.clone());
                        }
                        let prev = if n > 0 { rows[n - 1].clone() } else { Value::Undefined };
                        let s = child(scope, vec![(name.to_string().into(), row.clone()), ("index".into(), n.into()), ("prev".into(), prev)]);
                        let row_id = self.id(id, &key);
                        self.draw(body, &s, row_id, "", pass, out);
                    }
                }
                Kind::One { item, agent, name, body } => {
                    let mut found = self.eval(item, scope);
                    if *agent {
                        found = self.profile(&found);
                    }
                    if matches!(found, Value::Undefined | Value::Null) {
                        continue;
                    }
                    let s = child(scope, vec![(name.to_string().into(), found)]);
                    self.draw(body, &s, id, "", pass, out);
                }
                Kind::Outlet => self.outlet(scope, id, pass, out),
                Kind::Panels { lane, props } => self.lane(lane, props, scope, id, pass, out),
                Kind::Part { id: part } => {
                    let props = [("part".to_string(), Json::String(part.clone()))].into_iter().collect();
                    pass.out.insert(id, Flat { ty: "Part".into(), props, on: vec![], slot: None, text: None, kids: vec![] });
                    out.push(id);
                }
            }
        }
    }

    fn profile(&self, did: &Value) -> Value {
        let profiles = self.roots.borrow().get("identity").map_or(Value::Undefined, |i| get(i, "profiles"));
        match profiles {
            Value::List(l) => l.iter().find(|p| get(p, "did").strict_eq(did)).cloned().unwrap_or(Value::Undefined),
            _ => Value::Undefined,
        }
    }

    fn outlet(&self, scope: &Rc<Scope>, id: u32, pass: &mut Pass, out: &mut Vec<u32>) {
        let Some((routes, depth)) = pass.outlets.last().cloned() else { return };
        let segments = self.nav.borrow().segments.clone();
        let rest = segments.get(depth..).unwrap_or_default();
        let fits = |r: &&Route| {
            r.path.iter().map(String::as_str).eq(["*"])
                || (r.path.len() <= rest.len()
                    && r.path.iter().zip(rest).all(|(p, s)| p == s || p.starts_with(':'))
                    && (r.path.len() == rest.len() || !r.routes.is_empty()))
        };
        // The first page stands in for an empty address when no route is the empty one.
        let Some(route) = routes.iter().find(fits).or(routes.first().filter(|_| rest.is_empty())) else { return };
        pass.outlets.push((route.routes.clone(), depth + route.path.len()));
        self.draw(&route.body, scope, id, &format!("/{}:", route.path.join("/")), pass, out);
        pass.outlets.pop();
    }

    fn lane(&self, lane: &str, props: &[(Rc<str>, V)], scope: &Rc<Scope>, id: u32, pass: &mut Pass, out: &mut Vec<u32>) {
        if self.collapsed.borrow().iter().any(|l| l == lane) {
            return;
        }
        let view = self.view.clone();
        let mut kids = vec![];
        for p in view.panels.iter().filter(|p| p.lane == lane) {
            let (open, inputs) = self.panels.borrow().get(&p.id).cloned().unwrap_or((p.open, Value::Undefined));
            if !open {
                continue;
            }
            let panel: Obj = [("id".into(), p.id.as_str().into()), ("inputs".into(), inputs)].into_iter().collect();
            let s = child(scope, vec![("panel".into(), panel.into())]);
            self.draw(&p.body, &s, id, &format!("{}:", p.id), pass, &mut kids);
        }
        if kids.is_empty() {
            return;
        }
        const OWN: [&str; 3] = ["resize", "foldEmpty", "lane"];
        let mut props: Map<String, Json> =
            props.iter().filter(|(k, _)| !OWN.contains(&&**k)).filter_map(|(k, v)| Some((k.to_string(), self.prop(v, scope, id, k, pass)?))).collect();
        for (k, v) in [("flexShrink", "0"), ("height", "100%"), ("overflow", "hidden")] {
            props.entry(k).or_insert(Json::String(v.into()));
        }
        pass.out.insert(id, Flat { ty: "Lane".into(), props, on: vec![], slot: None, text: None, kids });
        out.push(id);
    }

    /// Resolve again if anything changed, and answer the difference:
    /// `["new", id, node]`, `["props", id, {set}, [gone]]`, `["on", id, on]`, `["text", id, text]`,
    /// `["kids", id, ids]`, `["gone", ids]`. The root is node 0.
    pub fn flush(&self) -> Vec<Json> {
        self.take_changes();
        if !self.dirty.replace(false) {
            return vec![];
        }
        self.evals.set(0);
        self.left.set(STEPS);
        self.cut.set(false);
        self.turn.set(self.turn.get().wrapping_add(1));
        {
            let mut roots = self.roots.borrow_mut();
            // The same address stays the same value, for what remembers it.
            let mut put = |name: &str, now: Value| {
                if !roots.get(name).is_some_and(|had| same(had, &now)) {
                    roots.insert(name.into(), now);
                }
            };
            put("navigation", self.nav.borrow().value());
            let lanes: Vec<Value> = self.collapsed.borrow().iter().map(|l| l.as_str().into()).collect();
            let had = self.lent.borrow().clone();
            let mut layout: Obj = match &had {
                Value::Obj(o) => (**o).clone(),
                _ => Obj::new(),
            };
            layout.insert("collapsedLanes".into(), lanes.into());
            put("layout", layout.into());
        }
        let top = Rc::new(Scope { parent: None, names: vec![], owner: None });
        let mut pass = Pass { out: HashMap::new(), handlers: HashMap::new(), owners: HashSet::new(), outlets: vec![(self.view.routes.clone(), 0)] };
        let view = self.view.clone();
        let mut kids = vec![];
        self.draw(&view.body, &top, 0, "", &mut pass, &mut kids);
        pass.out.insert(0, Flat { ty: "root".into(), props: Map::new(), on: vec![], slot: None, text: None, kids });
        self.node.set(0);
        self.memo.borrow_mut().retain(|_, m| m.turn == self.turn.get());
        self.asked.borrow_mut().retain(|_, a| a.turn == self.turn.get());
        // Local state goes with the node that declared it.
        self.locals.borrow_mut().retain(|(id, _), _| pass.owners.contains(id));
        self.had.borrow_mut().retain(|(id, _), _| pass.owners.contains(id));
        // One that is dropped too early is only read again.
        let mut records = self.records.borrow_mut();
        if records.len() > RECORDS {
            records.retain(|_, (_, turn)| *turn == self.turn.get());
        }
        *self.handlers.borrow_mut() = pass.handlers;
        let old = self.drawn.replace(pass.out);
        let now = self.drawn.borrow();
        let patches = diff(&old, &now);
        self.stats.set(Stats { nodes: now.len(), patches: patches.len(), evals: self.evals.get() });
        patches
    }

    /// Everything drawn now, as if it were new: for a renderer that starts late.
    pub fn whole(&self) -> Vec<Json> {
        diff(&HashMap::new(), &self.drawn.borrow())
    }

    // ---- handlers ----

    pub fn fire(&self, handler: u32, event: &Json) -> Vec<Effect> {
        self.left.set(STEPS);
        let Some((steps, scope)) = self.handlers.borrow().get(&handler).cloned() else { return vec![] };
        let event = callback_value(&from_json(event));
        let scope = child(&scope, vec![("event".into(), event.clone()), ("arg".into(), event)]);
        let mut out = vec![];
        self.run(&steps, &scope, &mut out);
        out
    }

    /// What a handler would send to the source if it ran now, without running it: a host can say it beforehand. Steps
    /// that set something are not taken, so what depends on them is as it is now.
    pub fn would_send(&self, handler: u32) -> Vec<Node> {
        let Some((steps, scope)) = self.handlers.borrow().get(&handler).cloned() else { return vec![] };
        let nothing = Value::Undefined;
        let scope = child(&scope, vec![("event".into(), nothing.clone()), ("arg".into(), nothing)]);
        let mut out = vec![];
        self.sends(&steps, &scope, &mut out);
        out
    }
    fn sends(&self, steps: &[Step], scope: &Rc<Scope>, out: &mut Vec<Node>) {
        for step in steps {
            match step {
                Step::Send { op, args, after } => {
                    out.push(action(op, &self.args(args, scope)));
                    self.sends(&after.then, scope, out);
                }
                Step::Call { after, .. } => self.sends(&after.then, scope, out),
                Step::If(test, then, other) => {
                    let yes = self.eval(test, &self.fresh(scope)).truthy();
                    self.sends(if yes { then } else { other }, scope, out);
                }
                _ => {}
            }
        }
    }

    /// The host finished an effect: run what the handler wrote for that.
    pub fn answered(&self, call: u32, ok: bool, result: &Json) -> Vec<Effect> {
        self.left.set(STEPS);
        let Some((after, scope)) = self.waiting.borrow_mut().remove(&call) else { return vec![] };
        let mut out = vec![];
        self.finish(&after, &scope, ok, from_json(result), &mut out);
        out
    }

    /// The source answered what a handler sent: run what the handler wrote for that. To be called before
    /// `flush` whenever the source may have changed.
    pub fn settled(&self) -> Vec<Effect> {
        self.left.set(STEPS);
        self.take_changes();
        let mut out = vec![];
        for (sent, outcome) in self.answers.take() {
            self.told(&sent.after, &sent.scope, &sent.id, &outcome, &mut out);
        }
        out
    }

    /// How many actions it sent that have no answer yet.
    pub fn waiting(&self) -> usize {
        self.sent.borrow().len()
    }

    /// How an action went, for the steps after it. Anything but a success is shown by the host too.
    fn told(&self, after: &After, scope: &Rc<Scope>, id: &str, outcome: &Node, out: &mut Vec<Effect>) {
        let ok = [OK, RECEIPT].contains(&outcome.symbol.as_str());
        let result: Obj = match ok {
            true => [("id".into(), id.into())].into_iter().collect(),
            false => [("message".into(), outcome.text_of(WHAT).unwrap_or_default().into()), ("unknown".into(), (outcome.symbol == UNKNOWN).into())].into_iter().collect(),
        };
        if !ok {
            out.push(Effect { call: 0, profile: "source".into(), name: "refused".into(), args: vec![Json::String(ui_tree::print_line(outcome))] });
        }
        self.finish(after, scope, ok, result.into(), out);
    }

    fn finish(&self, after: &After, scope: &Rc<Scope>, ok: bool, result: Value, out: &mut Vec<Effect>) {
        let scope = child(scope, vec![("result".into(), callback_value(&result))]);
        self.run(if ok { &after.then } else { &after.other }, &scope, out);
        self.run(&after.last, &scope, out);
    }

    fn run(&self, steps: &[Step], scope: &Rc<Scope>, out: &mut Vec<Effect>) {
        for step in steps {
            match step {
                Step::Set(name, v) => {
                    let v = self.eval(v, &self.fresh(scope));
                    self.with_local(scope, name, |l| l.value = v);
                }
                Step::Reset(name) => self.with_local(scope, name, |l| {
                    l.value = l.initial.clone();
                    l.touched = false;
                }),
                Step::Toggle(name) => self.with_local(scope, name, |l| l.value = (!l.value.truthy()).into()),
                Step::ToggleIn(name, v) => {
                    let v = self.eval(v, &self.fresh(scope));
                    self.with_local(scope, name, |l| {
                        let had: Vec<Value> = match &l.value {
                            Value::List(l) => l.to_vec(),
                            _ => vec![],
                        };
                        let mut now: Vec<Value> = had.iter().filter(|h| !h.strict_eq(&v)).cloned().collect();
                        if now.len() == had.len() {
                            now.push(v);
                        }
                        l.value = now.into();
                    });
                }
                Step::Touch(name) => self.with_local(scope, name, |l| l.touched = true),
                Step::CallLocal(name) => out.push(Effect { call: 0, profile: "local".into(), name: name.clone(), args: vec![] }),
                Step::If(test, then, other) => {
                    let yes = self.eval(test, &self.fresh(scope)).truthy();
                    self.run(if yes { then } else { other }, scope, out);
                }
                Step::Call { profile, name, args, after } => {
                    let args = self.args(args, scope);
                    if let Some(result) = self.own(profile, name, &args) {
                        self.finish(after, scope, true, result, out);
                        continue;
                    }
                    let call = self.id(0, &format!("call:{}", self.next.get()));
                    self.waiting.borrow_mut().insert(call, (after.clone(), scope.clone()));
                    out.push(Effect { call, profile: profile.clone(), name: name.clone(), args: args.iter().map(|a| to_json(a).unwrap_or(Json::Null)).collect() });
                }
                Step::Send { op, args, after } => {
                    let what = action(op, &self.args(args, scope));
                    let text = ui_tree::print_line(&what);
                    // A second press before the first was answered is the same press.
                    if self.sent.borrow().iter().any(|s| s.action == text) {
                        continue;
                    }
                    // Some things no view may ask for: that is said here, before anybody else hears of it.
                    let answer = crate::guard::refused(&*self.source, &what).unwrap_or_else(|| self.source.act(&what));
                    let id = answer.value.as_ref().and_then(Val::text).unwrap_or_default().to_string();
                    match ticket_of(&answer).filter(|_| answer.symbol == RECEIPT) {
                        Some(ticket) => self.sent.borrow_mut().push(Sent { ticket, action: text, id, after: after.clone(), scope: scope.clone() }),
                        None => self.told(after, scope, &id, &answer, out),
                    }
                }
            }
        }
    }

    fn args(&self, args: &[V], scope: &Rc<Scope>) -> Vec<Value> {
        let scope = self.fresh(scope);
        args.iter().map(|a| self.eval(a, &scope)).collect()
    }

    /// The scope of a handler, with `local` as it is now and not as it was when the view was drawn.
    fn fresh(&self, scope: &Rc<Scope>) -> Rc<Scope> {
        let Some(Value::Namespace(ns)) = (Names2 { s: self, scope }).root("local") else { return scope.clone() };
        let names = ns
            .keys()
            .into_iter()
            .map(|k| {
                let now = self
                    .find_local(scope, &k)
                    .and_then(|(id, d, i)| self.locals.borrow().get(&(id, d.fields[i].name.clone())).map(|l| l.value.clone()));
                let v = now.unwrap_or_else(|| ns.get(&k));
                (k, v)
            })
            .collect();
        child(scope, vec![("local".into(), bag(names))])
    }

    /// The profile calls the engine answers itself: moving inside the view.
    fn own(&self, profile: &str, name: &str, args: &[Value]) -> Option<Value> {
        let arg = |i: usize| args.get(i).cloned().unwrap_or(Value::Undefined);
        let word = |i: usize| arg(i).to_text().to_string();
        match (profile, name) {
            ("navigation", "navigate") => {
                let mut nav = self.nav.borrow_mut();
                nav.go(&word(0));
                if let Value::Obj(query) = get(&arg(1), "query") {
                    query.iter().for_each(|(k, v)| nav.set_param(k, v));
                }
            }
            ("navigation", "setParam") => self.nav.borrow_mut().set_param(&word(0), &arg(1)),
            ("layout", "setLaneCollapsed") => {
                let lane = word(0);
                let mut lanes = self.collapsed.borrow_mut();
                lanes.retain(|l| *l != lane);
                if arg(1).truthy() {
                    lanes.push(lane);
                }
            }
            ("viewState", "openTemplatePanel" | "revealPanel" | "closeTemplatePanel") => {
                let open = name != "closeTemplatePanel";
                let mut panels = self.panels.borrow_mut();
                // A panel the view has not got answers '': the view then shows the thing another way.
                let Some(panel) = panels.get_mut(&word(0)) else { return Some("".into()) };
                *panel = (open, if open { arg(1) } else { Value::Undefined });
                self.dirty.set(true);
                return Some(word(0).as_str().into());
            }
            _ => return None,
        }
        self.dirty.set(true);
        Some(Value::Undefined)
    }
}

fn ticket_of(node: &Node) -> Option<String> {
    node.get(TICKET)?.value.as_ref().map(|v| crate::values::from_val(v).to_text().to_string())
}

fn holds_do(v: &V) -> bool {
    match v {
        V::Do(_) => true,
        V::Obj(o) => o.iter().any(|(_, v)| holds_do(v)),
        V::List(l) => l.iter().any(holds_do),
        _ => false,
    }
}

/// The new rows, with every old row in place of a new one that says the same; the old list itself when
/// nothing differs.
fn keep_same(old: &Arc<Vec<Value>>, mut rows: Vec<Value>) -> Value {
    let by_id: HashMap<Arc<str>, &Value> = old.iter().map(|r| (get(r, "id").to_text(), r)).collect();
    for row in &mut rows {
        if let Some(had) = by_id.get(&get(row, "id").to_text()).filter(|had| alike(had, row)) {
            *row = (*had).clone();
        }
    }
    if rows.len() == old.len() && rows.iter().zip(old.iter()).all(|(a, b)| a.strict_eq(b)) {
        return Value::List(old.clone());
    }
    rows.into()
}

/// Equal in content. The same object is equal at once, so this is quick where little has changed.
fn alike(a: &Value, b: &Value) -> bool {
    a.strict_eq(b)
        || match (a, b) {
            (Value::List(x), Value::List(y)) => x.len() == y.len() && x.iter().zip(y.iter()).all(|(a, b)| alike(a, b)),
            (Value::Obj(x), Value::Obj(y)) => x.len() == y.len() && x.iter().all(|(k, a)| y.get(k).is_some_and(|b| alike(a, b))),
            (Value::Undefined, Value::Undefined) | (Value::Null, Value::Null) => true,
            _ => false,
        }
}

fn same(a: &Value, b: &Value) -> bool {
    alike(a, b)
}

fn read_param(text: &str, ty: &str) -> Value {
    match ty {
        "boolean" => matches!(text, "true" | "1").into(),
        "number" => text.parse::<f64>().unwrap_or(0.0).into(),
        "array" => text.split(',').filter(|s| !s.is_empty()).map(Value::from).collect::<Vec<_>>().into(),
        _ => text.into(),
    }
}

/// An operation as the tree the source gets.
fn action(op: &str, args: &[Value]) -> Node {
    let name = |v: Option<&Value>| v.map(|v| Val::Word(v.to_text().to_string()));
    let fields = |v: Option<&Value>| match v {
        Some(Value::Obj(o)) => o.iter().filter(|(_, v)| !v.is_undefined()).map(|(k, v)| to_field(k, v)).collect(),
        _ => vec![],
    };
    let what = match op {
        "record.create" | "ops.core.createRecord" => Node { symbol: CREATE.into(), value: name(args.first()), children: fields(args.get(1)) },
        "record.update" | "ops.core.editRecord" => Node { symbol: UPDATE.into(), value: name(args.get(1)), children: fields(args.get(2)) },
        "record.delete" => Node { symbol: DELETE.into(), value: name(args.get(1)), children: vec![] },
        op => {
            let mut n = Node::with("OP", Val::Word(op.into()));
            n.children = args.iter().map(|a| to_field(ARG, a)).collect();
            n.children.retain(|c| c.value.is_some() || !c.children.is_empty() || c.symbol != VALUE);
            n
        }
    };
    Node::new(EMIT).child(what)
}

fn flat_json(f: &Flat) -> Json {
    if let Some(t) = &f.text {
        return json!({ "text": t });
    }
    let on: Map<String, Json> = f.on.iter().map(|(e, h)| (e.to_string(), json!(h))).collect();
    let mut out = json!({ "type": &*f.ty, "props": f.props, "kids": f.kids });
    if !on.is_empty() {
        out["on"] = Json::Object(on);
    }
    if let Some(s) = &f.slot {
        out["slot"] = json!(&**s);
    }
    out
}

fn diff(old: &HashMap<u32, Flat>, now: &HashMap<u32, Flat>) -> Vec<Json> {
    let mut out = vec![];
    let mut ids: Vec<&u32> = now.keys().collect();
    ids.sort();
    for id in &ids {
        let f = &now[id];
        // A node whose component changed is a new node under the same number.
        if old.get(id).is_none_or(|o| o.ty != f.ty || o.slot != f.slot) {
            out.push(json!(["new", id, flat_json(f)]));
        }
    }
    for id in &ids {
        let f = &now[id];
        let Some(o) = old.get(id).filter(|o| o.ty == f.ty && o.slot == f.slot) else { continue };
        if o.text != f.text {
            out.push(json!(["text", id, f.text]));
        }
        if o.props != f.props {
            let set: Map<String, Json> = f.props.iter().filter(|(k, v)| o.props.get(*k) != Some(v)).map(|(k, v)| (k.clone(), v.clone())).collect();
            let gone: Vec<&String> = o.props.keys().filter(|k| !f.props.contains_key(*k)).collect();
            out.push(json!(["props", id, set, gone]));
        }
        if o.on != f.on {
            let on: Map<String, Json> = f.on.iter().map(|(e, h)| (e.to_string(), json!(h))).collect();
            out.push(json!(["on", id, on]));
        }
        if o.kids != f.kids {
            out.push(json!(["kids", id, f.kids]));
        }
    }
    let gone: Vec<&u32> = old.keys().filter(|id| !now.contains_key(id)).collect();
    if !gone.is_empty() {
        out.push(json!(["gone", gone]));
    }
    out
}
