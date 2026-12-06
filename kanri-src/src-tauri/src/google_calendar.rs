use serde::{Deserialize, Serialize};
use std::{fs, io::Write, path::{Path, PathBuf}, process::{Command, Stdio}, sync::Mutex};
use tauri::{AppHandle, Manager, Url};

static CALENDARS: Mutex<()> = Mutex::new(());

#[derive(Serialize, Deserialize)]
struct StoredFeed {
    url: String,
    calendar: String,
}

fn path_for(app: &AppHandle, board_id: &str) -> Result<PathBuf, String> {
    if board_id.is_empty() || board_id.len() > 80 ||
        !board_id.bytes().all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_')) {
        return Err("Invalid board ID.".into());
    }
    Ok(app.path().app_data_dir().map_err(|error| error.to_string())?
        .join("private-calendars").join(format!("{board_id}.json")))
}

fn google_feed_url(value: &str) -> Result<Url, String> {
    let invalid = "Paste the iCal address from Google Calendar’s Integrate calendar section.";
    let url = Url::parse(value.trim()).map_err(|_| invalid)?;
    if value.len() > 2048 || url.scheme() != "https" || url.host_str() != Some("calendar.google.com") ||
        !url.username().is_empty() || url.password().is_some() || url.port().is_some() ||
        url.query().is_some() || url.fragment().is_some() || !url.path().starts_with("/calendar/ical/") ||
        !url.path().ends_with("/basic.ics") {
        return Err(invalid.into());
    }
    Ok(url)
}

fn fetch_feed(url: Url) -> Result<String, String> {
    let mut child = Command::new("curl")
        .args(["-q", "--config", "-", "--fail", "--silent", "--max-time", "15",
            "--max-filesize", "5000000", "--proto", "=https"])
        .stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null())
        .spawn().map_err(|_| "Calendar refresh needs curl.")?;
    // The secret iCal address stays out of command-line arguments and diagnostic output.
    let config = format!("url = \"{}\"\n", url);
    let Some(mut input) = child.stdin.take() else { return Err("Could not start calendar refresh.".into()); };
    let written = input.write_all(config.as_bytes());
    drop(input);
    let output = child.wait_with_output().map_err(|_| "Could not read the calendar feed.")?;
    if written.is_err() || !output.status.success() {
        return Err("Could not refresh Google Calendar. Check the connection and iCal address.".into());
    }
    let body = String::from_utf8(output.stdout).map_err(|_| "Google Calendar returned unreadable data.")?;
    let trimmed = body.trim();
    if !trimmed.starts_with("BEGIN:VCALENDAR") || !trimmed.ends_with("END:VCALENDAR") {
        return Err("Google did not return an iCal calendar.".into());
    }
    Ok(body)
}

fn write_feed(path: &Path, feed: &StoredFeed) -> Result<(), String> {
    let folder = path.parent().ok_or("Could not locate the calendar folder.")?;
    fs::create_dir_all(folder).map_err(|_| "Could not create the private calendar folder.")?;
    let stage = path.with_extension("tmp");
    let mut opts = fs::OpenOptions::new();
    opts.write(true).create_new(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        opts.mode(0o600);
    }
    // A previous interrupted write cannot change the active feed.
    let _ = fs::remove_file(&stage);
    let mut file = opts.open(&stage).map_err(|_| "Could not save the private calendar.")?;
    let result = serde_json::to_writer(&mut file, feed).is_ok() && file.sync_all().is_ok();
    drop(file);
    if !result || fs::rename(&stage, path).is_err() {
        let _ = fs::remove_file(&stage);
        return Err("Could not save the private calendar.".into());
    }
    Ok(())
}

#[tauri::command]
pub async fn calendar_feed(app: AppHandle, board_id: String, url: Option<String>, refresh: bool) -> Result<Option<String>, String> {
    let path = path_for(&app, &board_id)?;
    tauri::async_runtime::spawn_blocking(move || {
        let _lock = CALENDARS.lock().map_err(|_| "Calendar storage is unavailable.")?;
        let stored: Option<StoredFeed> = match fs::read(&path) {
            Ok(bytes) => Some(serde_json::from_slice(&bytes).map_err(|_| "The saved calendar feed is unreadable.")?),
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => None,
            Err(_) => return Err("Could not read the saved calendar.".into()),
        };
        let address = url.or_else(|| refresh.then(|| stored.as_ref().map(|feed| feed.url.clone())).flatten());
        let Some(address) = address else { return Ok(stored.map(|feed| feed.calendar)); };
        let address = google_feed_url(&address)?;
        let calendar = fetch_feed(address.clone())?;
        write_feed(&path, &StoredFeed { url: address.to_string(), calendar: calendar.clone() })?;
        Ok(Some(calendar))
    }).await.map_err(|error| error.to_string())?
}

#[tauri::command]
pub async fn disconnect_calendar_feed(app: AppHandle, board_id: String) -> Result<(), String> {
    let path = path_for(&app, &board_id)?;
    tauri::async_runtime::spawn_blocking(move || {
        let _lock = CALENDARS.lock().map_err(|_| "Calendar storage is unavailable.")?;
        match fs::remove_file(path) {
            Ok(()) => Ok(()),
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
            Err(_) => Err("Could not disconnect the calendar.".into()),
        }
    }).await.map_err(|error| error.to_string())?
}
