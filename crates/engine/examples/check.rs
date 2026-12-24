//! Reads view trees and says whether they are whole: `cargo run --example check -- trees/*.tree`.
fn main() {
    let mut bad = 0;
    for path in std::env::args().skip(1) {
        let text = std::fs::read_to_string(&path).unwrap_or_default();
        let result = ui_tree::parse(&text).map_err(|e| e.to_string()).and_then(|t| {
            let again = ui_tree::parse(&ui_tree::print(&t)).map_err(|e| e.to_string())?;
            if again != t {
                return Err("printed and read again it is another tree".into());
            }
            if t.symbol == "VIEW" {
                engine::read_view(&t)?;
            }
            Ok(t.count())
        });
        match result {
            Ok(n) => println!("ok   {path}: {n} nodes"),
            Err(e) => {
                bad += 1;
                println!("BAD  {path}: {e}");
            }
        }
    }
    std::process::exit(bad);
}
