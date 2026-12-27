//! Between trees, expression values and the JSON the renderer reads.
use std::sync::Arc;

use indexmap::IndexMap;
use serde_json::{Map, Number, Value as Json};
use ui_tree::vocab::data;
use ui_tree::vocab::*;
use ui_tree::{Node, Val};
use we_expr::Value;

pub type Obj = IndexMap<Arc<str>, Value>;

pub fn from_val(v: &Val) -> Value {
    match v {
        Val::Str(s) | Val::Word(s) | Val::Hole(s) => s.as_str().into(),
        Val::Num(n) => (*n).into(),
        Val::Bool(b) => (*b).into(),
        Val::Null => Value::Null,
    }
}

/// A value written as a tree: `VALUE x`, `LIST ( … )`, `OBJECT ( ENTRY … )`.
pub fn from_tree(node: &Node) -> Value {
    match node.symbol.as_str() {
        LIST => node.children.iter().map(from_tree).collect::<Vec<_>>().into(),
        OBJECT => entries(node),
        _ => node.value.as_ref().map_or(Value::Undefined, from_val),
    }
}

pub fn entries(node: &Node) -> Value {
    let mut out = Obj::new();
    for e in node.all(ENTRY) {
        let name = e.text_of(NAME).unwrap_or_default();
        let value = e.children.iter().find(|c| c.symbol != NAME).map_or(Value::Undefined, from_tree);
        out.insert(name.into(), value);
    }
    out.into()
}

/// A record's tree as an expression reads it. `BY` and `AT` read as `author` and `createdAt`, a
/// reference as the address it names, a group as the addresses in it, a field with children as a list.
pub fn from_record(node: &Node) -> Value {
    let mut out = Obj::new();
    if let Some(id) = &node.value {
        out.insert("id".into(), from_val(id));
    }
    for f in &node.children {
        let name = match f.symbol.as_str() {
            data::BY => "author",
            data::AT => "createdAt",
            data::OF => "entity",
            // What may be done with it and how that went is not of the record.
            data::CAN | data::LAST => continue,
            data::GROUP => {
                let refs: Vec<Value> = f.all(data::REF).filter_map(|r| r.value.as_ref()).map(from_val).collect();
                out.insert(f.text_of(NAME).unwrap_or_default().into(), refs.into());
                continue;
            }
            s => s,
        };
        let value = match (&f.value, f.children.first()) {
            (Some(v), _) => from_val(v),
            (None, Some(c)) if c.symbol == OBJECT => entries(c),
            (None, _) => f.children.iter().map(from_tree).collect::<Vec<_>>().into(),
        };
        out.insert(name.into(), value);
    }
    out.into()
}

/// A value as the field of a data tree.
pub fn to_field(name: &str, value: &Value) -> Node {
    fn item(value: &Value) -> Node {
        match value {
            Value::List(l) => Node { symbol: LIST.into(), value: None, children: l.iter().map(item).collect() },
            Value::Obj(o) => Node {
                symbol: OBJECT.into(),
                value: None,
                children: o.iter().map(|(k, v)| Node::new(ENTRY).child(Node::with(NAME, Val::Str(k.to_string()))).child(item(v))).collect(),
            },
            v => Node::with(VALUE, scalar(v)),
        }
    }
    match value {
        Value::List(l) => Node { symbol: name.into(), value: None, children: l.iter().map(item).collect() },
        Value::Obj(_) => Node::new(name).child(item(value)),
        v => Node::with(name, scalar(v)),
    }
}

pub fn scalar(value: &Value) -> Val {
    match value {
        Value::Str(s) => Val::Str(s.to_string()),
        Value::Num(n) if n.is_finite() => Val::Num(*n),
        Value::Bool(b) => Val::Bool(*b),
        _ => Val::Null,
    }
}

/// Plain JSON for the renderer. What has no JSON form is left out.
pub fn to_json(value: &Value) -> Option<Json> {
    Some(match value {
        Value::Undefined | Value::Callable(_) | Value::Namespace(_) => return None,
        Value::Null => Json::Null,
        Value::Bool(b) => Json::Bool(*b),
        Value::Num(n) if n.fract() == 0.0 && n.abs() < 9e15 => Json::Number((*n as i64).into()),
        Value::Num(n) => Number::from_f64(*n).map_or(Json::Null, Json::Number),
        Value::Str(s) => Json::String(s.to_string()),
        Value::List(l) => Json::Array(l.iter().map(|v| to_json(v).unwrap_or(Json::Null)).collect()),
        Value::Obj(o) => Json::Object(o.iter().filter_map(|(k, v)| Some((k.to_string(), to_json(v)?))).collect::<Map<_, _>>()),
    })
}

pub fn from_json(json: &Json) -> Value {
    match json {
        Json::Null => Value::Null,
        Json::Bool(b) => (*b).into(),
        Json::Number(n) => n.as_f64().unwrap_or(0.0).into(),
        Json::String(s) => s.as_str().into(),
        Json::Array(l) => l.iter().map(from_json).collect::<Vec<_>>().into(),
        Json::Object(o) => o.iter().map(|(k, v)| (k.as_str().into(), from_json(v))).collect::<Obj>().into(),
    }
}

pub fn get(value: &Value, key: &str) -> Value {
    match value {
        Value::Obj(o) => o.get(key).cloned().unwrap_or(Value::Undefined),
        _ => Value::Undefined,
    }
}

pub fn text(value: &Value) -> Option<&str> {
    match value {
        Value::Str(s) => Some(s),
        _ => None,
    }
}
