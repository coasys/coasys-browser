Copied from coasys/we, `crates/renderer/we-expr` at f73efaab9 (branch reslice/p4-egui-app).
MIT licence, as stated in the `package.json` of that repository. Copyright: the authors of We (James Weir and
contributors, Coasys). That repository has no file with the text of the licence, so there is none here. Left out: its tests and benches, which need We's fixture crate. The manifest is shorter.
Changed here: an environment can end an evaluation (`Env::step`, asked in `eval.rs`, handed on in `macros.rs`).
