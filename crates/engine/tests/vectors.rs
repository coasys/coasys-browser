//! We's recorded vectors against the expressions the engine runs: the copied `we-expr` and the
//! engine's own functions. Needs the We checkout in `.we`; without it there is nothing to compare, which
//! is an error where `CI` is set.
use std::collections::BTreeMap;

use serde_json::Value as Json;
use we_expr::{eval, parse, Env, MapEnv, Value};

struct Fns(MapEnv);
impl Env for Fns {
    fn root(&self, name: &str) -> Option<Value> {
        self.0.root(name)
    }
    fn call(&self, name: &str, args: &[Value]) -> Value {
        engine::functions::call(name, args, &Default::default()).unwrap_or(Value::Undefined)
    }
}

/// `None` only when there is no file and this is not CI. A file that can not be read as JSON is an error everywhere.
fn vectors(name: &str) -> Option<Json> {
    let path = format!("{}/../../.we/packages/schema-system/conformance/vectors/{name}.json", env!("CARGO_MANIFEST_DIR"));
    match std::fs::read_to_string(&path) {
        Ok(text) => Some(serde_json::from_str(&text).unwrap_or_else(|e| panic!("{path}: {e}"))),
        Err(e) if std::env::var_os("CI").is_some() => panic!("{path}: {e}. CI fetches We before it runs the tests."),
        Err(_) => None,
    }
}

/// How many of We's vectors pass, and for the rest, which function they are about. The floor is what
/// passed when this was written: it says how far the copy is behind, and fails when it falls back.
#[test]
fn functions_agree_with_we() {
    let Some(all) = vectors("functions") else { return };
    let (mut good, mut bad) = (0, BTreeMap::<String, usize>::new());
    for case in all["cases"].as_array().unwrap() {
        let f = case["fn"].as_str().unwrap();
        let args: Vec<Value> = case["args"].as_array().unwrap().iter().map(|a| Value::from_json(a)).collect();
        let names: Vec<String> = (0..args.len()).map(|i| format!("a{i}")).collect();
        let mut env = MapEnv::new();
        for (n, a) in names.iter().zip(&args) {
            env.set_root(n.as_str(), a.clone());
        }
        let got = parse(&format!("{f}({})", names.join(", "))).map(|e| eval(&e, &Fns(env)).to_json());
        if got.is_ok_and(|g| g == case["result"]) {
            good += 1;
        } else {
            *bad.entry(f.into()).or_default() += 1;
        }
    }
    println!("functions: {good} agree, not: {bad:?}");
    assert!(good >= 182, "{good}");
}
