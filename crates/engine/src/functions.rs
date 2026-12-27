//! Functions today's templates call that the copied `we-expr` does not have yet. Written after We's
//! TypeScript (`schema-system/expressions/src/functions.ts`, `shared/src/spanningForest.ts`).
use std::cell::Cell;
use std::cmp::Ordering;
use std::collections::{HashMap, HashSet};
use std::sync::Arc;

use we_expr::Value;

use crate::values::{get, text, Obj};

fn list(args: &[Value], i: usize) -> &[Value] {
    match args.get(i) {
        Some(Value::List(l)) => l,
        _ => &[],
    }
}
fn arg(args: &[Value], i: usize) -> Value {
    args.get(i).cloned().unwrap_or(Value::Undefined)
}
/// A record is compared by its id, anything else by its value.
fn identity(v: &Value) -> Value {
    match get(v, "id") {
        Value::Undefined => v.clone(),
        id => id,
    }
}
fn absent(v: &Value) -> bool {
    matches!(v, Value::Undefined | Value::Null)
}

/// `None` when no function of that name is here. `cut` is set when the answer is not all of it.
pub fn call(name: &str, args: &[Value], cut: &Cell<bool>) -> Option<Value> {
    Some(match name {
        "flat" => {
            let mut out = vec![];
            for v in list(args, 0) {
                if let Value::List(l) = v {
                    out.extend(l.iter().cloned());
                }
            }
            out.into()
        }
        "indexOf" => {
            let want = identity(&arg(args, 1));
            list(args, 0).iter().position(|v| identity(v).strict_eq(&want)).map_or(-1.0, |i| i as f64).into()
        }
        "without" => {
            let gone: Vec<Value> = args.iter().skip(1).map(identity).collect();
            list(args, 0).iter().filter(|v| !gone.iter().any(|g| g.strict_eq(&identity(v)))).cloned().collect::<Vec<_>>().into()
        }
        "slice" => {
            let clamp = |n: f64, len: usize| if n < 0.0 { (len as f64 + n).max(0.0) as usize } else { (n as usize).min(len) };
            let from = arg(args, 1).to_number();
            let to = args.get(2).filter(|v| !absent(v)).map(Value::to_number);
            let l = list(args, 0);
            let (a, b) = (clamp(from, l.len()), to.map_or(l.len(), |t| clamp(t, l.len())));
            l.get(a..b).unwrap_or_default().to_vec().into()
        }
        "sortBy" => {
            let key = arg(args, 1);
            let key = text(&key).unwrap_or_default();
            let down = text(&arg(args, 2)) == Some("desc");
            let mut rows = list(args, 0).to_vec();
            rows.sort_by(|a, b| compare(&walk(a, key), &walk(b, key), down));
            rows.into()
        }
        "put" => {
            let mut out: Obj = match args.first() {
                Some(Value::Obj(o)) => (**o).clone(),
                _ => Obj::new(),
            };
            let key: Arc<str> = arg(args, 1).to_text();
            match args.get(2) {
                None | Some(Value::Undefined) => drop(out.shift_remove(&key)),
                Some(v) => drop(out.insert(key, v.clone())),
            }
            out.into()
        }
        "merge" => {
            let mut out = Obj::new();
            for a in args {
                if let Value::Obj(o) = a {
                    out.extend(o.iter().filter(|(_, v)| !v.is_undefined()).map(|(k, v)| (k.clone(), v.clone())));
                }
            }
            out.into()
        }
        "answered" => match text(&get(&arg(args, 0), "state")) {
            Some(state) => state != "loading",
            None => false,
        }
        .into(),
        "spanningForest" => spanning_forest(list(args, 0), list(args, 1), cut),
        _ => return None,
    })
}

fn walk(v: &Value, path: &str) -> Value {
    path.split('.').fold(v.clone(), |v, k| get(&v, k))
}

/// Absent and empty last either way, numbers before text, text by code point.
pub fn compare(a: &Value, b: &Value, down: bool) -> Ordering {
    let none = |v: &Value| absent(v) || text(v) == Some("");
    match (none(a), none(b)) {
        (true, true) => return Ordering::Equal,
        (true, false) => return Ordering::Greater,
        (false, true) => return Ordering::Less,
        _ => {}
    }
    let o = match (a, b) {
        (Value::Num(x), Value::Num(y)) => x.partial_cmp(y).unwrap_or(Ordering::Equal),
        (Value::Num(_), _) => Ordering::Less,
        (_, Value::Num(_)) => Ordering::Greater,
        _ => a.to_text().cmp(&b.to_text()),
    };
    if down {
        o.reverse()
    } else {
        o
    }
}

/// So many names in all the lists of who is below whom: each is in the list of everybody above it.
pub const BELOW: usize = 200_000;

fn spanning_forest(nodes: &[Value], links: &[Value], cut: &Cell<bool>) -> Value {
    let id_of = |v: &Value| match v {
        Value::Str(s) => Some(s.clone()),
        v => match get(v, "id") {
            Value::Str(s) => Some(s),
            _ => None,
        },
    };
    let mut cards = Obj::new();
    for n in nodes {
        if let Some(id) = id_of(n).filter(|id| !id.is_empty()) {
            cards.entry(id).or_insert_with(|| n.clone());
        }
    }
    struct Edge {
        link: Arc<str>,
        parent: Arc<str>,
        child: Arc<str>,
        time: Arc<str>,
    }
    let end = |l: &Value, k: &str| get(l, k).to_text();
    let mut edges: Vec<Edge> = links
        .iter()
        .filter(|l| end(l, "relationshipTypeId").is_empty())
        .map(|l| Edge { link: end(l, "id"), parent: end(l, "source"), child: end(l, "target"), time: end(l, "createdAt") })
        .filter(|e| e.parent != e.child && cards.contains_key(&e.parent) && cards.contains_key(&e.child))
        .collect();
    // An ISO time sorts as text. One without a time comes last.
    edges.sort_by(|a, b| {
        (a.time.is_empty(), &a.time, &a.link, &a.parent, &a.child).cmp(&(b.time.is_empty(), &b.time, &b.link, &b.parent, &b.child))
    });
    let mut parent_of: HashMap<Arc<str>, Arc<str>> = HashMap::new();
    let mut children: IndexMapList = IndexMapList::new();
    let mut references: IndexMapList = IndexMapList::new();
    let mut tops: indexmap::IndexSet<Arc<str>> = indexmap::IndexSet::new();
    let mut said: HashSet<(Arc<str>, Arc<str>)> = HashSet::new();
    for e in edges {
        if !said.insert((e.parent.clone(), e.child.clone())) {
            continue;
        }
        tops.insert(e.parent.clone());
        let mut at = Some(&e.parent);
        let mut loops = false;
        while let Some(id) = at {
            loops |= *id == e.child;
            at = parent_of.get(id);
        }
        if !parent_of.contains_key(&e.child) && !loops {
            parent_of.insert(e.child.clone(), e.parent.clone());
            children.entry(e.parent).or_default().push(e.child);
        } else {
            references.entry(e.parent).or_default().push(e.child);
        }
    }
    let roots: Vec<Value> = tops.iter().filter(|id| !parent_of.contains_key(*id)).map(|id| Value::Str(id.clone())).collect();
    // Each before those below it, and those side by side in their order. The links are other people's: how deep they go is not known.
    let mut left = BELOW;
    let mut below = |id: &Arc<str>| {
        let mut out: Vec<Value> = vec![];
        let mut next: Vec<&Arc<str>> = children.get(id).into_iter().flatten().rev().collect();
        while let Some(c) = next.pop() {
            if left == 0 {
                cut.set(true);
                break;
            }
            left -= 1;
            out.push(Value::Str(c.clone()));
            next.extend(children.get(c).into_iter().flatten().rev());
        }
        out
    };
    let descendants: Obj = children
        .keys()
        .map(|id| (id.clone(), below(id).into()))
        .collect();
    let table = |t: IndexMapList| -> Value {
        t.into_iter().map(|(k, v)| (k, v.into_iter().map(Value::Str).collect::<Vec<_>>().into())).collect::<Obj>().into()
    };
    [
        ("roots", roots.into()),
        ("children", table(children)),
        ("references", table(references)),
        ("descendants", descendants.into()),
        ("cards", cards.into()),
    ]
    .into_iter()
    .map(|(k, v)| (k.into(), v))
    .collect::<Obj>()
    .into()
}

type IndexMapList = indexmap::IndexMap<Arc<str>, Vec<Arc<str>>>;
