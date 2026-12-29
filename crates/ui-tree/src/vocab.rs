//! Every word of the view form, in one file, under one format number.
//!
//! The words are those of `sdna-bundle.md` section 5. Marked with `+` are the ones this prototype
//! added because the draft has no word for the thing.
//!
//! A symbol `prefix:name` is a component: `we:button`, `we:Column`. The head of the view says once what
//! each prefix stands for: `USES ( PREFIX we, ADDRESS builtin:we )`. The engine passes the address and
//! the name through; only the renderer knows what is behind them.

/// The view format. A reader refuses a number it does not know.
pub const FORMAT: f64 = 1.0;

// Definition
pub const VIEW: &str = "VIEW";
pub const FORMAT_WORD: &str = "FORMAT";
/// Binds a component prefix to the address of a catalog.
pub const USES: &str = "USES";
pub const PREFIX: &str = "PREFIX";
pub const ADDRESS: &str = "ADDRESS";
/// + what a view is for: a shape, or a kind of node. The browser picks a view by it.
pub const FOR: &str = "FOR";
pub const BODY: &str = "BODY";
pub const PANEL: &str = "PANEL";
pub const LANE: &str = "LANE";
pub const ID: &str = "ID";
/// + a panel that is there but shut until something opens it.
pub const CLOSED: &str = "CLOSED";

// Nodes
pub const PROP: &str = "PROP";
pub const NAME: &str = "NAME";
pub const TEXT: &str = "TEXT";
pub const KEY: &str = "KEY";
/// The named slot of the parent component this node goes into.
pub const SLOT: &str = "SLOT";
pub const THEME: &str = "THEME";

// Values. `VALUE` holds a literal or a hole `<a/b>`; `EXPR` holds one expression as text.
pub const VALUE: &str = "VALUE";
pub const EXPR: &str = "EXPR";
/// + `OBJECT ( ENTRY ( NAME k, <value> ) )` and `LIST ( <value>, … )`.
pub const OBJECT: &str = "OBJECT";
pub const ENTRY: &str = "ENTRY";
pub const LIST: &str = "LIST";

// Blocks
pub const IF: &str = "IF";
pub const TEST: &str = "TEST";
pub const THEN: &str = "THEN";
pub const ELSE: &str = "ELSE";
pub const EACH: &str = "EACH";
/// + the second source of an EACH: a value the host or the view already has.
pub const ITEMS: &str = "ITEMS";
pub const AS: &str = "AS";
pub const ONE: &str = "ONE";
/// + `ONE ( AGENT <did>, AS who )`, for `PATTERN /PROFILE(AGENT=…)`.
pub const AGENT: &str = "AGENT";
/// + a group of nodes with no component of its own. As the root of a tree: a view for one kind of thing, drawn
/// as a card on a level (`SIZE small`) or whole when one is in it (`SIZE large`). It has what a `VIEW` has.
pub const FRAGMENT: &str = "FRAGMENT";
pub const SIZE: &str = "SIZE";
pub const ANIMATE: &str = "ANIMATE";
pub const SURFACE: &str = "SURFACE";
pub const PART: &str = "PART";
pub const SUBJECT: &str = "SUBJECT";
pub const SLOT_OUTLET: &str = "SLOT_OUTLET";
/// + where the panels of one lane are drawn.
pub const PANEL_OUTLET: &str = "PANEL_OUTLET";
/// + what a slot draws when no view was put in it.
pub const DEFAULT: &str = "DEFAULT";
pub const ROUTES: &str = "ROUTES";
pub const ROUTE: &str = "ROUTE";
pub const PATH: &str = "PATH";
pub const ROUTE_OUTLET: &str = "ROUTE_OUTLET";

// Local state
pub const LOCAL: &str = "LOCAL";
pub const FIELD: &str = "FIELD";
pub const TYPE: &str = "TYPE";
pub const INITIAL: &str = "INITIAL";
pub const SYNC_PARAM: &str = "SYNC_PARAM";
pub const PERSIST: &str = "PERSIST";

// Data. `ASK ( NAME n, OF <shape>, … )`: + OF, WITH, WHERE, WITHIN and WHEN stand in for a pattern
// until the engine matches Semtrex.
pub const ASK: &str = "ASK";
pub const OF: &str = "OF";
pub const WHERE: &str = "WHERE";
pub const WITH: &str = "WITH";
pub const WITHIN: &str = "WITHIN";
pub const ORDER: &str = "ORDER";
pub const LIMIT: &str = "LIMIT";
pub const WHEN: &str = "WHEN";
// `TEXT` in an ASK: only what has these words in one of its texts. `FROM` (below): how many to leave out first.

// Actions
pub const ON: &str = "ON";
pub const EVENT: &str = "EVENT";
pub const DO: &str = "DO";
pub const CALL: &str = "CALL";
pub const PROFILE: &str = "PROFILE";
pub const ARGS: &str = "ARGS";
pub const ARG: &str = "ARG";
/// Sends an operation to the source. + named by `OP` until `/CAN` gives the operation itself.
pub const SEND: &str = "SEND";
pub const OP: &str = "OP";
pub const FINALLY: &str = "FINALLY";
pub const SET_LOCAL: &str = "SET_LOCAL";
pub const RESET_LOCAL: &str = "RESET_LOCAL";
pub const TOGGLE_LOCAL: &str = "TOGGLE_LOCAL";
pub const TOGGLE_IN: &str = "TOGGLE_IN";
pub const CALL_LOCAL: &str = "CALL_LOCAL";
pub const TOUCH: &str = "TOUCH";

/// Data trees and the port between engine and source.
///
/// A node says what it is by its symbol (its kind) and where it is by its value (its address). Its
/// fields come first, then its children in named groups: `GROUP ( NAME Item, OF Item, COUNT 10, … )`.
/// A record names its shape with `OF`. A group opened as a page also says `FROM`.
///
/// `open` takes one more tree, a question about the group, every part of it optional:
///
/// ```text
/// ASK
///   WHERE ( OBJECT ( ENTRY ( NAME state, VALUE open ), ENTRY ( NAME weight, OBJECT ( ENTRY ( NAME gt, VALUE 3 ) ) ) ) )
///   ORDER ( OBJECT ( ENTRY ( NAME title, VALUE asc ), ENTRY ( NAME createdAt, VALUE desc ) ) )
///   TEXT "ladder"                         in any of its texts
///   TIE ( NODE <a>, FIELD topic )         those whose own field `topic` names <a>
///   TIE ( NODE <a>, LIST people )         those the list `people` of <a> names
///   FROM 36
///   FACE                                  at the space, with LIMIT 0: somebody sees it from outside. What it shows there is asked
///                                         for: WHAT_FOR, COLOUR, PICTURE, COVER, who is in it (MEMBER), who is in a call now
///                                         (CALL ( MEMBER … )), and how it stands with the others (SYNC in-order, coming, joining, broken).
///                                         LOOK is there without FACE: its colour, ground and orb are worked out from it, at everybody
///   LIMIT 18                              0: the head of the group alone; at the space: what is known, and nobody is asked
/// ```
///
/// The conditions of WHERE are those of We's where-object. Without ORDER the order is the source's own.
///
/// The answer is the group with the records that fit. Its `COUNT` is how many fit in all. A part that
/// the source can not answer is named in `LEFT ( VALUE where )`: then FROM and LIMIT are left too, and
/// whoever asked does those parts over what came. `PARTIAL 2400` says that not all came that were asked
/// for, out of so many: nobody may take what is there for everything.
///
/// The other question is `DESCRIBE`: what is this place? Every address answers it, or refuses with
/// `not-supported`, and then a browser reads what it can from what is there. The answer has no values (they
/// are asked for as before) and does not say what may be done now (that is the `CAN`):
///
/// ```text
/// DESCRIPTION Task
///   KIND GROUP                            one of the core kinds below, and nothing else
///   NAME Task, LABEL "tasks"
///   WHAT_FOR "What we said we would do."  one sentence
///   COLOUR 150                            of its kind, as a hue
///   CONNECTS ( FROM source, TO target, WORDS label )     of a kind whose records connect two others: the names of its fields. `BELOW includes`: with these words TO is a part of FROM, and stands below it.
///                                         Such records are lines between things and stand nowhere themselves
///   ICON hammer                           of its kind: the name of an icon (Phosphor's names, as We has them)
///   FIELD ( NAME port, TYPE number, WHAT_FOR "…", REQUIRED, MANY, SECRET, RESTART, FIXED, ONE_OF ( VALUE a ), OF Person, SECTION "Calls" )
///                                         its own: TYPE is string, number, boolean, time, ref, lines or json.
///                                         With COLUMN 1 it is the first column where these things stand in a list
///   INSIDE ( NAME Task, KIND GROUP, LABEL "tasks", WHAT_FOR "…" )      what can be in it
///   EACH ( KIND RECORD, NAME Task, FIELD …, FLOW … )                   of a group: what each thing in it is
///   ACTION ( NAME restart, LABEL "Restart", WHAT_FOR "…", CONFIRM "…" )
///   FLOW ( NAME Delivery, WHAT_FOR "…", STATE ( NAME open ), STEP ( NAME start, FROM open, TO doing, NEEDS 1 ) )
///   ARRANGE ( MODE grow, FOLLOW ( REL Task.part_of, DEPTH 2 ), SIZE ( BY count ), ROOM 40 )
///                                         of a kind: how its things stand on a level, when nobody says otherwise.
///                                         With SHOW list they are rows at first, and not cards
///   KEPT_BY group ( WHAT "…" )            who keeps the rules: server, admins, group or me
///   MISSING "who keeps the rules"         what the place can not say about itself
/// ```
pub mod data {
    // Kinds: these seven, and no others. What a thing is beyond that stands in its description.
    pub const PERSPECTIVE: &str = "PERSPECTIVE";
    pub const NEIGHBOURHOOD: &str = "NEIGHBOURHOOD";
    pub const RECORD: &str = "RECORD";
    pub const EXPRESSION: &str = "EXPRESSION";
    pub const LANGUAGE: &str = "LANGUAGE";
    // Descriptions
    pub const DESCRIBE: &str = "DESCRIBE";
    pub const DESCRIPTION: &str = "DESCRIPTION";
    pub const WHAT_FOR: &str = "WHAT_FOR";
    pub const INSIDE: &str = "INSIDE";
    pub const FLOW: &str = "FLOW";
    pub const STATE: &str = "STATE";
    pub const STEP: &str = "STEP";
    pub const KEPT_BY: &str = "KEPT_BY";
    pub const MISSING: &str = "MISSING";
    /// Of a record: where it stands in a flow, `RUN ( FLOW Delivery, STATE doing, VOTE ( TO done, BY <did> ) )`.
    pub const RUN: &str = "RUN";
    /// Of a level: how it is arranged and where things stand on it that somebody moved, for all:
    /// `PLACES ( ARRANGE ( MODE tree ), PLACE ( NODE <a>, X 0.2, Y -0.1 ) )`. X and Y go from the middle, as parts
    /// of the level's width and height: never pixels. `PLACE ( NODE <b>, BESIDE <a>, ANGLE 1.57, FAR 2 )` stands beside another
    /// thing, so many of its half widths away. `BY` and `AT` say whose word it was and when: the latest counts. Changed by the actions `place` and `arrange` of its CAN; without them it can only be mine.
    pub const PLACES: &str = "PLACES";
    pub const PLACE: &str = "PLACE";
    pub const BESIDE: &str = "BESIDE";
    pub const ARRANGE: &str = "ARRANGE";
    pub const VOTE: &str = "VOTE";
    /// Of a record: whether its signature was checked by the source, `valid`, `invalid` or `unknown`. Without
    /// it the source says nothing about it. Asked for with `ASK ( PROOF )` where it costs a question.
    pub const PROOF: &str = "PROOF";
    /// Of a neighbourhood: who is in it, as far as the source knows, `MEMBER <did> ( NAME "Mira" )`.
    pub const MEMBER: &str = "MEMBER";
    // Of a space: who is looking, as this source knows them, and the names of all its shapes.
    pub const ME: &str = "ME";
    /// Of a neighbourhood: somebody else shared it. Its name is theirs to change.
    pub const THEIRS: &str = "THEIRS";
    pub const SHAPES: &str = "SHAPES";
    // Inside a node
    pub const OF: &str = "OF";
    pub const GROUP: &str = "GROUP";
    pub const COUNT: &str = "COUNT";
    pub const FROM: &str = "FROM";
    /// In a question: the records tied to one node, by a `FIELD` of their own or by a `LIST` of the node's.
    pub const TIE: &str = "TIE";
    /// As the root of a tree it is a kind: the program that carries the spaces.
    pub const NODE: &str = "NODE";
    /// In an answer: the parts of the question that are left to whoever asked.
    pub const LEFT: &str = "LEFT";
    /// In an answer: there are more than came. The value is how many.
    pub const PARTIAL: &str = "PARTIAL";
    /// A child that is only named: `REF <address>`.
    pub const REF: &str = "REF";
    pub const BY: &str = "BY";
    pub const AT: &str = "AT";
    pub const CAN: &str = "CAN";
    /// In a node whose content is on its way: a source that has to ask somebody else first. The source
    /// reports a change when it is there.
    pub const PENDING: &str = "PENDING";
    // People and who is there. A person is `RECORD <did> ( OF person, NAME, PICTURE, DID )`: what they say of themselves.
    pub const PICTURE: &str = "PICTURE";
    /// Of a space: the picture that is behind everything in it.
    pub const COVER: &str = "COVER";
    /// Of a kind, beside its `LABEL` and `COLOUR`: the name of its icon.
    pub const CONNECTS: &str = "CONNECTS";
    pub const ICON: &str = "ICON";
    pub const DID: &str = "DID";
    /// In a person: somebody else here has the same name, so the DID has to stand beside it.
    pub const ALIKE: &str = "ALIKE";
    /// In a record of a space that carries signals: the address of the group of those who are at it now. Its
    /// `CAN` has `put`, to be there until `take`. Nothing of it is a record.
    pub const HERE: &str = "HERE";
    /// In an action of kind `copy`: the text the host copies. Nothing is sent.
    pub const COPY: &str = "COPY";
    // Actions and answers
    pub const ACTION: &str = "ACTION";
    pub const LABEL: &str = "LABEL";
    pub const PARAMS: &str = "PARAMS";
    pub const SECRET: &str = "SECRET";
    /// Of an action: no view may ask for it, only the browser's own pages. The word says why: `pay`, `wallet`, `export`,
    /// `sign`, `secret`, `rights`, `rules`, `space`, `install` or `consent`. The engine refuses it to views.
    pub const GUARD: &str = "GUARD";
    /// Of an action that makes something: the action of the new thing that takes it away again.
    pub const UNDO: &str = "UNDO";
    pub const EMIT: &str = "EMIT";
    pub const CREATE: &str = "CREATE";
    pub const UPDATE: &str = "UPDATE";
    pub const DELETE: &str = "DELETE";
    /// The action was taken. With a `TICKET` it was only sent: the answer comes as a change whose tree is
    /// `LAST ( TICKET n, OK )`, or a `REFUSAL` or `UNKNOWN` in place of `OK`. Without one it is done.
    pub const RECEIPT: &str = "RECEIPT";
    pub const TICKET: &str = "TICKET";
    pub const LAST: &str = "LAST";
    pub const OK: &str = "OK";
    /// Nobody knows whether it was done: the line broke before the answer. It has a `WHAT`, as a refusal has.
    pub const UNKNOWN: &str = "UNKNOWN";
    pub const REFUSAL: &str = "REFUSAL";
    pub const KIND: &str = "KIND";
    pub const WHAT: &str = "WHAT";
}
