use serde::Serialize;
use std::{path::Path, process::{Command, Stdio}};
use tauri::AppHandle;
use tauri_plugin_dialog::DialogExt;

fn git(repository: &str, args: &[&str]) -> Result<std::process::Output, String> {
    if !Path::new(repository).is_absolute() || !Path::new(repository).is_dir() {
        return Err("The repository folder is unavailable. Choose it again.".into());
    }
    Command::new("git")
        .current_dir(repository)
        .env_remove("GIT_DIR")
        .env_remove("GIT_WORK_TREE")
        .env_remove("GIT_COMMON_DIR")
        .env("GIT_OPTIONAL_LOCKS", "0")
        .env("GIT_NO_LAZY_FETCH", "1")
        .env("GIT_TERMINAL_PROMPT", "0")
        .env("LC_ALL", "C")
        .args(["--no-pager", "-c", "core.fsmonitor=false", "-c", "color.ui=false"])
        .args(args)
        .stdin(Stdio::null())
        .output()
        .map_err(|_| "Git could not be started. Install Git and try again.".into())
}

fn validate_repository(repository: &str) -> Result<(), String> {
    let output = git(repository, &["rev-parse", "--show-prefix"])?;
    if !output.status.success() {
        return Err("Git cannot open this folder as a repository.".into());
    }
    if !output.stdout.iter().all(|byte| matches!(byte, b'\r' | b'\n')) {
        return Err("Choose the repository’s top-level folder.".into());
    }
    Ok(())
}

#[tauri::command]
pub async fn pick_git_repository(app: AppHandle) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let Some(folder) = app.dialog().file().blocking_pick_folder() else { return Ok(None); };
        let folder = folder.into_path().map_err(|_| "Choose a local repository folder.")?;
        let path = folder.to_str().ok_or("The folder path cannot be read as text.")?;
        validate_repository(path)?;
        Ok(Some(path.to_owned()))
    }).await.map_err(|_| "The repository picker could not finish.".to_string())?
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryRow {
    graph: String,
    commit: Option<Commit>,
}

#[derive(Serialize)]
struct Commit {
    id: String,
    subject: String,
    author: String,
    date: String,
    refs: String,
}

fn history(repository: &str, limit: u16) -> Result<Vec<HistoryRow>, String> {
    validate_repository(repository)?;
    let count = format!("--max-count={}", limit.clamp(1, 2000));
    let output = git(repository, &[
        "log", "--all", "--graph", "--topo-order", "--no-show-signature", "--no-notes",
        "--no-patch", "--decorate=short", &count, "--format=%x00%H%x00%an%x00%as%x00%D%x00%s",
    ])?;
    if !output.status.success() {
        return Err("Git could not read this repository’s history.".into());
    }
    Ok(String::from_utf8_lossy(&output.stdout).lines().map(|line| {
        let mut fields = line.splitn(6, '\0');
        let graph = fields.next().unwrap_or("").to_owned();
        let commit = fields.next().map(|id| Commit {
            id: id.to_owned(),
            author: fields.next().unwrap_or("").chars().take(200).collect(),
            date: fields.next().unwrap_or("").to_owned(),
            refs: fields.next().unwrap_or("").chars().take(1000).collect(),
            subject: fields.next().unwrap_or("").chars().take(500).collect(),
        });
        HistoryRow { graph, commit }
    }).collect())
}

#[tauri::command]
pub async fn read_git_history(repository: String, limit: u16) -> Result<Vec<HistoryRow>, String> {
    tauri::async_runtime::spawn_blocking(move || history(&repository, limit))
        .await.map_err(|_| "Git history could not finish loading.".to_string())?
}

#[derive(Serialize)]
pub struct CommitDetails {
    message: String,
    files: Vec<String>,
}

#[tauri::command]
pub async fn read_git_commit(repository: String, id: String) -> Result<CommitDetails, String> {
    if !matches!(id.len(), 40 | 64) || !id.bytes().all(|byte| byte.is_ascii_hexdigit()) {
        return Err("Invalid commit ID.".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        validate_repository(&repository)?;
        let message = git(&repository, &["show", "-s", "--no-show-signature", "--no-notes", "--format=%B", &id, "--"])?;
        let files = git(&repository, &["diff-tree", "--root", "--first-parent", "-m", "-r", "--no-commit-id",
            "--name-only", "-z", "--no-ext-diff", "--no-textconv", &id, "--"])?;
        if !message.status.success() || !files.status.success() {
            return Err("Git could not read this commit.".into());
        }
        let mut seen = std::collections::HashSet::new();
        Ok(CommitDetails {
            message: String::from_utf8_lossy(&message.stdout).trim_end().chars().take(24_000).collect(),
            files: String::from_utf8_lossy(&files.stdout).split('\0')
                .filter(|file| !file.is_empty() && seen.insert(*file)).take(1000).map(str::to_owned).collect(),
        })
    }).await.map_err(|_| "Commit details could not finish loading.".to_string())?
}
