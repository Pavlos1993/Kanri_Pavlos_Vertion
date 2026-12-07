// SPDX-License-Identifier: Apache-2.0

use std::{fs, path::{Component, Path, PathBuf}, process::{Command, Stdio}};
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::DialogExt;

fn attachment_folder(app: &AppHandle, id: &str) -> Result<PathBuf, String> {
    if id.is_empty() || id.len() > 80 || !id.bytes().all(|ch| ch.is_ascii_alphanumeric() || ch == b'-') {
        return Err("Invalid attachment ID".into());
    }
    app.path().app_data_dir().map(|dir| dir.join("attachments").join(id)).map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn pick_card_attachment(app: AppHandle, id: String) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let Some(file) = app.dialog().file().blocking_pick_file() else { return Ok(None); };
        let source = file.into_path().map_err(|error| error.to_string())?;
        if !source.is_file() {
            return Err("Choose a regular file".into());
        }
        let name = source.file_name().and_then(|name| name.to_str()).ok_or("Invalid file name")?;
        let folder = attachment_folder(&app, &id)?;
        fs::create_dir_all(folder.parent().ok_or("Invalid attachment directory")?).map_err(|error| error.to_string())?;
        fs::create_dir(&folder).map_err(|error| error.to_string())?;
        if let Err(error) = fs::copy(&source, folder.join(name)) {
            let _ = fs::remove_dir_all(&folder);
            return Err(error.to_string());
        }
        Ok(Some(name.to_string()))
    }).await.map_err(|error| error.to_string())?
}

pub(crate) fn open_target(target: &std::ffi::OsStr) -> Result<(), String> {
    #[cfg(target_os = "linux")]
    let command = "xdg-open";
    #[cfg(target_os = "macos")]
    let command = "open";
    #[cfg(target_os = "windows")]
    let command = "explorer.exe";
    Command::new(command).arg(target).spawn().map(|_| ()).map_err(|error| error.to_string())
}

pub(crate) fn local_attachment_path(app: &AppHandle, id: &str, name: &str) -> Result<PathBuf, String> {
    let path = Path::new(name);
    let mut components = path.components();
    if !matches!(components.next(), Some(Component::Normal(_))) || components.next().is_some() {
        return Err("Invalid file name".into());
    }
    let folder = attachment_folder(app, id)?;
    let file = folder.join(path);
    let canonical = file.canonicalize().map_err(|_| "Attachment file is missing on this device")?;
    if canonical.parent() != Some(folder.canonicalize().map_err(|error| error.to_string())?.as_path()) || !canonical.is_file() {
        return Err("Attachment is outside its expected directory".into());
    }
    Ok(canonical)
}

#[tauri::command]
pub fn open_card_attachment(app: AppHandle, id: String, name: String) -> Result<(), String> {
    open_target(local_attachment_path(&app, &id, &name)?.as_os_str())
}

#[tauri::command]
pub async fn open_card_link(url: String) -> Result<(), String> {
    let url = tauri::Url::parse(&url).map_err(|_| "Enter a valid web URL")?;
    if !matches!(url.scheme(), "http" | "https") || !url.username().is_empty() || url.password().is_some() {
        return Err("Only HTTP and HTTPS links without credentials are supported".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        #[cfg(target_os = "linux")]
        match Command::new("gio").args(["open", url.as_str()])
            .stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null()).status() {
            Ok(status) if status.success() => return Ok(()),
            Ok(_) => return Err("The system could not open this link in a browser.".into()),
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
            Err(error) => return Err(error.to_string()),
        }
        open_target(std::ffi::OsStr::new(url.as_str()))
    }).await.map_err(|error| error.to_string())?
}

#[tauri::command]
pub fn card_deadline_notice(title: String, message: String) -> Result<(), String> {
    #[cfg(target_os = "linux")]
    {
        // Quote user strings explicitly so gdbus never interprets a title as an option
        // or converts a GVariant-looking title to a different string.
        let title = title.replace('\\', r"\\").replace('"', r#"\""#);
        let message = message.replace('\\', r"\\").replace('"', r#"\""#);
        let output = Command::new("gdbus")
            .args([
                "call", "--session", "--timeout", "5",
                "--dest", "org.freedesktop.Notifications",
                "--object-path", "/org/freedesktop/Notifications",
                "--method", "org.freedesktop.Notifications.Notify",
                "Kanri", "0", "kanri",
                &format!("\"{title}\""), &format!("\"{message}\""),
                "[]", "{'desktop-entry': <'kanri'>}", "8000",
            ])
            .output()
            .map_err(|error| error.to_string())?;
        if output.status.success() {
            Ok(())
        } else {
            Err(String::from_utf8_lossy(&output.stderr).trim().to_owned())
        }
    }
    #[cfg(not(target_os = "linux"))]
    {
        let _ = (title, message);
        Err("Desktop deadline notices are available on Linux".into())
    }
}

#[tauri::command]
pub fn read_agent_replies(app: AppHandle, board_id: String) -> Result<Vec<serde_json::Value>, String> {
    read_agent_records(&app, &board_id, "agent-replies")
}

#[tauri::command]
pub fn read_agent_card_jobs(app: AppHandle, board_id: String) -> Result<Vec<serde_json::Value>, String> {
    read_agent_records(&app, &board_id, "agent-card-jobs")
}

fn read_agent_records(app: &AppHandle, board_id: &str, category: &str) -> Result<Vec<serde_json::Value>, String> {
    if board_id.is_empty() || board_id.len() > 120 {
        return Err("Invalid board ID".into());
    }
    let folder_name: String = board_id.bytes().map(|byte| format!("{byte:02x}")).collect();
    let folder = app.path().app_data_dir().map_err(|error| error.to_string())?
        .join(category).join(folder_name);
    let entries = match fs::read_dir(folder) {
        Ok(entries) => entries,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(Vec::new()),
        Err(error) => return Err(error.to_string()),
    };
    let mut replies = Vec::new();
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|ext| ext.to_str()) != Some("json")
            || !entry.file_type().is_ok_and(|kind| kind.is_file())
            || !entry.metadata().is_ok_and(|meta| meta.len() <= 50_000)
        {
            continue;
        }
        if let Ok(bytes) = fs::read(&path) {
            if let Ok(reply) = serde_json::from_slice::<serde_json::Value>(&bytes) {
                replies.push(reply);
            }
        }
    }
    Ok(replies)
}
