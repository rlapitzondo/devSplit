use serde::Serialize;
use std::{path::{Component, Path}, process::Command};

#[derive(Serialize)]
pub struct Change { path: String, index: char, worktree: char }

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    root: String, branch: String, origin: bool, github_url: Option<String>, changes: Vec<Change>,
    branches: Vec<String>, ahead: Option<u32>, behind: Option<u32>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Commit { hash: String, author: String, date: String, subject: String }

#[derive(Serialize)]
pub struct GraphCommit {
    hash: String, parents: Vec<String>, author: String, date: String, subject: String, refs: Vec<String>,
}

#[derive(Serialize)]
pub struct Blame { hash: String, author: String, timestamp: i64, subject: String }

#[tauri::command]
pub async fn git_blame(path: String, line: u32) -> Result<Option<Blame>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        if line == 0 || line > 1_000_000 { return Ok(None); }
        let file = Path::new(&path).canonicalize().map_err(|_| "Archivo no disponible")?;
        let Some(parent) = file.parent() else { return Ok(None); };
        let Some(parent) = parent.to_str() else { return Ok(None); };
        let Ok(top) = run(parent, &["rev-parse", "--show-toplevel"]) else { return Ok(None); };
        let top = String::from_utf8_lossy(&top).trim().to_string();
        let Ok(canonical_top) = Path::new(&top).canonicalize() else { return Ok(None); };
        let Ok(relative) = file.strip_prefix(canonical_top) else { return Ok(None); };
        let Some(relative) = relative.to_str() else { return Ok(None); };
        let relative = if cfg!(windows) { relative.replace('\\', "/") } else { relative.to_string() };
        let range = format!("{line},{line}");
        let Ok(bytes) = run(&top, &["--literal-pathspecs", "blame", "--line-porcelain", "-L", &range, "--", &relative]) else {
            return Ok(None);
        };
        let text = String::from_utf8_lossy(&bytes);
        let mut lines = text.lines();
        let Some(hash) = lines.next().and_then(|l| l.split_whitespace().next()) else { return Ok(None); };
        if !valid_hash(hash) { return Ok(None); }
        let mut blame = Blame { hash: hash.into(), author: String::new(), timestamp: 0, subject: String::new() };
        for line in lines {
            if let Some(v) = line.strip_prefix("author ") { blame.author = v.into(); }
            else if let Some(v) = line.strip_prefix("author-time ") { blame.timestamp = v.parse().unwrap_or(0); }
            else if let Some(v) = line.strip_prefix("summary ") { blame.subject = v.into(); }
            else if line.starts_with('\t') { break; }
        }
        Ok(Some(blame))
    }).await.map_err(|_| "Git operation failed".to_string())?
}

#[derive(Serialize)]
pub struct Detail { text: String, files: Vec<String> }

fn valid_branch(root: &str, name: &str) -> bool {
    !name.is_empty() && name.len() <= 255 && !name.starts_with('-')
        && run(root, &["check-ref-format", &format!("refs/heads/{name}")]).is_ok()
}

fn valid_hash(hash: &str) -> bool {
    matches!(hash.len(), 40 | 64) && hash.bytes().all(|b| b.is_ascii_hexdigit())
}

fn run(root: &str, args: &[&str]) -> Result<Vec<u8>, String> {
    let output = Command::new("git").arg("-C").arg(root).args(args)
        .env("GIT_TERMINAL_PROMPT", "0").output()
        .map_err(|_| "Git no está disponible en PATH".to_string())?;
    if !output.status.success() { return Err("Git no pudo completar la operación. Revisá el repositorio, la identidad y las credenciales del sistema.".into()); }
    Ok(output.stdout)
}

fn github_url(remote: &str) -> Option<String> {
    let path = remote.strip_prefix("git@github.com:")
        .or_else(|| remote.strip_prefix("https://github.com/"))
        .or_else(|| remote.strip_prefix("ssh://git@github.com/"))?;
    let path = path.trim_end_matches('/').strip_suffix(".git").unwrap_or(path.trim_end_matches('/'));
    let parts: Vec<_> = path.split('/').collect();
    if parts.len() != 2 || parts.iter().any(|p| p.is_empty() || *p == "." || *p == ".."
        || !p.bytes().all(|c| c.is_ascii_alphanumeric() || b"-_.".contains(&c))) { return None; }
    Some(format!("https://github.com/{}/{}", parts[0], parts[1]))
}

fn status(root: &str) -> Result<Status, String> {
    let top = String::from_utf8_lossy(&run(root, &["rev-parse", "--show-toplevel"])?).trim().to_string();
    let branch = run(&top, &["symbolic-ref", "--quiet", "--short", "HEAD"])
        .map(|b| String::from_utf8_lossy(&b).trim().to_string()).unwrap_or_else(|_| "HEAD".into());
    let remote = run(&top, &["remote", "get-url", "origin"]).ok();
    let github = remote.as_ref().and_then(|b| github_url(String::from_utf8_lossy(b).trim()));
    let bytes = run(&top, &["-c", "core.fsmonitor=false", "status", "--porcelain=v1", "-z", "--untracked-files=all"])?;
    let mut rows = bytes.split(|&b| b == 0);
    let mut changes = Vec::new();
    while let Some(row) = rows.next() {
        if row.len() < 4 { continue; }
        let index = row[0] as char;
        let worktree = row[1] as char;
        let path = String::from_utf8_lossy(&row[3..]).into_owned();
        if matches!(index, 'R' | 'C') || matches!(worktree, 'R' | 'C') { rows.next(); }
        changes.push(Change { path, index, worktree });
    }
    let branches = run(&top, &["for-each-ref", "--format=%(refname:short)", "refs/heads"])
        .map(|b| String::from_utf8_lossy(&b).lines().map(str::to_owned).collect()).unwrap_or_default();
    let counts = run(&top, &["rev-list", "--left-right", "--count", "HEAD...@{upstream}"]).ok();
    let counts = counts.as_ref().and_then(|b| {
        let s = String::from_utf8_lossy(b);
        let mut parts = s.split_whitespace();
        Some((parts.next()?.parse::<u32>().ok()?, parts.next()?.parse::<u32>().ok()?))
    });
    Ok(Status { root: top, branch, origin: remote.is_some(), github_url: github, changes, branches,
        ahead: counts.map(|c| c.0), behind: counts.map(|c| c.1) })
}

#[tauri::command]
pub async fn git_status(root: String) -> Result<Status, String> {
    tauri::async_runtime::spawn_blocking(move || status(&root)).await.map_err(|_| "Git operation failed".to_string())?
}

#[tauri::command]
pub async fn git_action(root: String, action: String, path: Option<String>, message: Option<String>) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let top = String::from_utf8_lossy(&run(&root, &["rev-parse", "--show-toplevel"])?).trim().to_string();
        match action.as_str() {
            "stage" | "unstage" => {
                let path = path.ok_or("Missing path")?;
                if path.is_empty() || Path::new(&path).components().any(|c| !matches!(c, Component::Normal(_))) {
                    return Err("Invalid repository path".into());
                }
                if action == "stage" { run(&top, &["--literal-pathspecs", "add", "--", &path])?; }
                else { run(&top, &["--literal-pathspecs", "reset", "-q", "--", &path])?; }
            }
            "commit" => {
                let message = message.filter(|m| !m.trim().is_empty() && m.len() <= 4096).ok_or("Invalid commit message")?;
                run(&top, &["commit", "-m", &message])?;
            }
            "push" => {
                run(&top, &["symbolic-ref", "--quiet", "HEAD"])?;
                run(&top, &["push", "--set-upstream", "origin", "HEAD"])?;
            }
            "switch" | "createBranch" => {
                let name = path.ok_or("Missing branch")?;
                if !valid_branch(&top, &name) { return Err("Invalid branch name".into()); }
                if action == "switch" {
                    run(&top, &["show-ref", "--verify", "--quiet", &format!("refs/heads/{name}")])?;
                    run(&top, &["switch", "--no-guess", "--", &name])?;
                } else { run(&top, &["switch", "-c", &name])?; }
            }
            "fetch" => { run(&top, &["fetch", "origin"])?; }
            "pull" => { run(&top, &["pull", "--ff-only"])?; }
            "stageAll" => { run(&top, &["add", "--all", "--", "."])?; }
            _ => return Err("Unknown Git action".into()),
        }
        Ok(())
    }).await.map_err(|_| "Git operation failed".to_string())?
}

#[tauri::command]
pub async fn git_history(root: String, branch: Option<String>, skip: u32) -> Result<Vec<Commit>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let revision = if let Some(name) = branch {
            if !valid_branch(&root, &name) { return Err("Invalid branch name".into()); }
            format!("refs/heads/{name}")
        } else {
            if run(&root, &["rev-parse", "--verify", "--quiet", "HEAD"]).is_err() { return Ok(Vec::new()); }
            "HEAD".into()
        };
        let bytes = run(&root, &["log", "-n", "100", &format!("--skip={skip}"),
            "--format=%H%x00%an%x00%aI%x00%s%x00", &revision, "--"])?;
        let data = String::from_utf8_lossy(&bytes);
        let fields: Vec<_> = data.split('\0').collect();
        let mut commits = Vec::new();
        for row in fields.chunks_exact(4) {
            let hash = row[0].trim();
            if valid_hash(hash) { commits.push(Commit { hash: hash.into(), author: row[1].into(),
                date: row[2].into(), subject: row[3].into() }); }
        }
        Ok(commits)
    }).await.map_err(|_| "Git operation failed".to_string())?
}

#[tauri::command]
pub async fn git_graph(root: String, limit: u32) -> Result<Vec<GraphCommit>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let refs = run(&root, &["for-each-ref", "--format=%(objectname)%00%(refname:short)", "refs/heads", "refs/remotes"])?;
        let mut labels: std::collections::HashMap<String, Vec<String>> = Default::default();
        for row in String::from_utf8_lossy(&refs).lines() {
            if let Some((hash, name)) = row.split_once('\0') {
                if !name.ends_with("/HEAD") { labels.entry(hash.into()).or_default().push(name.into()); }
            }
        }
        let limit = format!("-n{}", limit.clamp(1, 1200));
        let mut args = vec!["log", "--all", "--topo-order", "--no-show-signature", "--no-decorate", &limit,
            "--format=%H%x00%P%x00%an%x00%aI%x00%s%x00"];
        if run(&root, &["rev-parse", "--verify", "--quiet", "HEAD"]).is_ok() { args.push("HEAD"); }
        args.push("--");
        let bytes = run(&root, &args)?;
        let data = String::from_utf8_lossy(&bytes);
        let fields: Vec<_> = data.split('\0').collect();
        let mut commits = Vec::new();
        for row in fields.chunks_exact(5) {
            let hash = row[0].trim();
            if valid_hash(hash) {
                commits.push(GraphCommit { hash: hash.into(), parents: row[1].split_whitespace().map(str::to_owned).collect(),
                    author: row[2].into(), date: row[3].into(), subject: row[4].into(),
                    refs: labels.remove(hash).unwrap_or_default() });
            }
        }
        Ok(commits)
    }).await.map_err(|_| "Git operation failed".to_string())?
}

#[tauri::command]
pub async fn git_detail(root: String, revision: Option<String>, path: Option<String>, staged: bool) -> Result<Detail, String> {
    tauri::async_runtime::spawn_blocking(move || {
        if path.as_ref().is_some_and(|p| p.is_empty() || Path::new(p).components().any(|c| !matches!(c, Component::Normal(_)))) {
            return Err("Invalid repository path".into());
        }
        if revision.as_ref().is_some_and(|r| !valid_hash(r)) { return Err("Invalid commit".into()); }
        let mut args = vec!["--literal-pathspecs", "--no-pager"];
        let files = if let Some(ref hash) = revision {
            let bytes = run(&root, &["--literal-pathspecs", "show", "--format=", "--first-parent", "--name-only", "--no-renames", "-z", hash, "--"])?;
            bytes.split(|&b| b == 0).filter(|s| !s.is_empty()).map(|s| String::from_utf8_lossy(s).into_owned()).collect()
        } else { Vec::new() };
        if revision.is_some() { args.extend(["show", "--format=fuller", "--no-ext-diff", "--no-textconv", "--no-renames"]); }
        else {
            args.extend(["diff", "--no-ext-diff", "--no-textconv", "--no-renames"]);
            if staged { args.push("--cached"); }
        }
        if let Some(ref hash) = revision { args.push(hash); }
        args.push("--");
        if let Some(ref file) = path { args.push(file); }
        let bytes = run(&root, &args)?;
        let text = String::from_utf8_lossy(&bytes[..bytes.len().min(2_000_000)]).into_owned();
        Ok(Detail { text, files })
    }).await.map_err(|_| "Git operation failed".to_string())?
}

#[tauri::command]
pub async fn git_open_github(root: String) -> Result<(), String> {
    let url = tauri::async_runtime::spawn_blocking(move || {
        let remote = run(&root, &["remote", "get-url", "origin"])?;
        github_url(String::from_utf8_lossy(&remote).trim()).ok_or_else(|| "origin no apunta a GitHub".to_string())
    }).await.map_err(|_| "Git operation failed".to_string())??;
    crate::open_external(&url)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn accepts_only_github_repositories() {
        assert_eq!(github_url("git@github.com:owner/repo.git").as_deref(), Some("https://github.com/owner/repo"));
        assert_eq!(github_url("https://github.com/owner/repo").as_deref(), Some("https://github.com/owner/repo"));
        assert!(github_url("https://github.com.evil.test/owner/repo").is_none());
        assert!(github_url("https://github.com/owner/../repo").is_none());
    }
    #[test]
    fn reads_and_stages_a_repository() {
        let unique = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos();
        let dir = std::env::temp_dir().join(format!("devsplit-git-test-{}-{unique}", std::process::id()));
        std::fs::create_dir(&dir).unwrap();
        let root = dir.to_str().unwrap();
        run(root, &["init"]).unwrap();
        std::fs::write(dir.join("example.txt"), "hello").unwrap();
        assert_eq!(status(root).unwrap().changes[0].index, '?');
        run(root, &["--literal-pathspecs", "add", "--", "example.txt"]).unwrap();
        assert_eq!(status(root).unwrap().changes[0].index, 'A');
        run(root, &["--literal-pathspecs", "reset", "-q", "--", "example.txt"]).unwrap();
        assert_eq!(status(root).unwrap().changes[0].index, '?');
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn history_branches_and_diffs() {
        let unique = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos();
        let dir = std::env::temp_dir().join(format!("devsplit-git-history-{unique}"));
        std::fs::create_dir(&dir).unwrap();
        let root = dir.to_str().unwrap().to_string();
        run(&root, &["init"]).unwrap();
        run(&root, &["config", "user.name", "Test"]).unwrap();
        run(&root, &["config", "user.email", "test@example.com"]).unwrap();
        run(&root, &["config", "commit.gpgsign", "false"]).unwrap();
        std::fs::write(dir.join("file.txt"), "first\n").unwrap();
        run(&root, &["add", "--", "file.txt"]).unwrap();
        run(&root, &["commit", "-m", "Initial"]).unwrap();
        let blame = tauri::async_runtime::block_on(git_blame(dir.join("file.txt").to_str().unwrap().into(), 1)).unwrap().unwrap();
        assert_eq!(blame.author, "Test");
        assert_eq!(blame.subject, "Initial");
        assert!(tauri::async_runtime::block_on(git_blame(dir.join("file.txt").to_str().unwrap().into(), 99)).unwrap().is_none());
        let commits = tauri::async_runtime::block_on(git_history(root.clone(), None, 0)).unwrap();
        assert_eq!(commits.len(), 1);
        assert_eq!(commits[0].subject, "Initial");
        let detail = tauri::async_runtime::block_on(git_detail(root.clone(), Some(commits[0].hash.clone()), None, false)).unwrap();
        assert_eq!(detail.files, vec!["file.txt"]);
        assert!(detail.text.contains("+first"));
        tauri::async_runtime::block_on(git_action(root.clone(), "createBranch".into(), Some("feature/test".into()), None)).unwrap();
        assert_eq!(status(&root).unwrap().branch, "feature/test");
        assert!(!valid_branch(&root, "--bad"));
        std::fs::write(dir.join("file.txt"), "second\n").unwrap();
        let diff = tauri::async_runtime::block_on(git_detail(root.clone(), None, Some("file.txt".into()), false)).unwrap();
        assert!(diff.text.contains("+second"));
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn graph_includes_merge_parents_and_branch_labels() {
        let unique = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos();
        let dir = std::env::temp_dir().join(format!("devsplit-git-graph-{unique}"));
        std::fs::create_dir(&dir).unwrap();
        let root = dir.to_str().unwrap();
        run(root, &["init", "-b", "main"]).unwrap();
        run(root, &["config", "user.name", "Test"]).unwrap();
        run(root, &["config", "user.email", "test@example.com"]).unwrap();
        run(root, &["config", "commit.gpgsign", "false"]).unwrap();
        run(root, &["commit", "--allow-empty", "-m", "base"]).unwrap();
        run(root, &["switch", "-c", "feature"]).unwrap();
        run(root, &["commit", "--allow-empty", "-m", "feature"]).unwrap();
        run(root, &["switch", "main"]).unwrap();
        run(root, &["commit", "--allow-empty", "-m", "main change"]).unwrap();
        run(root, &["merge", "--no-ff", "feature", "-m", "merge"]).unwrap();
        let graph = tauri::async_runtime::block_on(git_graph(root.into(), 100)).unwrap();
        assert_eq!(graph[0].parents.len(), 2);
        assert!(graph[0].refs.contains(&"main".to_string()));
        assert!(graph.iter().any(|c| c.refs.contains(&"feature".to_string())));
        std::fs::remove_dir_all(dir).unwrap();
    }
}
