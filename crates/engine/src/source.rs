//! The port between the engine and where things come from, and an in-memory source behind it.
//!
//! Three calls, all in trees. `open` answers what is at an address: its kind, its fields, its children
//! in named groups with a count, and what may be done there. `act` sends one action and answers a RECEIPT or a REFUSAL. `changes`
//! answers what changed since a number, as patches of trees. No record type, query or network type of
//! any backend crosses this line.
use std::cell::{Cell, RefCell};
use std::collections::HashMap;
use std::rc::Rc;

use ui_tree::vocab::data::*;
use ui_tree::vocab::{ARG, FIELD, LIMIT, LIST, NAME, ORDER, TEXT, VALUE, WHERE};
use ui_tree::{Node, Val};
use we_expr::{matches_where, Value};

use crate::functions;
use crate::values::{from_record, from_tree, get, text};

#[derive(Clone, Debug)]
pub enum Change {
    /// What is at the address is now this tree. New addresses arrive the same way.
    Put { address: String, tree: Rc<Node> },
    Gone { address: String, shape: String },
}

pub trait Source {
    /// `""` is the space itself, with its groups counted and not listed. A group's name opens the group,
    /// whole or as far as the question `ask` goes (its form is in `vocab::data`). Anything else is one record.
    ///
    /// A source that has to ask elsewhere answers at once with what it has: a node with `PENDING` in it
    /// is not complete, and a change is reported when it is. A `REFUSAL` says why there is nothing.
    ///
    /// With `DESCRIBE` as the question the answer is what the place is, not what is in it: a `DESCRIPTION`.
    fn open(&self, address: &str, ask: Option<&Node>) -> Option<Rc<Node>>;
    fn act(&self, action: &Node) -> Node;
    /// Changes after `since`, and the number to ask from next time. A source keeps the latest only: who asks
    /// from before those gets a `Put` of the space itself, at `""`, which means that anything may be different.
    fn changes(&self, since: usize) -> (Vec<Change>, usize);
}

/// A question as the parts it has, ready to be worked out over rows.
#[derive(Default, Clone)]
pub struct Question {
    pub filter: Option<Value>,
    pub order: Vec<(String, bool)>,
    pub text: String,
    pub from: usize,
    pub limit: Option<usize>,
}

impl Question {
    pub fn read(ask: &Node) -> Self {
        let held = |w: &str| ask.get(w).map(|n| n.children.first().map_or_else(|| from_tree(n), from_tree));
        let number = |w: &str| held(w).filter(|v| matches!(v, Value::Num(_))).map(|v| v.to_number().max(0.0) as usize);
        Self {
            filter: held(WHERE).filter(|w| matches!(w, Value::Obj(_))),
            order: held(ORDER).map_or(vec![], |o| Self::keys(&o)),
            text: held(TEXT).map_or(String::new(), |t| t.to_text().to_string()),
            from: number(FROM).unwrap_or(0),
            limit: number(LIMIT),
        }
    }
    /// `{ title: 'asc' }` as keys, and whether each goes down.
    pub fn keys(order: &Value) -> Vec<(String, bool)> {
        match order {
            Value::Obj(o) => o.iter().map(|(k, d)| (k.to_string(), text(d).is_some_and(|d| d.eq_ignore_ascii_case("desc")))).collect(),
            _ => vec![],
        }
    }
    pub fn fits(&self, row: &Value) -> bool {
        self.filter.as_ref().is_none_or(|w| matches_where(row, w)) && has_text(row, &self.text)
    }
    pub fn sort<T>(&self, rows: &mut [T], value: impl Fn(&T) -> &Value) {
        if !self.order.is_empty() {
            rows.sort_by(|a, b| {
                let by = |(k, down): &(String, bool)| functions::compare(&get(value(a), k), &get(value(b), k), *down);
                self.order.iter().map(by).find(|o| o.is_ne()).unwrap_or(std::cmp::Ordering::Equal)
            });
        }
    }
    pub fn cut<T>(&self, rows: Vec<T>) -> Vec<T> {
        rows.into_iter().skip(self.from).take(self.limit.unwrap_or(usize::MAX)).collect()
    }
}

/// Whether one of the texts of a record has these words in it. Addresses and who wrote it are not texts.
pub fn has_text(row: &Value, words: &str) -> bool {
    let words = words.trim().to_lowercase();
    let Value::Obj(o) = row else { return words.is_empty() };
    words.is_empty() || o.iter().any(|(k, v)| !["id", "author", "createdAt", "entity"].contains(&&**k) && text(v).is_some_and(|t| t.to_lowercase().contains(&words)))
}

/// Changes that are kept at least.
const LOG: usize = 1000;

/// Holds one space as a tree: fields, then groups of records.
pub struct MemorySource {
    space: Rc<Node>,
    /// The icon a kind says it has, by its name.
    icons: HashMap<String, Node>,
    order: RefCell<Vec<(String, Vec<String>)>>,
    records: RefCell<HashMap<String, Rc<Node>>>,
    log: RefCell<Vec<Change>>,
    /// The number of the first one that is kept.
    base: Cell<usize>,
    next: RefCell<u32>,
}

fn refusal(kind: &str, what: &str) -> Node {
    Node::new(REFUSAL).child(Node::with(KIND, Val::Word(kind.into()))).child(Node::with(WHAT, Val::Str(what.into())))
}

impl MemorySource {
    pub fn new(tree: Node) -> Self {
        let mut space = Node { symbol: tree.symbol, value: tree.value, children: vec![] };
        let mut order = vec![];
        let mut records = HashMap::new();
        let mut icons = HashMap::new();
        for child in tree.children {
            if child.symbol != GROUP {
                space.children.push(child);
                continue;
            }
            let shape = child.text_of(OF).unwrap_or_default().to_string();
            if let Some(icon) = child.get(ICON) {
                icons.insert(shape.clone(), icon.clone());
            }
            let mut ids = vec![];
            for mut record in child.children.into_iter().filter(|c| c.symbol == RECORD) {
                if record.get(OF).is_none() {
                    record.children.insert(0, Node::with(OF, Val::Word(shape.clone())));
                }
                let id = record.value.as_ref().and_then(Val::text).unwrap_or_default().to_string();
                ids.push(id.clone());
                records.insert(id, Rc::new(record));
            }
            order.push((shape, ids));
        }
        Self { space: Rc::new(space), icons, order: RefCell::new(order), records: RefCell::new(records), log: RefCell::default(), base: Cell::new(0), next: RefCell::new(1) }
    }

    fn tied(&self, records: &HashMap<String, Rc<Node>>, tie: &Node) -> Tie {
        let node = tie.text_of(NODE).unwrap_or_default().to_string();
        match tie.text_of(LIST) {
            Some(list) => Tie::List(records.get(&node).map_or(vec![], |r| named(r, list))),
            None => Tie::Field(tie.text_of(FIELD).unwrap_or_default().into(), node),
        }
    }

    /// The head every group has, listed or not.
    fn head(&self, shape: &str, count: usize) -> Node {
        let mut head = group(shape, count);
        head.children.extend(self.icons.get(shape).cloned());
        head
    }

    fn put(&self, id: &str, tree: Node) {
        let tree = Rc::new(tree);
        self.records.borrow_mut().insert(id.into(), tree.clone());
        self.tell(Change::Put { address: id.into(), tree });
    }

    fn tell(&self, change: Change) {
        let mut log = self.log.borrow_mut();
        log.push(change);
        if log.len() > 2 * LOG {
            log.drain(..LOG);
            self.base.set(self.base.get() + LOG);
        }
    }
}

/// Which records are tied to one: by a field of theirs, or by a list of its.
enum Tie {
    Field(String, String),
    List(Vec<String>),
}
impl Tie {
    fn holds(&self, id: &str, record: &Node) -> bool {
        match self {
            Tie::List(ids) => ids.iter().any(|i| i == id),
            Tie::Field(field, node) => named(record, field).iter().any(|i| i == node),
        }
    }
}
/// The addresses a field of a record names, one or many.
fn named(record: &Node, field: &str) -> Vec<String> {
    let of = |n: &Node| n.value.as_ref().and_then(Val::text).map(String::from);
    let group = record.all(GROUP).find(|g| g.text_of(NAME) == Some(field));
    match (group, record.get(field)) {
        (Some(g), _) => g.all(REF).filter_map(of).collect(),
        (None, Some(f)) if f.value.is_some() => of(f).into_iter().collect(),
        (None, Some(f)) => f.all(VALUE).filter_map(of).collect(),
        _ => vec![],
    }
}

/// What may be done with a record: the same three for every one here.
fn can(id: &str) -> Node {
    let action = |name: &str| Node::new(ACTION).child(Node::with(NAME, Val::Word(name.into())));
    Node::with(CAN, Val::Hole(id.into())).child(action("update")).child(action("delete"))
}

fn group(shape: &str, count: usize) -> Node {
    let word = |s: &str| Val::Word(s.into());
    Node::new(GROUP).child(Node::with(NAME, word(shape))).child(Node::with(OF, word(shape))).child(Node::with(COUNT, Val::Num(count as f64)))
}

impl Source for MemorySource {
    fn open(&self, address: &str, ask: Option<&Node>) -> Option<Rc<Node>> {
        if ask.is_some_and(|a| a.symbol == DESCRIBE) {
            return Some(Rc::new(refusal("not-supported", "this space says nothing about itself")));
        }
        let order = self.order.borrow();
        let records = self.records.borrow();
        if address.is_empty() {
            let mut space = (*self.space).clone();
            space.children.extend(order.iter().map(|(shape, ids)| self.head(shape, ids.len())));
            return Some(Rc::new(space));
        }
        if let Some((shape, ids)) = order.iter().find(|(shape, _)| shape == address) {
            let question = ask.map(Question::read).unwrap_or_default();
            let tie = ask.and_then(|a| a.get(TIE)).map(|t| self.tied(&records, t));
            let asked = question.filter.is_some() || !question.text.is_empty() || !question.order.is_empty();
            let mut fit: Vec<(&Rc<Node>, Value)> = ids
                .iter()
                .filter_map(|id| records.get(id).map(|r| (id, r)))
                .filter(|(id, r)| tie.as_ref().is_none_or(|t| t.holds(id, r)))
                // A page of all of them needs no values.
                .map(|(_, r)| (r, if asked { from_record(r) } else { Value::Undefined }))
                .filter(|(_, v)| !asked || question.fits(v))
                .collect();
            let mut all = self.head(shape, fit.len());
            if ask.is_some_and(|a| a.get(FROM).is_some()) {
                all.children.push(Node::with(FROM, Val::Num(question.from as f64)));
            }
            question.sort(&mut fit, |r| &r.1);
            all.children.extend(question.cut(fit).into_iter().map(|(r, _)| (**r).clone()));
            return Some(Rc::new(all));
        }
        let mut record = (**records.get(address)?).clone();
        record.children.push(can(address));
        Some(Rc::new(record))
    }

    fn act(&self, action: &Node) -> Node {
        let Some(what) = action.children.first().filter(|_| action.symbol == EMIT) else {
            return refusal("malformed", "an action is EMIT with one operation");
        };
        let name = what.value.as_ref().and_then(Val::text).unwrap_or_default().to_string();
        match what.symbol.as_str() {
            CREATE => {
                let n = self.next.replace_with(|n| *n + 1);
                let id = format!("new-{n}");
                let mut record = Node { symbol: RECORD.into(), value: Some(Val::Word(id.clone())), children: what.children.clone() };
                record.children.insert(0, Node::with(OF, Val::Word(name.clone())));
                let mut order = self.order.borrow_mut();
                match order.iter_mut().find(|(shape, _)| *shape == name) {
                    Some((_, ids)) => ids.push(id.clone()),
                    None => order.push((name, vec![id.clone()])),
                }
                drop(order);
                self.put(&id, record);
                Node::with(RECEIPT, Val::Word(id))
            }
            UPDATE => {
                let Some(old) = self.records.borrow().get(&name).cloned() else { return refusal("not-found", &name) };
                let mut record = (*old).clone();
                for field in &what.children {
                    match record.children.iter_mut().find(|c| c.symbol == field.symbol) {
                        Some(had) => *had = field.clone(),
                        None => record.children.push(field.clone()),
                    }
                }
                self.put(&name, record);
                Node::with(RECEIPT, Val::Word(name))
            }
            DELETE => {
                let Some(old) = self.records.borrow_mut().remove(&name) else { return refusal("not-found", &name) };
                for (_, ids) in self.order.borrow_mut().iter_mut() {
                    ids.retain(|id| *id != name);
                }
                self.tell(Change::Gone { address: name.clone(), shape: old.text_of(OF).unwrap_or_default().into() });
                Node::with(RECEIPT, Val::Word(name))
            }
            other => {
                let args = what.children.iter().filter(|c| c.symbol == ARG).count();
                refusal("not-supported", &format!("{other} {name} ({args} arguments): the test source only creates, updates and deletes"))
            }
        }
    }

    fn changes(&self, since: usize) -> (Vec<Change>, usize) {
        let log = self.log.borrow();
        let next = self.base.get() + log.len();
        match since.checked_sub(self.base.get()) {
            Some(from) => (log.get(from..).unwrap_or_default().to_vec(), next),
            None => (vec![Change::Put { address: String::new(), tree: self.space.clone() }], next),
        }
    }
}
