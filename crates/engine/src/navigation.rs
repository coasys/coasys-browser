//! The `navigation` profile: one address inside the frame, which the zoom plane never sees.
use indexmap::IndexMap;
use we_expr::Value;

use crate::values::Obj;

#[derive(Clone, Debug)]
pub struct Navigation {
    /// `/space/<id>`, the root every template path hangs from.
    pub base: String,
    /// The steps under the root.
    pub segments: Vec<String>,
    pub params: IndexMap<String, String>,
    pub views: Value,
}

impl Navigation {
    pub fn new(space: &str) -> Self {
        // The name of a source may have parts of its own: here it is one step.
        Self { base: format!("/space/{}", space.replace('/', "%2F")), segments: vec![], params: IndexMap::new(), views: Vec::<Value>::new().into() }
    }

    pub fn path(&self) -> String {
        self.segments.iter().fold(self.base.clone(), |p, s| format!("{p}/{s}"))
    }

    /// An absolute address, or one relative to the template's root.
    pub fn go(&mut self, to: &str) {
        let (path, query) = to.split_once('?').unwrap_or((to, ""));
        let path = path.strip_prefix(&self.base).unwrap_or(path);
        self.segments = path.split('/').filter(|s| !s.is_empty() && *s != "~" && *s != ".").map(String::from).collect();
        self.params = query.split('&').filter_map(|p| p.split_once('=')).map(|(k, v)| (k.into(), v.into())).collect();
    }

    pub fn set_param(&mut self, name: &str, value: &Value) {
        match value.to_text().as_ref() {
            "" => drop(self.params.shift_remove(name)),
            text => drop(self.params.insert(name.into(), text.into())),
        }
    }

    pub fn value(&self) -> Value {
        let words = |l: &[String]| -> Value { l.iter().map(|s| s.as_str().into()).collect::<Vec<Value>>().into() };
        let mut all: Vec<String> = self.base.split('/').filter(|s| !s.is_empty()).map(String::from).collect();
        all.extend(self.segments.iter().cloned());
        let params: Obj = self.params.iter().map(|(k, v)| (k.as_str().into(), v.as_str().into())).collect();
        [
            ("currentPath", self.path().as_str().into()),
            ("spacePath", self.base.as_str().into()),
            ("segments", words(&all)),
            ("templateSegments", words(&self.segments)),
            ("params", params.into()),
            ("viewNav", self.views.clone()),
        ]
        .into_iter()
        .map(|(k, v)| (k.into(), v))
        .collect::<Obj>()
        .into()
    }
}
