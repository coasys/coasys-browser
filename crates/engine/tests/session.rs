use std::rc::Rc;

use engine::{read_view, Change, Host, MemorySource, Session, Source};
use serde_json::{json, Value as Json};
use ui_tree::{parse, Node};
use we_expr::Value;

struct NoHost;
impl Host for NoHost {
    fn function(&self, _: &str, _: &[Value]) -> Option<Value> {
        None
    }
}

const DATA: &str = "NEIGHBOURHOOD tools
  NAME \"Tools\"
  GROUP
    NAME Item
    OF Item
    RECORD drill
      name \"Drill\"
      kind power
    RECORD saw
      name \"Saw\"
      kind hand
  GROUP
    NAME Loan
    OF Loan
    RECORD l1
      item <drill>
      status out";

const VIEW: &str = "VIEW
  FORMAT 1
  NAME \"Test\"
  USES ( PREFIX we, ADDRESS builtin:we )
  BODY
    we:Column
      LOCAL ( FIELD ( NAME kind, TYPE string, INITIAL ( VALUE \"\" ), SYNC_PARAM kind ) )
      ASK ( NAME items, OF ( VALUE Item ), ORDER ( OBJECT ( ENTRY ( NAME name, VALUE asc ) ) ) )
      ASK ( NAME loans, OF ( VALUE Loan ), WITH ( OBJECT ( ENTRY ( NAME item, VALUE true ) ) ) )
      we:text ( TEXT ( EXPR \"`${count(local.items)} things`\" ) )
      we:button
        ON ( EVENT click )
          DO ( SET_LOCAL ( NAME kind, VALUE hand ) )
        TEXT \"Hand\"
      EACH
        ITEMS ( EXPR \"local.items.filter(i, local.kind == '' || i.kind == local.kind)\" )
        AS it
        we:Row
          LOCAL ( FIELD ( NAME open, TYPE boolean, INITIAL ( VALUE false ) ) )
          ON ( EVENT press )
            DO ( TOGGLE_LOCAL ( NAME open ) )
          ON ( EVENT remove )
            DO ( SEND ( OP record.delete, ARGS ( ARG Item, ARG <it/id> ) ) )
          TEXT <it/name>
          IF
            TEST <local/open>
            THEN
              TEXT \"open\"
          IF
            TEST ( EXPR \"local.loans.exists(l, l.item.id == it.id)\" )
            THEN
              TEXT \"lent\"";

fn mounted() -> (Session, Rc<MemorySource>) {
    let source = Rc::new(MemorySource::new(parse(DATA).unwrap()));
    let view = Rc::new(read_view(&parse(VIEW).unwrap()).unwrap());
    (Session::new(view, source.clone(), Rc::new(NoHost), "tools"), source)
}

/// The drawn tree as an outline, from the patches alone, as a renderer would build it.
#[derive(Default)]
struct Page(std::collections::HashMap<u64, Json>);
impl Page {
    fn apply(&mut self, patches: &[Json]) {
        for p in patches {
            let id = p[1].as_u64().unwrap_or(0);
            match p[0].as_str().unwrap() {
                "new" => drop(self.0.insert(id, p[2].clone())),
                "text" => self.0.get_mut(&id).unwrap()["text"] = p[2].clone(),
                "kids" => self.0.get_mut(&id).unwrap()["kids"] = p[2].clone(),
                "on" => self.0.get_mut(&id).unwrap()["on"] = p[2].clone(),
                "gone" => p[1].as_array().unwrap().iter().for_each(|i| drop(self.0.remove(&i.as_u64().unwrap()))),
                "props" => {}
                other => panic!("{other}"),
            }
        }
    }
    fn text(&self, id: u64) -> String {
        let n = &self.0[&id];
        match n["text"].as_str() {
            Some(t) => t.into(),
            None => {
                let kids: Vec<String> = n["kids"].as_array().unwrap().iter().map(|k| self.text(k.as_u64().unwrap())).collect();
                format!("[{}]", kids.join(" "))
            }
        }
    }
    fn handler(&self, event: &str, nth: usize) -> u32 {
        let mut found: Vec<(&u64, u64)> = self.0.iter().filter_map(|(id, n)| Some((id, n["on"][event].as_u64()?))).collect();
        found.sort();
        found[nth].1 as u32
    }
}

#[test]
fn draws_then_reports_only_what_changed() {
    let (s, _) = mounted();
    let mut page = Page::default();
    page.apply(&s.flush());
    assert!(page.0.values().any(|n| n["type"] == "builtin:we#button"));
    assert_eq!(page.text(0), "[[[2 things] [Hand] [Drill lent] [Saw]]]");
    assert!(s.flush().is_empty());

    s.fire(page.handler("press", 1), &json!({}));
    let patches = s.flush();
    assert_eq!(patches.iter().map(|p| p[0].as_str().unwrap()).collect::<Vec<_>>(), ["new", "kids"]);
    page.apply(&patches);
    assert_eq!(page.text(0), "[[[2 things] [Hand] [Drill lent] [Saw open]]]");

    // Filtering takes the first row away; the second keeps its own state and its node.
    s.fire(page.handler("click", 0), &json!({}));
    page.apply(&s.flush());
    assert_eq!(page.text(0), "[[[2 things] [Hand] [Saw open]]]");
    assert_eq!(s.nav.borrow().params.get("kind").map(String::as_str), Some("hand"));

    // The address is followed the other way too.
    s.nav.borrow_mut().go("/space/tools");
    s.provide("me", Value::Null);
    page.apply(&s.flush());
    assert_eq!(page.text(0), "[[[2 things] [Hand] [Drill lent] [Saw open]]]");
}

#[test]
fn an_action_goes_to_the_source_as_a_tree_and_comes_back_as_a_change() {
    let (s, source) = mounted();
    let mut page = Page::default();
    page.apply(&s.flush());
    assert!(s.fire(page.handler("remove", 0), &json!({})).is_empty());
    page.apply(&s.flush());
    assert_eq!(page.text(0), "[[[1 things] [Hand] [Saw]]]");
    assert!(source.open("drill", None).is_none());

    let answer = source.act(&parse("EMIT ( CREATE Item ( name \"Axe\", kind hand ) )").unwrap());
    assert_eq!(ui_tree::print_line(&answer), "RECEIPT new-1");
    page.apply(&s.flush());
    assert_eq!(page.text(0), "[[[2 things] [Hand] [Axe] [Saw]]]");
    let page = source.open("Item", Some(&parse("ASK ( FROM 1, LIMIT 1 )").unwrap())).unwrap();
    assert_eq!(ui_tree::print_line(&page), "GROUP ( NAME Item, OF Item, COUNT 2, FROM 1, RECORD new-1 ( OF Item, name \"Axe\", kind hand ) )");
    let answer = source.act(&parse("EMIT ( OP ops.core.respond )").unwrap());
    assert_eq!(answer.symbol, "REFUSAL");
}

#[test]
fn a_mistake_in_a_view_is_refused_with_its_place() {
    let bad = |t: &str| read_view(&parse(t).unwrap()).unwrap_err();
    assert!(bad("VIEW ( FORMAT 2, BODY )").contains("format 1"));
    let e = bad("VIEW\n  FORMAT 1\n  BODY\n    we:Row\n      PROP ( NAME gap, EXPR \"a +\" )");
    assert!(e.starts_with("BODY / we:Row / PROP"), "{e}");
    assert!(bad("VIEW\n  FORMAT 1\n  BODY\n    WHILE").contains("unknown word WHILE"));
}

#[test]
fn a_handler_reads_its_event() {
    let source = Rc::new(MemorySource::new(parse(DATA).unwrap()));
    let view = "VIEW\n  FORMAT 1\n  BODY\n    we:Row\n      LOCAL ( FIELD ( NAME draft, TYPE string, INITIAL ( VALUE \"\" ) ) )\n      ON ( EVENT input )\n        DO ( SET_LOCAL ( NAME draft, VALUE <event/detail> ) )\n      TEXT <local/draft>";
    let s = Session::new(Rc::new(read_view(&parse(view).unwrap()).unwrap()), source, Rc::new(NoHost), "tools");
    let mut page = Page::default();
    page.apply(&s.flush());
    s.fire(page.handler("input", 0), &json!({ "type": "input", "detail": "abc" }));
    page.apply(&s.flush());
    assert_eq!(page.text(0), "[[abc]]");
}

#[test]
fn navigation_and_panels_belong_to_the_engine() {
    let view = "VIEW
  FORMAT 1
  BODY
    we:Row
      ON ( EVENT go )
        DO ( CALL ( PROFILE navigation, NAME navigate, ARGS ( ARG \"/space/tools/desk\", ARG ( OBJECT ( ENTRY ( NAME query, OBJECT ( ENTRY ( NAME of, VALUE x ) ) ) ) ) ) ) )
      ON ( EVENT show )
        DO
          CALL
            PROFILE viewState
            NAME revealPanel
            ARGS ( ARG none )
            THEN
              IF
                TEST ( EXPR \"result == ''\" )
                THEN
                  CALL ( PROFILE viewState, NAME revealPanel, ARGS ( ARG side ) )
      ROUTE_OUTLET
      PANEL_OUTLET ( LANE right )
  ROUTES
    ROUTE ( PATH \"\", BODY ( TEXT \"start\" ) )
    ROUTE ( PATH desk, BODY ( TEXT ( EXPR \"'desk ' + navigation.params.of\" ) ) )
  PANEL ( ID side, LANE right, CLOSED, BODY ( TEXT \"panel\" ) )";
    let source = Rc::new(MemorySource::new(parse(DATA).unwrap()));
    let s = Session::new(Rc::new(read_view(&parse(view).unwrap()).unwrap()), source, Rc::new(NoHost), "tools");
    let mut page = Page::default();
    page.apply(&s.flush());
    assert_eq!(page.text(0), "[[start]]");
    s.fire(page.handler("go", 0), &json!({}));
    page.apply(&s.flush());
    assert_eq!(page.text(0), "[[desk x]]");
    s.fire(page.handler("show", 0), &json!({}));
    page.apply(&s.flush());
    assert_eq!(page.text(0), "[[desk x [panel]]]");
}

/// Remembering must never show something old: the same view, one session that lived through every
/// change and one that is new each time, always draw the same.
#[test]
fn what_is_remembered_is_what_would_be_worked_out() {
    let (s, source) = mounted();
    let mut page = Page::default();
    page.apply(&s.flush());
    let steps: [&dyn Fn(&Page); 7] = [
        &|_| drop(source.act(&parse("EMIT ( UPDATE drill ( name \"Big drill\" ) )").unwrap())),
        &|_| drop(source.act(&parse("EMIT ( CREATE Item ( name \"Axe\", kind hand ) )").unwrap())),
        &|_| drop(source.act(&parse("EMIT ( UPDATE l1 ( item <saw> ) )").unwrap())),
        &|p| drop(s.fire(p.handler("click", 0), &json!({}))),
        &|_| drop(source.act(&parse("EMIT ( DELETE saw )").unwrap())),
        &|_| s.nav.borrow_mut().go("/space/tools"),
        &|_| drop(source.act(&parse("EMIT ( DELETE l1 )").unwrap())),
    ];
    for (i, step) in steps.iter().enumerate() {
        step(&page);
        s.provide("nothing", Value::Null);
        page.apply(&s.flush());
        let new = Session::new(Rc::new(read_view(&parse(VIEW).unwrap()).unwrap()), source.clone(), Rc::new(NoHost), "tools");
        new.nav.borrow_mut().params = s.nav.borrow().params.clone();
        let mut fresh = Page::default();
        fresh.apply(&new.flush());
        assert_eq!(page.text(0), fresh.text(0), "after step {i}");
    }
}

/// A source that has to ask somebody else: `PENDING` until it is told what is there.
struct Slow(MemorySource, std::cell::Cell<bool>);
impl Source for Slow {
    fn open(&self, address: &str, ask: Option<&Node>) -> Option<Rc<Node>> {
        match self.1.get() {
            true => self.0.open(address, ask),
            false => Some(Rc::new(parse(&format!("GROUP ( NAME {address}, PENDING )")).unwrap())),
        }
    }
    fn act(&self, action: &Node) -> Node {
        self.0.act(action)
    }
    fn changes(&self, since: usize) -> (Vec<Change>, usize) {
        let now = self.1.get() as usize;
        let here = |shape: &str| Change::Put { address: shape.into(), tree: self.0.open(shape, Some(&parse("ASK ( LIMIT 0 )").unwrap())).unwrap() };
        (if since < now { vec![here("Item"), here("Loan")] } else { vec![] }, now)
    }
}

#[test]
fn an_ask_waits_for_a_source_that_is_not_there_yet() {
    let source = Rc::new(Slow(MemorySource::new(parse(DATA).unwrap()), false.into()));
    let view = VIEW.replace("${count(local.items)} things", "${local.itemsStatus.state} ${count(local.items)}");
    let s = Session::new(Rc::new(read_view(&parse(&view).unwrap()).unwrap()), source.clone(), Rc::new(NoHost), "tools");
    let mut page = Page::default();
    page.apply(&s.flush());
    assert_eq!(page.text(0), "[[[loading 0] [Hand]]]");
    source.1.set(true);
    page.apply(&s.flush());
    assert_eq!(page.text(0), "[[[ready 2] [Hand] [Drill lent] [Saw]]]");
}

/// A source that takes an action and answers later, as an executor does.
struct Later(MemorySource, std::cell::RefCell<Vec<Change>>, std::cell::Cell<u32>);
impl Later {
    fn answers(&self, ticket: u32, how: &str) {
        self.1.borrow_mut().push(Change::Put { address: "drill".into(), tree: Rc::new(parse(&format!("LAST ( TICKET {ticket}, {how} )")).unwrap()) });
    }
}
impl Source for Later {
    fn open(&self, address: &str, ask: Option<&Node>) -> Option<Rc<Node>> {
        self.0.open(address, ask)
    }
    fn act(&self, _: &Node) -> Node {
        self.2.set(self.2.get() + 1);
        parse(&format!("RECEIPT drill ( TICKET {} )", self.2.get())).unwrap()
    }
    fn changes(&self, since: usize) -> (Vec<Change>, usize) {
        let log = self.1.borrow();
        (log.get(since..).unwrap_or_default().to_vec(), log.len())
    }
}

#[test]
fn a_send_waits_for_the_answer_to_its_ticket() {
    let view = "VIEW
  FORMAT 1
  BODY
    we:Row
      LOCAL ( FIELD ( NAME how, TYPE string, INITIAL ( VALUE open ) ) )
      ON ( EVENT press )
        DO
          SEND
            OP record.update
            ARGS ( ARG Item, ARG drill, ARG ( OBJECT ( ENTRY ( NAME name, VALUE x ) ) ) )
            THEN ( SET_LOCAL ( NAME how, VALUE saved ), CALL ( PROFILE form, NAME sent ) )
            ELSE ( SET_LOCAL ( NAME how, VALUE <result/message> ) )
      TEXT <local/how>";
    let source = Rc::new(Later(MemorySource::new(parse(DATA).unwrap()), Default::default(), 0.into()));
    let s = Session::new(Rc::new(read_view(&parse(view).unwrap()).unwrap()), source.clone(), Rc::new(NoHost), "tools");
    let mut page = Page::default();
    page.apply(&s.flush());
    let press = page.handler("press", 0);

    assert!(s.fire(press, &json!({})).is_empty());
    page.apply(&s.flush());
    assert_eq!(page.text(0), "[[open]]", "a receipt is not success");
    s.fire(press, &json!({}));
    assert_eq!(source.2.get(), 1, "the same thing is not sent again while the first is on its way");

    source.answers(7, "OK");
    source.answers(1, "PENDING");
    assert!(s.settled().is_empty(), "somebody else's answer, and one that is none yet");
    source.answers(1, "OK");
    assert_eq!(s.settled().iter().map(|e| e.name.as_str()).collect::<Vec<_>>(), ["sent"]);
    page.apply(&s.flush());
    assert_eq!(page.text(0), "[[saved]]");

    for (ticket, how, says) in [(2, "REFUSAL ( KIND invalid, WHAT \"no\" )", "no"), (3, "UNKNOWN ( WHAT \"nobody knows\" )", "nobody knows")] {
        s.fire(press, &json!({}));
        source.answers(ticket, how);
        assert_eq!(s.settled().iter().map(|e| e.name.as_str()).collect::<Vec<_>>(), ["refused"]);
        page.apply(&s.flush());
        assert_eq!(page.text(0), format!("[[{says}]]"));
    }
}

#[test]
fn a_source_in_memory_answers_a_question() {
    let source = MemorySource::new(parse(DATA).unwrap());
    let ids = |ask: &str| {
        let group = source.open("Item", Some(&parse(ask).unwrap())).unwrap();
        let ids: Vec<&str> = group.all("RECORD").filter_map(|r| r.value.as_ref()?.text()).collect();
        format!("{} of {}", ids.join(","), ui_tree::print_line(group.get("COUNT").unwrap()))
    };
    assert_eq!(ids("ASK"), "drill,saw of COUNT 2");
    assert_eq!(ids("ASK ( WHERE ( OBJECT ( ENTRY ( NAME kind, VALUE hand ) ) ) )"), "saw of COUNT 1");
    assert_eq!(ids("ASK ( ORDER ( OBJECT ( ENTRY ( NAME name, VALUE desc ) ) ), LIMIT 1 )"), "saw of COUNT 2");
    assert_eq!(ids("ASK ( TEXT \"DRI\" )"), "drill of COUNT 1");
    assert_eq!(ids("ASK ( TIE ( NODE <l1>, LIST item ) )"), "drill of COUNT 1");
    assert_eq!(ids("ASK ( FROM 1, LIMIT 5 )"), "saw of COUNT 2");
    let loans = source.open("Loan", Some(&parse("ASK ( TIE ( NODE <saw>, FIELD item ) )").unwrap())).unwrap();
    assert_eq!(loans.all("RECORD").count(), 0);
}

/// Hands on what it is asked, answers with the first rows it has and says what it left.
struct Short(MemorySource, &'static str, std::cell::RefCell<Vec<String>>);
impl Source for Short {
    fn open(&self, address: &str, ask: Option<&Node>) -> Option<Rc<Node>> {
        ask.into_iter().for_each(|a| self.2.borrow_mut().push(ui_tree::print_line(a)));
        let mut tree = (*self.0.open(address, None)?).clone();
        tree.children.extend(parse(&format!("X ( {} )", self.1)).unwrap().children);
        Some(Rc::new(tree))
    }
    fn act(&self, action: &Node) -> Node {
        self.0.act(action)
    }
    fn changes(&self, since: usize) -> (Vec<Change>, usize) {
        self.0.changes(since)
    }
}

#[test]
fn the_source_gets_the_question_and_the_view_sees_what_it_left_out() {
    let view = "VIEW
  FORMAT 1
  BODY
    we:Row
      LOCAL ( FIELD ( NAME min, TYPE string, INITIAL ( VALUE hand ) ) )
      ASK
        NAME items
        OF ( VALUE Item )
        WHERE ( OBJECT ( ENTRY ( NAME kind, VALUE <local/min> ) ) )
        ORDER ( OBJECT ( ENTRY ( NAME name, VALUE asc ) ) )
        TEXT \"s\"
        LIMIT 20
      EACH ( ITEMS <local/items>, AS i, TEXT <i/name> )
      TEXT ( EXPR \"`${local.itemsStatus.partial} ${local.itemsStatus.total}`\" )";
    let look = |says| {
        let source = Rc::new(Short(MemorySource::new(parse(DATA).unwrap()), says, Default::default()));
        let s = Session::new(Rc::new(read_view(&parse(view).unwrap()).unwrap()), source.clone(), Rc::new(NoHost), "tools");
        let mut page = Page::default();
        page.apply(&s.flush());
        let asked = source.2.borrow().join("; ");
        (page.text(0), asked, s.partial())
    };
    let (shown, asked, partial) = look("LEFT ( VALUE where, VALUE text ), PARTIAL 2400");
    assert_eq!(asked, "ASK ( WHERE ( OBJECT ( ENTRY ( NAME \"kind\", VALUE \"hand\" ) ) ), ORDER ( OBJECT ( ENTRY ( NAME \"name\", VALUE \"asc\" ) ) ), TEXT \"s\", LIMIT 20 )");
    assert_eq!(shown, "[[Saw true 1]]", "what is left is worked out here, and the view can see that there is more");
    assert_eq!(partial, [engine::Partial { shape: "Item".into(), shown: 2, total: 2400 }]);
    assert_eq!(look("LEFT ( VALUE where, VALUE text )").2, []);
}

#[test]
fn who_was_away_for_long_looks_at_everything_again() {
    let (s, source) = mounted();
    let mut page = Page::default();
    page.apply(&s.flush());
    for i in 0..5000 {
        source.act(&parse(&format!("EMIT ( UPDATE drill ( name \"Drill {i}\" ) )")).unwrap());
    }
    source.act(&parse("EMIT ( DELETE saw )").unwrap());
    assert!(source.changes(4000).0.len() < 2001, "not all of it is kept");
    page.apply(&s.flush());
    assert_eq!(page.text(0), "[[[1 things] [Hand] [Drill 4999 lent]]]");
}

#[test]
fn the_name_of_a_source_is_one_step_of_an_address() {
    let mut nav = engine::Navigation::new("127.0.0.1:12000/uuid");
    let base = nav.path();
    nav.go(&format!("{base}/desk?of=x"));
    assert_eq!((nav.segments.clone(), nav.path()), (vec!["desk".to_string()], format!("{base}/desk")));
    assert_eq!(base.split('/').count(), 3);
}

/// A view with one text, over a list of so many numbers.
fn worked(expr: &str, many: usize) -> (Session, String) {
    let view = format!("VIEW\n  FORMAT 1\n  USES ( PREFIX we, ADDRESS builtin:we )\n  BODY\n    we:text ( TEXT ( EXPR {expr:?} ) )\n    we:text ( TEXT ( EXPR \"1 + 1\" ) )");
    let s = Session::new(Rc::new(read_view(&parse(&view).unwrap()).unwrap()), Rc::new(MemorySource::new(parse(DATA).unwrap())), Rc::new(NoHost), "tools");
    s.provide("many", (0..many).map(|n| Value::from(n as f64)).collect::<Vec<_>>().into());
    let text = Json::Array(s.flush()).to_string();
    (s, text)
}

#[test]
fn what_takes_too_much_is_left_out_and_said() {
    let (s, text) = worked("count(many.filter(a, a > 1))", 1000);
    assert!(!s.limited() && text.contains("998"), "{text}");
    let deep = "count(many.filter(a, many.exists(b, many.exists(c, many.exists(d, a + b + c + d < 0)))))";
    let grown = format!("['abcdefghijklmnop']{}", (0..60).map(|i| format!(".map(v{i}, `${{v{i}}}${{v{i}}}`)")).collect::<String>());
    for expr in [deep, &grown, "many.map(a, sortBy(many, 'x')).map(b, sortBy(many, 'x')).map(c, sortBy(many, 'x'))"] {
        let from = std::time::Instant::now();
        let (s, text) = worked(expr, 1000);
        assert!(s.limited(), "{expr}");
        // The rest of the view is there.
        assert!(text.contains("\"text\":\"2\""), "{text}");
        assert!(from.elapsed().as_secs() < 60, "{:?}", from.elapsed());
        // It is known now, and not tried again until something in it is another. And then it can be all right.
        let again = std::time::Instant::now();
        s.provide("other", 1.0.into());
        s.flush();
        assert!(s.limited() && again.elapsed().as_millis() < 200, "{:?}", again.elapsed());
        s.provide("many", vec![Value::from(1.0)].into());
        s.flush();
        assert!(expr == grown || !s.limited());
    }
}

#[test]
fn links_as_deep_as_there_are_records_do_not_end_the_stack() {
    let card = |i: usize| format!("n{i}").into();
    let chain = |n: usize| -> Vec<Value> {
        let link = |i: usize| [("id", format!("l{i}")), ("source", format!("n{i}")), ("target", format!("n{}", i + 1))].into_iter().map(|(k, v)| (k.into(), v.into())).collect::<indexmap::IndexMap<_, _>>().into();
        vec![(0..=n).map(card).collect::<Vec<Value>>().into(), (0..n).map(link).collect::<Vec<Value>>().into()]
    };
    let below = |n: usize| {
        let cut = std::cell::Cell::new(false);
        let forest = engine::functions::call("spanningForest", &chain(n), &cut).unwrap().to_json();
        (forest["descendants"]["n0"].as_array().unwrap().len(), cut.get())
    };
    assert_eq!(below(100), (100, false));
    // On a small stack, as a page has.
    let deep = std::thread::Builder::new().stack_size(256 * 1024).spawn(|| {
        let link = |i: usize| [("source", format!("n{i}")), ("target", format!("n{}", i + 1))].into_iter().map(|(k, v)| (k.into(), v.into())).collect::<indexmap::IndexMap<_, _>>().into();
        let args: Vec<Value> = vec![(0..=8000).map(|i| format!("n{i}").into()).collect::<Vec<Value>>().into(), (0..8000).map(link).collect::<Vec<Value>>().into()];
        let cut = std::cell::Cell::new(false);
        engine::functions::call("spanningForest", &args, &cut).unwrap();
        cut.get()
    });
    assert!(deep.unwrap().join().unwrap(), "more than is kept, and it says so");
}
