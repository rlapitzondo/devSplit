use serde::Serialize;
use std::{path::{Component, Path}, process::Command};

#[derive(Serialize)]
pub struct Change { path: String, index: char, worktree: char }

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    root: String, branch: String, origin: bool, github_url: Option<String>, changes: Vec<Change>,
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
    Ok(Status { root: top, branch, origin: remote.is_some(), github_url: github, changes })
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
            _ => return Err("Unknown Git action".into()),
        }
        Ok(())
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
}
