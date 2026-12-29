use std::path::Path;

fn walk(path: &Path, count: &mut usize) {
    for item in std::fs::read_dir(path).unwrap() {
        let path = item.unwrap().path();
        if path.is_dir() { walk(&path, count); }
        else if path.extension().is_some_and(|ext| ext == "tree") {
            let text = std::fs::read_to_string(&path).unwrap();
            ui_tree::parse_all(&text).unwrap_or_else(|e| panic!("{}: {e:?}", path.display()));
            *count += 1;
        }
    }
}

#[test]
fn every_repository_tree_parses() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../trees");
    let mut count = 0;
    walk(&root, &mut count);
    assert!(count > 30, "only {count} trees checked");
    println!("parsed {count} trees");
}

#[test]
fn ai_view_contains_no_secret_form_or_executor_method() {
    let text = include_str!("../../../trees/node/ai-setup.tree");
    assert!(!text.contains("apiKey"));
    assert!(!text.contains("weApp"));
    // No call of the executor by its name: a view emits what was pressed, and the host looks the deed up.
    assert!(!text.contains("\"ai."));
    assert!(text.contains("PROFILE page"));
}