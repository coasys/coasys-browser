//! A tree: a symbol, at most one value, and children in order.
//!
//! The text form has one node per line and children indented by two spaces. A node may also carry
//! children on its own line, in brackets: `PROP ( NAME size, VALUE "sm" )`. Both give the same tree.
//! `#` starts a comment line.
#![forbid(unsafe_code)]

pub mod vocab;

use std::fmt::Write;

#[derive(Clone, Debug, PartialEq)]
pub enum Val {
    /// Quoted text.
    Str(String),
    /// A bare word: a name, an address, a date.
    Word(String),
    Num(f64),
    Bool(bool),
    Null,
    /// `<a/b>`: the value found by walking the names. In data, a reference to an address.
    Hole(String),
}

#[derive(Clone, Debug, PartialEq, Default)]
pub struct Node {
    pub symbol: String,
    pub value: Option<Val>,
    pub children: Vec<Node>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct ParseError {
    pub line: usize,
    pub message: String,
}

impl std::fmt::Display for ParseError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "line {}: {}", self.line, self.message)
    }
}
impl std::error::Error for ParseError {}

impl Val {
    /// The text of a word, a string or a reference.
    pub fn text(&self) -> Option<&str> {
        match self {
            Val::Str(s) | Val::Word(s) | Val::Hole(s) => Some(s),
            _ => None,
        }
    }
}

impl Node {
    pub fn new(symbol: impl Into<String>) -> Self {
        Self { symbol: symbol.into(), ..Self::default() }
    }
    pub fn with(symbol: impl Into<String>, value: Val) -> Self {
        Self { symbol: symbol.into(), value: Some(value), children: vec![] }
    }
    pub fn child(mut self, child: Node) -> Self {
        self.children.push(child);
        self
    }
    pub fn get(&self, symbol: &str) -> Option<&Node> {
        self.children.iter().find(|c| c.symbol == symbol)
    }
    pub fn all<'a>(&'a self, symbol: &'a str) -> impl Iterator<Item = &'a Node> {
        self.children.iter().filter(move |c| c.symbol == symbol)
    }
    /// The text of the child named `symbol`.
    pub fn text_of(&self, symbol: &str) -> Option<&str> {
        self.get(symbol)?.value.as_ref()?.text()
    }
    pub fn count(&self) -> usize {
        1 + self.children.iter().map(Node::count).sum::<usize>()
    }
}

// ---- reading ----

/// Every top node of the text.
pub fn parse_all(text: &str) -> Result<Vec<Node>, ParseError> {
    // The open nodes, outermost first, each at its depth.
    let mut open: Vec<Node> = vec![];
    let mut roots = vec![];
    fn close(open: &mut Vec<Node>, roots: &mut Vec<Node>, depth: usize) {
        while open.len() > depth {
            let done = open.pop().unwrap_or_default();
            match open.last_mut() {
                Some(parent) => parent.children.push(done),
                None => roots.push(done),
            }
        }
    }
    for (i, raw) in text.lines().enumerate() {
        let line = i + 1;
        let body = raw.trim_start_matches(' ');
        if body.trim().is_empty() || body.starts_with('#') {
            continue;
        }
        let spaces = raw.len() - body.len();
        let fail = |message: String| ParseError { line, message };
        if spaces % 2 != 0 || body.starts_with('\t') {
            return Err(fail("indent with two spaces per level".into()));
        }
        let depth = spaces / 2;
        if depth > open.len() {
            return Err(fail(format!("indented {depth} levels, but only {} are open", open.len())));
        }
        close(&mut open, &mut roots, depth);
        let mut r = Reader { s: body, at: 0 };
        let node = r.node().map_err(fail)?;
        r.space();
        if r.at < body.len() {
            return Err(fail(format!("unexpected text: {}", &body[r.at..])));
        }
        open.push(node);
    }
    close(&mut open, &mut roots, 0);
    Ok(roots)
}

/// The one top node of the text.
pub fn parse(text: &str) -> Result<Node, ParseError> {
    let mut roots = parse_all(text)?;
    if roots.len() != 1 {
        return Err(ParseError { line: 1, message: format!("expected one top node, found {}", roots.len()) });
    }
    Ok(roots.remove(0))
}

struct Reader<'a> {
    s: &'a str,
    at: usize,
}

impl Reader<'_> {
    fn peek(&self) -> Option<char> {
        self.s[self.at..].chars().next()
    }
    fn space(&mut self) {
        while self.peek() == Some(' ') {
            self.at += 1;
        }
    }
    fn run(&mut self, ok: impl Fn(char) -> bool) -> &str {
        let from = self.at;
        while let Some(c) = self.peek().filter(|c| ok(*c)) {
            self.at += c.len_utf8();
        }
        &self.s[from..self.at]
    }
    fn node(&mut self) -> Result<Node, String> {
        let symbol = self.run(|c| c.is_alphanumeric() || "_-$:.".contains(c)).to_string();
        if symbol.is_empty() {
            return Err(format!("expected a symbol at: {}", &self.s[self.at..]));
        }
        self.space();
        let mut node = Node::new(symbol);
        node.value = match self.peek() {
            None | Some('(' | ',' | ')') => None,
            _ => Some(self.value()?),
        };
        self.space();
        if self.peek() == Some('(') {
            self.at += 1;
            loop {
                self.space();
                if self.peek() == Some(')') {
                    self.at += 1;
                    break;
                }
                node.children.push(self.node()?);
                self.space();
                match self.peek() {
                    Some(',') => self.at += 1,
                    Some(')') => {}
                    _ => return Err("expected ',' or ')'".into()),
                }
            }
        }
        Ok(node)
    }
    fn value(&mut self) -> Result<Val, String> {
        match self.peek() {
            Some('"') => self.quoted().map(Val::Str),
            Some('<') => {
                self.at += 1;
                let path = self.run(|c| c != '>').to_string();
                if self.peek() != Some('>') || path.is_empty() {
                    return Err("a hole is <a/b>".into());
                }
                self.at += 1;
                Ok(Val::Hole(path))
            }
            _ => {
                let word = self.run(|c| !" (),\"<>".contains(c)).to_string();
                Ok(match word.as_str() {
                    "" => return Err(format!("expected a value at: {}", &self.s[self.at..])),
                    "true" => Val::Bool(true),
                    "false" => Val::Bool(false),
                    "null" => Val::Null,
                    w if w.starts_with(|c: char| c.is_ascii_digit() || c == '-') => match w.parse::<f64>() {
                        Ok(n) if n.is_finite() => Val::Num(n),
                        _ => Val::Word(word),
                    },
                    _ => Val::Word(word),
                })
            }
        }
    }
    fn quoted(&mut self) -> Result<String, String> {
        self.at += 1;
        let mut out = String::new();
        while let Some(c) = self.peek() {
            self.at += c.len_utf8();
            match c {
                '"' => return Ok(out),
                '\\' => {
                    let e = self.peek().ok_or("text ends after a backslash")?;
                    self.at += e.len_utf8();
                    out.push(match e {
                        'n' => '\n',
                        't' => '\t',
                        'r' => '\r',
                        '"' | '\\' => e,
                        _ => return Err(format!("unknown escape \\{e}")),
                    });
                }
                _ => out.push(c),
            }
        }
        Err("the text has no closing quote".into())
    }
}

// ---- writing ----

fn write_value(out: &mut String, value: &Val) {
    match value {
        Val::Str(s) => {
            out.push('"');
            for c in s.chars() {
                match c {
                    '"' => out.push_str("\\\""),
                    '\\' => out.push_str("\\\\"),
                    '\n' => out.push_str("\\n"),
                    '\r' => out.push_str("\\r"),
                    '\t' => out.push_str("\\t"),
                    c => out.push(c),
                }
            }
            out.push('"');
        }
        Val::Word(s) => out.push_str(s),
        Val::Num(n) => drop(write!(out, "{n}")),
        Val::Bool(b) => drop(write!(out, "{b}")),
        Val::Null => out.push_str("null"),
        Val::Hole(p) => drop(write!(out, "<{p}>")),
    }
}

fn head(node: &Node) -> String {
    let mut out = node.symbol.clone();
    if let Some(v) = &node.value {
        out.push(' ');
        write_value(&mut out, v);
    }
    out
}

/// The node on one line, brackets and all.
pub fn print_line(node: &Node) -> String {
    let mut out = head(node);
    if !node.children.is_empty() {
        let kids: Vec<String> = node.children.iter().map(print_line).collect();
        let _ = write!(out, " ( {} )", kids.join(", "));
    }
    out
}

const LINE: usize = 110;

/// Small nodes that read well on one line: props, entries, handlers with one step.
fn fits(node: &Node, indent: usize) -> Option<String> {
    const INLINE: [&str; 12] = ["PROP", "ENTRY", "OBJECT", "LIST", "ARGS", "ARG", "FIELD", "SET_LOCAL", "TEST", "ITEMS", "WHERE", "ORDER"];
    if node.children.is_empty() {
        return Some(head(node));
    }
    if !INLINE.contains(&node.symbol.as_str()) || node.count() > 12 {
        return None;
    }
    let line = print_line(node);
    (line.len() + indent <= LINE).then_some(line)
}

fn write_node(out: &mut String, node: &Node, depth: usize) {
    let indent = depth * 2;
    let _ = write!(out, "{:indent$}", "");
    if let Some(line) = fits(node, indent) {
        out.push_str(&line);
        out.push('\n');
        return;
    }
    out.push_str(&head(node));
    out.push('\n');
    for child in &node.children {
        write_node(out, child, depth + 1);
    }
}

pub fn print(node: &Node) -> String {
    let mut out = String::new();
    write_node(&mut out, node, 0);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn both_notations_give_one_tree() {
        let a = parse("we-button\n  PROP\n    NAME size\n    VALUE \"sm\"\n  TEXT <view/label>\n").unwrap();
        let b = parse("we-button ( PROP ( NAME size, VALUE \"sm\" ), TEXT <view/label> )").unwrap();
        assert_eq!(a, b);
        let c = parse("we-button ( PROP ( NAME size, VALUE \"sm\" ) )\n  TEXT <view/label>").unwrap();
        assert_eq!(a, c);
    }

    #[test]
    fn what_is_printed_reads_back() {
        let text = "VIEW\n  FORMAT 1\n  BODY\n    Row\n      PROP ( NAME a, EXPR \"x ? \\\"q\\\" : 'ü, ('\" )\n      PROP ( NAME b, VALUE -1.5 )\n      TEXT \"true\"\n      TEXT true\n      TEXT null\n      TEXT \"a\\nb\\\\\"\n";
        let tree = parse(text).unwrap();
        assert_eq!(parse(&print(&tree)).unwrap(), tree);
        assert_eq!(tree.children[1].children[0].children[2].value, Some(Val::Str("true".into())));
        assert_eq!(tree.children[1].children[0].children[3].value, Some(Val::Bool(true)));
    }

    #[test]
    fn a_bad_line_is_named() {
        assert_eq!(parse("A\n    B").unwrap_err().line, 2);
        assert_eq!(parse("A\n   B").unwrap_err().line, 2);
        assert!(parse("A \"x").is_err());
        assert!(parse("A ( B").is_err());
        assert!(parse("A <").is_err());
        assert!(parse("A\nB").is_err());
    }
}
