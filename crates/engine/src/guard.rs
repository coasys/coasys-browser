//! What no view may do, whoever wrote it. A view is a tree somebody may have sent: it can ask for much that a place
//! offers, and the browser says what that is. Some things are only the browser's own to ask for, on pages it draws
//! itself: money, the wallet, taking data out, signing, secrets, who may do what, deleting a space, bringing in a view,
//! and the word that something may be done without asking. The engine refuses these before a source hears of them, so
//! neither the view nor the page around it can let one through.
use ui_tree::vocab::data::*;
use ui_tree::vocab::{ARG, ASK, LIMIT, NAME, OP};
use ui_tree::{Node, Val};

use crate::source::Source;

/// Kinds of action that are guarded by what they are.
const KINDS: [&str; 9] = ["pay", "wallet", "export", "sign", "rights", "rules", "install", "consent", "secret"];

fn word(n: Option<&Node>) -> &str {
    n.and_then(|n| n.value.as_ref()).and_then(Val::text).unwrap_or_default()
}
fn why(guard: &str) -> &'static str {
    match guard {
        "pay" | "wallet" => "it is about money",
        "export" => "it takes data out of the node",
        "sign" => "it signs in your name",
        "secret" => "it takes a secret",
        "rights" | "rules" => "it changes who may do what",
        "space" => "it takes a whole space away",
        "install" => "it brings in something that runs",
        "consent" => "it would answer for you",
        _ => "it is only the browser's own to ask for",
    }
}

/// The refusal for an action of a view, or nothing when it may go on to the source.
pub fn refused(source: &dyn Source, action: &Node) -> Option<Node> {
    let op = action.children.first()?;
    let args: Vec<&Node> = op.children.iter().filter(|c| c.symbol == ARG).collect();
    let at = |i: usize| word(args.get(i).copied()).to_string();
    let name = word(Some(op)).to_string();
    // An action by its name, or a record as `CREATE`, `UPDATE` and `DELETE` say it, or an operation on records.
    let (address, by) = match (op.symbol.as_str(), name.as_str()) {
        (OP, "act") => (at(0), By::Name(at(1))),
        (CREATE, _) => (name, By::Kind("create")),
        (UPDATE, _) => (name, By::Kind("edit")),
        (DELETE, _) => (name, By::Kind("delete")),
        _ => return KINDS.iter().find(|k| name.split(['.', '_']).any(|w| w == **k)).map(|k| refusal(&name, k)),
    };
    // Only what may be done there is read, so no records are asked for. A place itself says that only when all of it is asked for.
    let head = (!address.is_empty()).then(|| Node::new(ASK).child(Node::with(LIMIT, Val::Num(0.0))));
    let here = source.open(&address, head.as_ref());
    let offer = here.as_ref().and_then(|t| t.get(CAN)).and_then(|can| can.all(ACTION).find(|a| match &by {
        By::Name(n) => a.text_of(NAME) == Some(n),
        By::Kind(k) => a.text_of(KIND) == Some(k) || a.text_of(NAME) == Some(k),
    }).cloned());
    let kind = offer.as_ref().and_then(|a| a.text_of(KIND)).unwrap_or_default().to_string();
    let guard = match &offer {
        Some(a) if a.get(GUARD).is_some() => a.text_of(GUARD).unwrap_or("own").to_string(),
        Some(a) if a.get(PARAMS).is_some_and(|p| p.children.iter().any(|p| p.get(SECRET).is_some())) => "secret".into(),
        _ if KINDS.contains(&kind.as_str()) => kind,
        // A place itself, and not something in it.
        _ if address.is_empty() && (kind == "delete" || matches!(by, By::Kind("delete"))) => "space".into(),
        _ => return None,
    };
    let label = offer.as_ref().and_then(|a| a.text_of(LABEL)).unwrap_or("This").to_string();
    Some(refusal(&label, &guard))
}
enum By {
    Name(String),
    Kind(&'static str),
}

fn refusal(what: &str, guard: &str) -> Node {
    Node::new(REFUSAL)
        .child(Node::with(KIND, Val::Word("not-for-views".into())))
        .child(Node::with(WHAT, Val::Str(format!("{what}: no view may do this, {}. The browser's own page of it can.", why(guard)))))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::source::Change;
    use std::rc::Rc;

    struct Fake(Node);
    impl Source for Fake {
        fn open(&self, address: &str, _: Option<&Node>) -> Option<Rc<Node>> {
            if address.is_empty() { Some(Rc::new(self.0.clone())) } else { self.0.children.iter().find(|c| c.symbol == RECORD && word(Some(c)) == address).cloned().map(Rc::new) }
        }
        fn act(&self, _: &Node) -> Node {
            Node::new(RECEIPT)
        }
        fn changes(&self, _: usize) -> (Vec<Change>, usize) {
            (vec![], 0)
        }
    }
    fn place() -> Fake {
        Fake(ui_tree::parse("SPACE
  NAME \"S\"
  CAN ( ACTION ( NAME leave, KIND delete, LABEL \"Delete it\" ), ACTION ( NAME edit, KIND edit ), ACTION ( NAME shape, KIND rules, GUARD rules ), ACTION ( NAME flow, KIND rules, GUARD rules ), ACTION ( NAME bring, KIND rules, GUARD rules, LABEL \"Bring in a set of kinds\" ) )
  RECORD a ( CAN ( ACTION ( NAME edit, KIND edit ), ACTION ( NAME delete, KIND delete ), ACTION ( NAME send, KIND start, GUARD pay, LABEL \"Send\" ), ACTION ( NAME unlock, KIND start, PARAMS ( PARAM ( NAME pass, SECRET ) ) ), ACTION ( NAME sign, KIND sign ), ACTION ( NAME hello, KIND start ) ) )
  RECORD views: ( CAN ( ACTION ( NAME install, KIND install, GUARD install, LABEL \"Put a view in\" ) ) )
  RECORD b ( CAN ( ACTION ( NAME remove, KIND delete, GUARD space, LABEL \"Remove\" ) ) )").unwrap())
    }
    fn go(text: &str) -> Option<String> {
        refused(&place(), &ui_tree::parse(text).unwrap()).map(|n| n.text_of(WHAT).unwrap().to_string())
    }

    #[test]
    fn what_no_view_may_do_is_refused_whatever_it_is_called() {
        for (text, why) in [
            ("EMIT ( OP act ( ARG a, ARG send, ARG ( OBJECT ) ) )", "money"),
            ("EMIT ( OP act ( ARG a, ARG unlock ) )", "secret"),
            ("EMIT ( OP act ( ARG a, ARG sign ) )", "signs"),
            ("EMIT ( OP act ( ARG \"\", ARG leave ) )", "whole space"),
            ("EMIT ( OP act ( ARG views:, ARG install, ARG ( OBJECT ) ) )", "brings in something"),
            ("EMIT ( OP act ( ARG \"\", ARG shape, ARG ( OBJECT ) ) )", "who may do what"),
            ("EMIT ( OP act ( ARG \"\", ARG flow, ARG ( OBJECT ) ) )", "who may do what"),
            ("EMIT ( OP act ( ARG \"\", ARG bring, ARG ( OBJECT ) ) )", "who may do what"),
            ("EMIT ( DELETE \"\" )", "whole space"),
            ("EMIT ( DELETE b )", "whole space"),
            ("EMIT ( OP act ( ARG b, ARG remove ) )", "whole space"),
            ("EMIT ( OP wallet.send ( ARG 1 ) )", "money"),
            ("EMIT ( OP consent.write )", "answer for you"),
        ] {
            let no = go(text).unwrap_or_default();
            assert!(no.contains(why), "{text}: {no}");
        }
    }

    #[test]
    fn the_rest_goes_to_the_source_which_has_its_own_rules() {
        for text in ["EMIT ( OP act ( ARG a, ARG edit ) )", "EMIT ( DELETE a )", "EMIT ( UPDATE a ( title x ) )", "EMIT ( OP act ( ARG a, ARG hello ) )", "EMIT ( OP act ( ARG a, ARG nothing ) )", "EMIT ( CREATE Thing )", "EMIT ( OP act ( ARG \"\", ARG edit ) )"] {
            assert_eq!(go(text), None, "{text}");
        }
    }
}
