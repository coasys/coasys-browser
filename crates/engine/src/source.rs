//! The port between the engine and where things come from, and an in-memory source behind it.
//!
//! Three calls, all in trees. `open` answers what is at an address: its kind, its fields, its children
//! in named groups with a count, and what may be done there. `act` sends one action and answers a RECEIPT or a REFUSAL. `changes`
//! answers what changed since a number, as patches of trees. No record type, query or network type of
//! any backend crosses this line.
use std::cell::RefCell;
use std::collections::HashMap;
use std::rc::Rc;

use ui_tree::vocab::data::*;
use ui_tree::vocab::{ARG, NAME};
use ui_tree::{Node, Val};

#[derive(Clone, Debug)]
pub enum Change {
    /// What is at the address is now this tree. New addresses arrive the same way.
    Put { address: String, tree: Rc<Node> },
    Gone { address: String, shape: String },
}

pub trait Source {
    /// `""` is the space itself, with its groups counted and not listed. A group's name opens the group,
    /// whole or as the page `(from, how many)`. Anything else is one record.
    ///
    /// A source that has to ask elsewhere answers at once with what it has: a node with `PENDING` in it
    /// is not complete, and a change is reported when it is. A `REFUSAL` says why there is nothing.
    fn open(&self, address: &str, page: Option<(usize, usize)>) -> Option<Rc<Node>>;
    fn act(&self, action: &Node) -> Node;
    /// Changes after `since`, and the number to ask from next time.
    fn changes(&self, since: usize) -> (Vec<Change>, usize);
}

/// Holds one space as a tree: fields, then groups of records.
pub struct MemorySource {
    space: Rc<Node>,
    order: RefCell<Vec<(String, Vec<String>)>>,
    records: RefCell<HashMap<String, Rc<Node>>>,
    log: RefCell<Vec<Change>>,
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
        for child in tree.children {
            if child.symbol != GROUP {
                space.children.push(child);
                continue;
            }
            let shape = child.text_of(OF).unwrap_or_default().to_string();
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
        Self { space: Rc::new(space), order: RefCell::new(order), records: RefCell::new(records), log: RefCell::default(), next: RefCell::new(1) }
    }

    fn put(&self, id: &str, tree: Node) {
        let tree = Rc::new(tree);
        self.records.borrow_mut().insert(id.into(), tree.clone());
        self.log.borrow_mut().push(Change::Put { address: id.into(), tree });
    }
}

/// What may be done with a record: the same three for every one here.
fn can(id: &str) -> Node {
    let action = |name: &str| Node::new(ACTION).child(Node::with(NAME, Val::Word(name.into())));
    Node::with(CAN, Val::Hole(id.into())).child(action("update")).child(action("delete"))
}

/// The head every group has, listed or not.
fn group(shape: &str, count: usize) -> Node {
    let word = |s: &str| Val::Word(s.into());
    Node::new(GROUP).child(Node::with(NAME, word(shape))).child(Node::with(OF, word(shape))).child(Node::with(COUNT, Val::Num(count as f64)))
}

impl Source for MemorySource {
    fn open(&self, address: &str, page: Option<(usize, usize)>) -> Option<Rc<Node>> {
        let order = self.order.borrow();
        let records = self.records.borrow();
        if address.is_empty() {
            let mut space = (*self.space).clone();
            space.children.extend(order.iter().map(|(shape, ids)| group(shape, ids.len())));
            return Some(Rc::new(space));
        }
        if let Some((shape, ids)) = order.iter().find(|(shape, _)| shape == address) {
            let mut all = group(shape, ids.len());
            let (from, many) = page.unwrap_or((0, ids.len()));
            if page.is_some() {
                all.children.push(Node::with(FROM, Val::Num(from as f64)));
            }
            all.children.extend(ids.iter().skip(from).take(many).filter_map(|id| records.get(id)).map(|r| (**r).clone()));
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
                self.log.borrow_mut().push(Change::Gone { address: name.clone(), shape: old.text_of(OF).unwrap_or_default().into() });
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
        (log.get(since..).unwrap_or_default().to_vec(), log.len())
    }
}
