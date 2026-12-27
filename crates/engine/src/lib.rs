//! View trees and data trees in, a resolved tree and its changes out.
//!
//! The resolved tree is what is left when every loop, condition, slot, route and expression is
//! answered: elements with plain props, event names with a handler number, and text. A renderer needs
//! nothing else, and layout is its own business.
#![forbid(unsafe_code)]

pub mod functions;
pub mod guard;
mod navigation;
mod session;
pub mod source;
pub mod values;
mod view;

pub use navigation::Navigation;
pub use session::{Effect, Host, Partial, Session, Stats};
pub use source::{Change, MemorySource, Question, Source};
pub use view::{read_view, View};
