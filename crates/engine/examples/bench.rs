//! What one change costs in a view: `cargo run --release --example bench -- coasys`.
use std::rc::Rc;
use std::time::Instant;

use engine::values::{entries, from_tree};
use engine::{read_view, Host, MemorySource, Session, Source};
use we_expr::Value;

struct NoHost;
impl Host for NoHost {
    fn function(&self, _: &str, _: &[Value]) -> Option<Value> {
        None
    }
}

fn main() {
    let id = std::env::args().nth(1).unwrap_or("coasys".into());
    let read = |p: String| ui_tree::parse(&std::fs::read_to_string(p).expect("a file")).expect("a tree");
    let t = Instant::now();
    let tree = read(format!("trees/ported/{id}.tree"));
    let parsed = t.elapsed();
    let t = Instant::now();
    let view = Rc::new(read_view(&tree).expect("a view"));
    println!("parse {parsed:?}, read {:?}", t.elapsed());
    let source = Rc::new(MemorySource::new(read(format!("trees/data/{id}.tree"))));
    let s = Session::new(view, source.clone(), Rc::new(NoHost), &id);
    for p in &read(format!("trees/host/{id}.tree")).children {
        let name = p.value.as_ref().and_then(ui_tree::Val::text).unwrap_or_default();
        s.provide(name, p.children.iter().find(|c| c.symbol == "VALUE").map_or_else(|| entries(p), from_tree));
    }
    let t = Instant::now();
    println!("first: {} patches in {:?}", s.flush().len(), t.elapsed());
    for what in ["a local change", "a record", "a record of the big list"] {
        let t = Instant::now();
        let n = 40;
        for i in 0..n {
            if what != "a local change" {
                let id = if what == "a record" { "call-0" } else { "action-0-0-0" };
                source.act(&ui_tree::parse(&format!("EMIT ( UPDATE {id} ( title \"Weekly {i}\" ) )")).expect("an action"));
            } else {
                s.provide("nothing", Value::Null);
            }
            s.flush();
        }
        println!("{what}: {:?} each, {} nodes, {} expressions", t.elapsed() / n, s.stats().nodes, s.stats().evals);
    }
}
