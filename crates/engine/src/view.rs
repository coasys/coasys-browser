//! Reads a `VIEW` tree into the form the resolver walks: words checked, expressions parsed once.
use std::rc::Rc;

use ui_tree::vocab::*;
use ui_tree::{Node, Val};
use we_expr::{parse, Expr, Value};

use crate::values::from_val;

#[derive(Debug, Clone)]
pub enum V {
    Lit(Value),
    Ex(Rc<Ex>),
    Obj(Vec<(String, V)>),
    List(Vec<V>),
    Do(Rc<Vec<Step>>),
}

/// An expression, and the names whose values decide its answer.
#[derive(Debug)]
pub struct Ex {
    pub expr: Expr,
    /// `(name, member)`, the member only of `local`. `None` when the answer may change by itself, or
    /// when remembering it costs more than working it out.
    pub reads: Option<Vec<(Rc<str>, Option<Rc<str>>)>>,
}

/// Every word that could be a name. Words inside texts are among them, which does no harm: a name
/// that is bound to nothing is always the same nothing.
fn reads(text: &str) -> Option<Vec<(Rc<str>, Option<Rc<str>>)>> {
    const OWN_MIND: [&str; 8] = ["today", "time", "calendar", "touched", "error", "valid", "formValid", "hash"];
    if !text.contains('(') || OWN_MIND.iter().any(|w| text.contains(&format!("{w}("))) {
        return None;
    }
    let mut out: Vec<(Rc<str>, Option<Rc<str>>)> = vec![];
    let is = |c: char| c.is_alphanumeric() || c == '_' || c == '$';
    let mut words = text.split_inclusive(|c| !is(c)).scan(' ', |before, part| {
        let word = part.trim_end_matches(|c| !is(c));
        let after = part[word.len()..].chars().next().unwrap_or(' ');
        let was = std::mem::replace(before, after);
        Some((was, word, after))
    });
    while let Some((before, word, after)) = words.next() {
        if word.is_empty() || before == '.' {
            continue;
        }
        let member = match word {
            "local" if after == '.' => Some(words.next()?.1.into()),
            "local" => return None,
            _ => None,
        };
        let read = (word.into(), member);
        if !out.contains(&read) {
            out.push(read);
        }
    }
    Some(out)
}

#[derive(Debug)]
pub struct Tpl {
    pub scope: Option<Rc<Decl>>,
    pub key: Option<V>,
    pub kind: Kind,
}

#[derive(Debug)]
pub enum Kind {
    Text(V),
    El { ty: Rc<str>, props: Vec<(Rc<str>, V)>, on: Vec<(Rc<str>, Rc<Vec<Step>>)>, slot: Option<Rc<str>>, children: Vec<Tpl> },
    Group(Vec<Tpl>),
    If { test: V, then: Vec<Tpl>, other: Vec<Tpl> },
    Each { items: V, name: Rc<str>, body: Vec<Tpl> },
    One { item: V, agent: bool, name: Rc<str>, body: Vec<Tpl> },
    Outlet,
    Panels { lane: String, props: Vec<(Rc<str>, V)> },
    Part { id: String },
}

/// Local state and reads declared on one node.
#[derive(Debug, Default)]
pub struct Decl {
    pub fields: Vec<Field>,
    pub asks: Vec<Ask>,
}

#[derive(Debug)]
pub struct Field {
    pub name: Rc<str>,
    pub ty: String,
    pub initial: V,
    pub param: Option<String>,
}

#[derive(Debug)]
pub struct Ask {
    pub name: Rc<str>,
    pub of: V,
    pub filter: Option<V>,
    pub with: Option<V>,
    pub within: Option<V>,
    pub order: Option<V>,
    pub limit: Option<V>,
    pub from: Option<V>,
    pub text: Option<V>,
    pub when: Option<V>,
}

#[derive(Debug)]
pub struct After {
    pub then: Vec<Step>,
    pub other: Vec<Step>,
    pub last: Vec<Step>,
}

#[derive(Debug)]
pub enum Step {
    Call { profile: String, name: String, args: Vec<V>, after: Rc<After> },
    Send { op: String, args: Vec<V>, after: Rc<After> },
    Set(String, V),
    Reset(String),
    Toggle(String),
    ToggleIn(String, V),
    CallLocal(String),
    Touch(String),
    If(V, Vec<Step>, Vec<Step>),
}

#[derive(Debug)]
pub struct Route {
    pub path: Vec<String>,
    pub body: Vec<Tpl>,
    pub routes: Rc<Vec<Route>>,
}

#[derive(Debug)]
pub struct Panel {
    pub id: String,
    pub lane: String,
    pub open: bool,
    pub body: Vec<Tpl>,
}

#[derive(Debug)]
pub struct View {
    pub name: String,
    /// The shapes or kinds it is for.
    pub fits: Vec<String>,
    pub body: Vec<Tpl>,
    pub routes: Rc<Vec<Route>>,
    pub panels: Vec<Panel>,
}

type Res<T> = Result<T, String>;

/// Where in the tree a mistake is, as `BODY / Column / PROP`.
fn at<T>(node: &Node, r: Res<T>) -> Res<T> {
    r.map_err(|e| {
        let value = node.value.as_ref().and_then(Val::text).map(|t| format!(" {t}")).unwrap_or_default();
        format!("{}{} / {e}", node.symbol, value)
    })
}

pub fn read_view(tree: &Node) -> Res<View> {
    if tree.symbol != VIEW && tree.symbol != FRAGMENT {
        return Err(format!("expected {VIEW} or {FRAGMENT}, found {}", tree.symbol));
    }
    match tree.get(FORMAT_WORD).and_then(|f| f.value.clone()) {
        Some(Val::Num(n)) if n == FORMAT => {}
        other => return Err(format!("this reader knows view format {FORMAT}, the view says {other:?}")),
    }
    let uses: Vec<(&str, &str)> = tree.all(USES).filter_map(|u| Some((u.text_of(PREFIX)?, u.text_of(ADDRESS)?))).collect();
    let tree = &bind(tree, &uses);
    let body = tree.get(BODY).ok_or("a view needs a BODY")?;
    let panels = tree
        .all(PANEL)
        .map(|p| {
            at(p, (|| {
                Ok(Panel {
                    id: p.text_of(ID).ok_or("a PANEL needs an ID")?.into(),
                    lane: p.text_of(LANE).unwrap_or("").into(),
                    open: p.get(CLOSED).is_none(),
                    body: p.get(BODY).map_or(Ok(vec![]), |b| nodes(&b.children))?,
                })
            })())
        })
        .collect::<Res<_>>()?;
    Ok(View {
        name: tree.text_of(NAME).unwrap_or("").into(),
        fits: tree.all(FOR).filter_map(|f| f.value.as_ref()?.text()).map(String::from).collect(),
        body: at(body, nodes(&body.children))?,
        routes: routes(tree)?,
        panels,
    })
}

/// Each `prefix:name` with the address its prefix stands for: `builtin:we#button`. An unknown prefix
/// stays as it is, and the renderer draws its missing marker.
fn bind(n: &Node, uses: &[(&str, &str)]) -> Node {
    let symbol = match n.symbol.split_once(':').and_then(|(p, name)| Some((uses.iter().find(|u| u.0 == p)?.1, name))) {
        Some((address, name)) => format!("{address}#{name}"),
        None => n.symbol.clone(),
    };
    Node { symbol, value: n.value.clone(), children: n.children.iter().map(|c| bind(c, uses)).collect() }
}

fn routes(tree: &Node) -> Res<Rc<Vec<Route>>> {
    let Some(list) = tree.get(ROUTES) else { return Ok(Rc::new(vec![])) };
    list.all(ROUTE)
        .map(|r| {
            at(r, (|| {
                let path = r.text_of(PATH).ok_or("a ROUTE needs a PATH")?;
                Ok(Route {
                    path: path.split('/').filter(|s| !s.is_empty()).map(String::from).collect(),
                    body: r.get(BODY).map_or(Ok(vec![]), |b| nodes(&b.children))?,
                    routes: routes(r)?,
                })
            })())
        })
        .collect::<Res<Vec<_>>>()
        .map(Rc::new)
}

fn expression(text: &str) -> Res<V> {
    parse(text).map(|expr| V::Ex(Rc::new(Ex { expr, reads: reads(text) }))).map_err(|e| format!("{e} in: {text}"))
}

fn val(v: &Val) -> Res<V> {
    match v {
        Val::Hole(path) => expression(&path.replace('/', ".")),
        v => Ok(V::Lit(from_val(v))),
    }
}

/// `VALUE x`, `EXPR "…"`, `OBJECT`, `LIST` or `DO`.
fn value(n: &Node) -> Res<V> {
    match n.symbol.as_str() {
        VALUE => val(n.value.as_ref().ok_or("VALUE needs a value")?),
        EXPR => expression(n.value.as_ref().and_then(Val::text).ok_or("EXPR needs a text")?),
        LIST => Ok(V::List(n.children.iter().map(value).collect::<Res<_>>()?)),
        OBJECT => Ok(V::Obj(
            n.all(ENTRY).map(|e| Ok((e.text_of(NAME).ok_or("an ENTRY needs a NAME")?.to_string(), at(e, held(e))?))).collect::<Res<_>>()?,
        )),
        DO => Ok(V::Do(Rc::new(steps(&n.children)?))),
        other => Err(format!("{other} is not a value")),
    }
}

/// The value a node holds: on the node itself, or in its child that is not a `NAME`.
fn held(n: &Node) -> Res<V> {
    if let Some(v) = &n.value {
        return val(v);
    }
    n.children.iter().find(|c| c.symbol != NAME).map_or(Err("holds no value".into()), value)
}

fn name_of(n: &Node) -> Res<String> {
    n.text_of(NAME).or(n.value.as_ref().and_then(Val::text)).map(String::from).ok_or(format!("{} needs a NAME", n.symbol))
}

fn steps(list: &[Node]) -> Res<Vec<Step>> {
    list.iter().map(|s| at(s, step(s))).collect()
}

fn step(s: &Node) -> Res<Step> {
    let list = |w: &str| s.get(w).map_or(Ok(vec![]), |n| steps(&n.children));
    let after = || Ok::<_, String>(Rc::new(After { then: list(THEN)?, other: list(ELSE)?, last: list(FINALLY)? }));
    let args = || s.get(ARGS).map_or(Ok(vec![]), |a| a.all(ARG).map(|a| at(a, held(a))).collect::<Res<Vec<_>>>());
    Ok(match s.symbol.as_str() {
        CALL => Step::Call { profile: s.text_of(PROFILE).ok_or("CALL needs a PROFILE")?.into(), name: name_of(s)?, args: args()?, after: after()? },
        SEND => Step::Send { op: s.text_of(OP).ok_or("SEND needs an OP")?.into(), args: args()?, after: after()? },
        SET_LOCAL => Step::Set(name_of(s)?, held(s)?),
        RESET_LOCAL => Step::Reset(name_of(s)?),
        TOGGLE_LOCAL => Step::Toggle(name_of(s)?),
        TOGGLE_IN => Step::ToggleIn(name_of(s)?, held(s)?),
        CALL_LOCAL => Step::CallLocal(name_of(s)?),
        TOUCH => Step::Touch(name_of(s)?),
        IF => Step::If(held(s.get(TEST).ok_or("IF needs a TEST")?)?, list(THEN)?, list(ELSE)?),
        other => return Err(format!("{other} is not a step")),
    })
}

fn decl(n: &Node) -> Res<Option<Rc<Decl>>> {
    let mut d = Decl::default();
    for f in n.all(LOCAL).flat_map(|l| l.all(FIELD)) {
        d.fields.push(at(f, (|| {
            Ok(Field {
                name: name_of(f)?.as_str().into(),
                ty: f.text_of(TYPE).unwrap_or("string").into(),
                initial: f.get(INITIAL).map_or(Ok(V::Lit(Value::Undefined)), held)?,
                param: f.text_of(SYNC_PARAM).map(String::from),
            })
        })())?);
    }
    let mut asks: Vec<(&Node, Ask)> = vec![];
    for a in n.all(ASK) {
        let part = |w: &str| a.get(w).map(|n| at(n, held(n))).transpose();
        asks.push((a, at(a, (|| {
            Ok(Ask {
                name: name_of(a)?.as_str().into(),
                of: part(OF)?.ok_or("ASK needs OF")?,
                filter: part(WHERE)?,
                with: part(WITH)?,
                within: part(WITHIN)?,
                order: part(ORDER)?,
                limit: part(LIMIT)?,
                from: part(data::FROM)?,
                text: part(TEXT)?,
                when: part(WHEN)?,
            })
        })())?));
    }
    // An ask that reads another's rows comes after it, whatever the order they are written in.
    while !asks.is_empty() {
        let free = asks.iter().position(|(n, own)| {
            let text = ui_tree::print_line(n);
            !asks.iter().any(|(_, o)| o.name != own.name && reads_local(&text, &o.name))
        });
        d.asks.push(asks.remove(free.unwrap_or(0)).1);
    }
    Ok((!d.fields.is_empty() || !d.asks.is_empty()).then(|| Rc::new(d)))
}

fn reads_local(text: &str, name: &str) -> bool {
    ["local.", "local/"].iter().any(|start| {
        text.match_indices(&format!("{start}{name}")).any(|(i, m)| {
            let rest = &text[i + m.len()..];
            !rest.starts_with(|c: char| c.is_alphanumeric() || c == '_') || rest.starts_with("Status")
        })
    })
}

/// Words that describe a node and are not drawn themselves.
const ABOUT: [&str; 6] = [PROP, ON, SLOT, KEY, LOCAL, ASK];
const BLOCK_PARTS: [&str; 6] = [TEST, ITEMS, AS, AGENT, SUBJECT, ID];

fn nodes(list: &[Node]) -> Res<Vec<Tpl>> {
    list.iter()
        .filter(|n| !ABOUT.contains(&n.symbol.as_str()) && !BLOCK_PARTS.contains(&n.symbol.as_str()))
        .map(|n| at(n, node(n)))
        .collect()
}

fn props(n: &Node) -> Res<Vec<(Rc<str>, V)>> {
    n.all(PROP).map(|p| at(p, (|| Ok((name_of(p)?.as_str().into(), held(p)?)))())).collect()
}

fn node(n: &Node) -> Res<Tpl> {
    let list = |w: &str| n.get(w).map_or(Ok(vec![]), |c| nodes(&c.children));
    let name = |default: &str| n.text_of(AS).unwrap_or(default).into();
    let kind = match n.symbol.as_str() {
        TEXT => Kind::Text(held(n)?),
        IF | ANIMATE => Kind::If { test: n.get(TEST).map_or(Ok(V::Lit(true.into())), held)?, then: list(THEN)?, other: list(ELSE)? },
        EACH => Kind::Each { items: held(n.get(ITEMS).ok_or("EACH needs ITEMS")?)?, name: name("item"), body: nodes(&n.children)? },
        ONE => {
            let agent = n.get(AGENT);
            let item = held(agent.or(n.get(ITEMS)).ok_or("ONE needs an AGENT or ITEMS")?)?;
            Kind::One { item, agent: agent.is_some(), name: name("agent"), body: nodes(&n.children)? }
        }
        FRAGMENT => Kind::Group(nodes(&n.children)?),
        SLOT_OUTLET => Kind::Group(list(DEFAULT)?),
        ROUTE_OUTLET => Kind::Outlet,
        PANEL_OUTLET => Kind::Panels { lane: n.text_of(LANE).ok_or("PANEL_OUTLET needs a LANE")?.into(), props: props(n)? },
        PART => Kind::Part { id: n.text_of(ID).unwrap_or("?").into() },
        s if s == SURFACE || s.contains(':') => Kind::El {
            ty: s.into(),
            props: props(n)?,
            on: n
                .all(ON)
                .map(|o| {
                    let event = o.text_of(EVENT).ok_or("ON needs an EVENT")?;
                    Ok((event.into(), Rc::new(o.get(DO).map_or(Ok(vec![]), |d| steps(&d.children))?)))
                })
                .collect::<Res<_>>()?,
            slot: n.text_of(SLOT).map(Into::into),
            children: nodes(&n.children)?,
        },
        other => return Err(format!("unknown word {other}")),
    };
    Ok(Tpl { scope: decl(n)?, key: n.get(KEY).map(held).transpose()?, kind })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_expression_names_what_it_reads() {
        let r = reads("count(local.items.filter(i, i.kind == local.kind && 'local.x' != kind))").unwrap();
        let has = |a: &str, b: Option<&str>| r.iter().any(|(n, m)| &**n == a && m.as_deref() == b);
        assert!(has("local", Some("items")) && has("local", Some("kind")) && has("kind", None));
        assert!(!has("filter", None));
        assert!(reads("local.a").is_none());
        assert!(reads("count(keys(local))").is_none());
        assert!(reads("today({ x: 1 })").is_none());
    }
}
