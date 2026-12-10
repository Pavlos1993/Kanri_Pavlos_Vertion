use crate::{card_files, trello_callback::{self, Approval, ORIGIN}};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    fs, io::{Read, Write}, net::TcpListener, path::PathBuf, process::{Command, Stdio},
    thread, time::{Duration, Instant},
};
use tauri::{AppHandle, Manager, Url};

const LEGACY_CONNECTION: &str = "legacy";
static CREDENTIAL_WRITES: std::sync::Mutex<()> = std::sync::Mutex::new(());

#[derive(Deserialize, Serialize)]
pub struct Credentials {
    key: String,
    token: String,
    #[serde(default)]
    name: String,
    #[serde(default)]
    member_id: String,
}

#[derive(Serialize)]
pub struct Connection {
    id: String,
    name: String,
}

fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().app_data_dir().map_err(|error| error.to_string())
}

fn profile_id(id: &str) -> bool {
    id.len() == 32 && id.bytes().all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c))
}

fn credential_path(app: &AppHandle, id: &str) -> Result<PathBuf, String> {
    let folder = data_dir(app)?;
    if id == LEGACY_CONNECTION { return Ok(folder.join("trello-credentials.json")); }
    if !profile_id(id) { return Err("Invalid Trello connection ID.".into()); }
    Ok(folder.join("trello-connections").join(format!("{id}.json")))
}

fn load_credentials(app: &AppHandle, id: &str) -> Result<Credentials, String> {
    let raw = fs::read(credential_path(app, id)?).map_err(|_| "This Trello connection is unavailable.")?;
    serde_json::from_slice(&raw).map_err(|_| "Could not read the Trello connection.".into())
}

fn auth_header(credentials: &Credentials) -> Result<String, String> {
    if !trello_callback::credential_part_valid(&credentials.key) || !trello_callback::credential_part_valid(&credentials.token) {
        return Err("Enter a valid Trello API key and token.".into());
    }
    Ok(format!("header = {}\n", json!(format!(
        "Authorization: OAuth oauth_consumer_key=\"{}\", oauth_token=\"{}\"", credentials.key, credentials.token
    ))))
}

fn save_credentials(app: &AppHandle, id: &str, credentials: &Credentials) -> Result<(), String> {
    let path = credential_path(app, id)?;
    let folder = path.parent().ok_or("Could not find Brewlane’s data directory.")?;
    fs::create_dir_all(folder).map_err(|_| "Could not open Brewlane’s data directory.")?;
    let mut options = fs::OpenOptions::new();
    options.write(true).create_new(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(0o600);
    }
    let stage = path.with_extension(format!("{}-{:?}.tmp", std::process::id(), thread::current().id()));
    let mut file = options.open(&stage).map_err(|_| "Could not save Trello credentials.")?;
    let result = serde_json::to_writer(&mut file, credentials).is_ok() && file.sync_all().is_ok();
    drop(file);
    if !result || fs::rename(&stage, &path).is_err() {
        let _ = fs::remove_file(&stage);
        return Err("Could not save Trello credentials.".into());
    }
    Ok(())
}

#[tauri::command]
pub fn trello_connections(app: AppHandle) -> Result<Vec<Connection>, String> {
    let mut connections = Vec::new();
    if let Ok(legacy) = load_credentials(&app, LEGACY_CONNECTION) {
        let name = if legacy.name.is_empty() { "Existing Trello connection".into() } else { legacy.name };
        connections.push(Connection { id: LEGACY_CONNECTION.into(), name });
    }
    let entries = match fs::read_dir(data_dir(&app)?.join("trello-connections")) {
        Ok(entries) => entries,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(connections),
        Err(_) => return Err("Could not list Trello connections.".into()),
    };
    for entry in entries {
        let path = entry.map_err(|_| "Could not list Trello connections.")?.path();
        if path.extension().and_then(|part| part.to_str()) != Some("json") { continue; }
        let Some(id) = path.file_stem().and_then(|part| part.to_str()).filter(|id| profile_id(id)) else { continue; };
        let credentials = load_credentials(&app, id)?;
        connections.push(Connection { id: id.into(), name: credentials.name });
    }
    connections.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()).then(a.id.cmp(&b.id)));
    Ok(connections)
}

fn connection_member(app: &AppHandle, credentials: &Credentials) -> Result<(String, String), String> {
    let member = request(app, auth_header(credentials)?, "GET", "members/me", Some(json!({"fields":"id,fullName,username"})))?;
    let id = member["id"].as_str().filter(|id| trello_id(id)).ok_or("Trello did not confirm the account identity.")?;
    let name = member["fullName"].as_str().filter(|name| !name.trim().is_empty())
        .or_else(|| member["username"].as_str()).unwrap_or("Trello account");
    Ok((id.into(), name.into()))
}

fn connect(app: &AppHandle, mut credentials: Credentials, name: String, connection_id: Option<String>, new_connection_id: Option<String>) -> Result<Connection, String> {
    let (member_id, account_name) = connection_member(app, &credentials)?;
    let _guard = CREDENTIAL_WRITES.lock().map_err(|_| "Could not save the Trello connection.")?;
    let id = if let Some(id) = connection_id {
        let existing = load_credentials(app, &id)?;
        let expected = if id == LEGACY_CONNECTION && existing.member_id.is_empty() {
            connection_member(app, &existing).map_err(|_| "Could not verify the original Trello account. Add this account as a separate connection.")?.0
        } else { existing.member_id };
        if expected != member_id { return Err("Authorize the same Trello account to reconnect this profile.".into()); }
        id
    } else {
        let id = new_connection_id.ok_or("Missing new Trello connection ID.")?;
        if credential_path(app, &id)?.try_exists().map_err(|_| "Could not check the new Trello connection.")? {
            return Err("This Trello connection ID is already in use.".into());
        }
        id
    };
    credentials.member_id = member_id;
    credentials.name = name.trim().chars().take(80).collect();
    if credentials.name.is_empty() { credentials.name = account_name; }
    save_credentials(app, &id, &credentials)?;
    Ok(Connection { id, name: credentials.name })
}

#[tauri::command]
pub async fn trello_save_connection(app: AppHandle, key: String, token: String, name: String, connection_id: Option<String>, new_connection_id: Option<String>) -> Result<Connection, String> {
    tauri::async_runtime::spawn_blocking(move || {
        connect(&app, Credentials { key, token, name: String::new(), member_id: String::new() }, name, connection_id, new_connection_id)
    }).await.map_err(|_| "Could not save the Trello connection.".to_owned())?
}

fn curl_command() -> Command {
    if cfg!(target_os = "windows") {
        let executable = std::env::var_os("SystemRoot").map(PathBuf::from)
            .unwrap_or_else(|| PathBuf::from(r"C:\Windows")).join("System32").join("curl.exe");
        Command::new(executable)
    } else {
        Command::new("/usr/bin/curl")
    }
}

fn trello_id(value: &str) -> bool {
    value.len() == 24 && value.bytes().all(|byte| byte.is_ascii_hexdigit())
}

fn request(app: &AppHandle, mut config: String, method: &str, endpoint: &str, data: Option<Value>) -> Result<Value, String> {
    let valid_path = endpoint.len() <= 400 && endpoint.split('/').all(|segment|
        !segment.is_empty() && segment.bytes().all(|byte| byte.is_ascii_alphanumeric() || byte == b'_'));
    let account_read = method == "GET" && matches!(endpoint, "members/me" | "members/me/boards" | "members/me/organizations");
    let parts: Vec<_> = endpoint.split('/').collect();
    let allowed_delete = match parts.as_slice() {
        ["cards", card] => trello_id(card),
        ["cards", card, "attachments", attachment] => trello_id(card) && trello_id(attachment),
        ["cards", card, "idMembers", member] => trello_id(card) && trello_id(member),
        ["cards", card, "actions", comment, "comments"] => trello_id(card) && trello_id(comment),
        _ => false,
    };
    if !valid_path || (!matches!(method, "GET" | "POST" | "PUT") && !(method == "DELETE" && allowed_delete)) ||
        (!account_read && !matches!(endpoint.split('/').next(), Some("boards" | "lists" | "cards" | "labels" | "checklists" | "customFields"))) {
        return Err("Invalid Trello request.".into());
    }
    let mut url = Url::parse(&format!("https://api.trello.com/1/{endpoint}")).map_err(|_| "Invalid Trello endpoint.")?;
    let mut form = Vec::new();
    if let Some(data) = data {
        if method == "GET" || (method == "POST" && (endpoint == "boards" || matches!(parts.as_slice(), ["cards", _, "idMembers"]))) ||
            (method == "PUT" && (matches!(parts.as_slice(), ["cards", _, "actions", _, "comments"]) ||
                (matches!(parts.as_slice(), ["boards", _]) &&
                    (data.get("prefs/background").is_some() || data.get("name").is_some())))) {
            let params = data.as_object().ok_or("Invalid Trello query.")?;
            for (key, value) in params {
                match value {
                    Value::String(value) => { url.query_pairs_mut().append_pair(key, value); }
                    Value::Bool(value) if method == "POST" => {
                        url.query_pairs_mut().append_pair(key, if *value { "true" } else { "false" });
                    }
                    _ => return Err("Invalid Trello query value.".into()),
                }
            }
        } else if method == "POST" && endpoint.ends_with("/attachments") {
            let name = data["name"].as_str().filter(|name| !name.is_empty()).ok_or("Missing Trello attachment name.")?;
            form.extend(["--form-string".to_owned(), format!("name={name}")]);
            if let Some(id) = data["localFileId"].as_str() {
                let file = card_files::local_attachment_path(app, id, name)?;
                let file = file.to_str().ok_or("Invalid Kanri attachment path.")?;
                form.extend(["--form".to_owned(), format!("file=@{};filename={}", json!(file), json!(name))]);
            } else {
                let attachment = Url::parse(data["url"].as_str().ok_or("Missing Trello attachment URL.")?)
                    .map_err(|_| "Invalid Trello attachment URL.")?;
                if !matches!(attachment.scheme(), "http" | "https") || !attachment.username().is_empty() || attachment.password().is_some() {
                    return Err("Only HTTP and HTTPS attachment links without credentials can sync.".into());
                }
                form.extend(["--form-string".to_owned(), format!("url={attachment}")]);
            }
        } else {
            config.push_str("header = \"Content-Type: application/json\"\n");
            config.push_str(&format!("data-binary = {}\n", json!(data.to_string())));
        }
    }
    let mut child = curl_command()
        .args(["-q", "--silent", "--connect-timeout", "6", "--max-time", if form.is_empty() { "20" } else { "180" },
            "--max-filesize", "16000000", "--proto", "=https", "--write-out", "\n%{http_code}",
            "--config", "-", "--request", method])
        .args(form).arg(url.as_str())
        .stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null())
        .spawn().map_err(|_| "Could not start the Trello request.")?;
    if let Some(mut input) = child.stdin.take() {
        let _ = input.write_all(config.as_bytes());
    }
    let output = child.wait_with_output().map_err(|_| "Could not finish the Trello request.")?;
    if !output.status.success() {
        return Err("Trello is unreachable. Sync can resume when you reconnect.".into());
    }
    let raw = String::from_utf8_lossy(&output.stdout);
    let (body, status) = raw.rsplit_once('\n').ok_or("Trello returned no response.")?;
    if !status.starts_with('2') {
        return Err(match status {
            "401" | "403" => "Trello rejected the credentials or board permissions.".into(),
            "404" => "Trello could not find the requested board or item.".into(),
            "429" => "Trello rate limit reached. Try again shortly.".into(),
            _ => format!("Trello returned HTTP {status} for {method} {endpoint}."),
        });
    }
    if method == "DELETE" { return Ok(Value::Null); }
    serde_json::from_str(body).map_err(|_| "Trello returned unreadable data.".into())
}

#[tauri::command]
pub async fn trello_request(app: AppHandle, method: String, endpoint: String, data: Option<Value>, connection_id: Option<String>) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let id = connection_id.as_deref().unwrap_or(LEGACY_CONNECTION);
        let credentials = load_credentials(&app, id)?;
        let result = request(&app, auth_header(&credentials)?, &method, &endpoint, data)?;
        // Record the identity of the original connection while its token is still valid.
        if id == LEGACY_CONNECTION && credentials.member_id.is_empty() && method == "GET" {
            let member = if endpoint == "members/me" {
                result["id"].as_str().filter(|id| trello_id(id)).map(str::to_owned)
            } else if endpoint == "members/me/boards" {
                connection_member(&app, &credentials).ok().map(|(id, _)| id)
            } else {
                None
            };
            if let Some(member_id) = member {
                if let Ok(_guard) = CREDENTIAL_WRITES.lock() {
                    if let Ok(mut current) = load_credentials(&app, id) {
                        if current.key == credentials.key && current.token == credentials.token && current.member_id.is_empty() {
                            current.member_id = member_id;
                            let _ = save_credentials(&app, id, &current);
                        }
                    }
                }
            }
        }
        Ok(result)
    })
        .await.map_err(|_| "The Trello request could not finish.".to_owned())?
}

fn download_trello_file(config: String, url: &Url, stage: &std::path::Path, limit: &str, timeout: &str) -> Result<(), String> {
    let download = |url: &Url, mut config: String, redirects: bool| -> Result<(u16, String), String> {
        config.push_str(&format!("url = {}\n", json!(url.as_str())));
        let mut command = curl_command();
        command.args(["-q", "--silent", "--fail", "--connect-timeout", "6", "--max-time", timeout,
            "--max-filesize", limit, "--proto", "=https", "--proto-redir", "=https",
            "--config", "-", "--write-out", "%{http_code}\n%{redirect_url}", "--output"]).arg(stage);
        if redirects { command.args(["--location", "--max-redirs", "4"]); }
        let mut child = command.stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null())
            .spawn().map_err(|_| "Could not start the Trello download.")?;
        if let Some(mut input) = child.stdin.take() { let _ = input.write_all(config.as_bytes()); }
        let output = child.wait_with_output().map_err(|_| "Could not finish the Trello download.")?;
        if !output.status.success() {
            return Err("Could not download the Trello file. Check your connection, access, and file size.".into());
        }
        let response = String::from_utf8_lossy(&output.stdout);
        let (status, redirect) = response.split_once('\n').ok_or("Trello returned no download status.")?;
        Ok((status.parse().map_err(|_| "Invalid Trello download status.")?, redirect.to_owned()))
    };
    let downloaded = (|| {
        let (status, redirect) = download(url, config, false)?;
        if status == 200 { return Ok(()); }
        if !(300..400).contains(&status) { return Err("Trello returned an unexpected download response.".to_owned()); }
        let redirect = Url::parse(&redirect).map_err(|_| "Invalid Trello attachment redirect.")?;
        if redirect.scheme() != "https" || !redirect.username().is_empty() || redirect.password().is_some() {
            return Err("Invalid Trello attachment redirect.".into());
        }
        // Trello supplies a signed storage URL. Only the first request receives the account credentials.
        if download(&redirect, String::new(), true)?.0 != 200 {
            return Err("Trello’s storage service did not return this file.".into());
        }
        Ok(())
    })();
    if downloaded.is_err() { let _ = fs::remove_file(stage); }
    downloaded
}

fn raster_preview(bytes: Vec<u8>) -> Result<tauri::ipc::Response, String> {
    let raster = bytes.starts_with(&[0xff, 0xd8, 0xff]) || bytes.starts_with(b"\x89PNG\r\n\x1a\n") ||
        bytes.starts_with(b"GIF87a") || bytes.starts_with(b"GIF89a") ||
        (bytes.starts_with(b"RIFF") && bytes.get(8..12) == Some(b"WEBP"));
    if !raster || bytes.len() > 2_000_000 {
        return Err("The attachment does not have a supported small image preview.".into());
    }
    Ok(tauri::ipc::Response::new(bytes))
}

#[tauri::command]
pub async fn trello_attachment_preview(
    app: AppHandle, card_id: String, attachment_id: String, preview_id: String, preview_url: String, connection_id: Option<String>,
) -> Result<tauri::ipc::Response, String> {
    tauri::async_runtime::spawn_blocking(move || {
        if [&card_id, &attachment_id, &preview_id].iter().any(|id| !trello_id(id)) {
            return Err("Invalid Trello preview ID.".into());
        }
        let url = Url::parse(&preview_url).map_err(|_| "Invalid Trello preview URL.")?;
        let prefix = format!("/1/cards/{card_id}/attachments/{attachment_id}/previews/{preview_id}/download");
        if url.scheme() != "https" || url.host_str() != Some("trello.com") ||
            !url.username().is_empty() || url.password().is_some() || url.port().is_some() ||
            url.query().is_some() || url.fragment().is_some() ||
            !url.path().strip_prefix(&prefix).is_some_and(|suffix| suffix.is_empty() || suffix.starts_with('/')) {
            return Err("The Trello preview URL does not match the attachment.".into());
        }
        let id = connection_id.as_deref().unwrap_or(LEGACY_CONNECTION);
        let auth = auth_header(&load_credentials(&app, id)?)?;
        let folder = app.path().app_cache_dir().map_err(|error| error.to_string())?.join("trello-previews").join(id);
        fs::create_dir_all(&folder).map_err(|_| "Could not open the Trello preview cache.")?;
        let target = folder.join(&preview_id);
        if fs::metadata(&target).is_ok_and(|record| record.len() <= 2_000_000) {
            if let Ok(bytes) = fs::read(&target) { return raster_preview(bytes); }
        }
        let stage = folder.join(format!("pending-{preview_id}-{:?}-{}", thread::current().id(), std::process::id()));
        download_trello_file(auth, &url, &stage, "2000000", "16")?;
        let result = fs::read(&stage).map_err(|_| "Could not read the image preview.".to_owned()).and_then(raster_preview);
        if result.is_ok() {
            if fs::rename(&stage, &target).is_err() { let _ = fs::remove_file(&stage); }
        } else {
            let _ = fs::remove_file(&stage);
        }
        result
    }).await.map_err(|_| "Could not load the Trello preview.".to_owned())?
}

#[tauri::command]
pub async fn local_attachment_preview(app: AppHandle, id: String, name: String) -> Result<tauri::ipc::Response, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let file = card_files::local_attachment_path(&app, &id, &name)?;
        #[cfg(target_os = "macos")]
        {
            if fs::metadata(&file).map_err(|_| "Could not inspect the attachment.")?.len() > 100_000_000 {
                return Err("The image is too large to preview.".into());
            }
            let folder = app.path().app_cache_dir().map_err(|error| error.to_string())?.join("local-previews");
            fs::create_dir_all(&folder).map_err(|_| "Could not open the preview cache.")?;
            let preview = folder.join(format!("{id}.jpg"));
            if fs::metadata(&preview).is_ok_and(|record| record.len() <= 2_000_000) {
                if let Ok(bytes) = fs::read(&preview) { return raster_preview(bytes); }
            }
            let stage = folder.join(format!("pending-{id}-{:?}-{}.jpg", thread::current().id(), std::process::id()));
            let status = Command::new("/usr/bin/sips").args(["--resampleHeightWidthMax", "480",
                "--setProperty", "format", "jpeg", "--setProperty", "formatOptions", "72"])
                .arg(&file).arg("--out").arg(&stage).stdout(Stdio::null()).stderr(Stdio::null()).status();
            let result = if status.is_ok_and(|value| value.success()) {
                fs::read(&stage).map_err(|_| "Could not read the image preview.".to_owned()).and_then(raster_preview)
            } else {
                Err("Could not preview this local image.".into())
            };
            if result.is_err() || fs::rename(&stage, &preview).is_err() { let _ = fs::remove_file(&stage); }
            result
        }
        #[cfg(not(target_os = "macos"))]
        {
            if fs::metadata(&file).map_err(|_| "Could not inspect the attachment.")?.len() > 2_000_000 {
                return Err("The image is too large to preview on this device.".into());
            }
            raster_preview(fs::read(file).map_err(|_| "Could not read the image preview.")?)
        }
    }).await.map_err(|_| "Could not load the local preview.".to_owned())?
}

#[tauri::command]
pub async fn trello_open_attachment(app: AppHandle, card_id: String, attachment_id: String, download_url: String, connection_id: Option<String>) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        if !trello_id(&card_id) || !trello_id(&attachment_id) { return Err("Invalid Trello attachment ID.".into()); }
        let url = Url::parse(&download_url).map_err(|_| "Invalid Trello download URL.")?;
        let prefix = format!("/1/cards/{card_id}/attachments/{attachment_id}/download/");
        if url.scheme() != "https" || url.host_str() != Some("trello.com") ||
           !url.username().is_empty() || url.password().is_some() || url.port().is_some() ||
           url.query().is_some() || url.fragment().is_some() || !url.path().starts_with(&prefix) {
            return Err("The Trello download URL does not match this attachment.".into());
        }
        let suffix = url.path().strip_prefix(&prefix).ok_or("Invalid Trello download path.")?;
        if suffix.is_empty() || suffix.contains('/') {
            return Err("Invalid Trello attachment file name.".into());
        }
        let id = connection_id.as_deref().unwrap_or(LEGACY_CONNECTION);
        let auth = auth_header(&load_credentials(&app, id)?)?;
        let folder = app.path().app_cache_dir().map_err(|error| error.to_string())?.join("trello-files").join(id).join(&attachment_id);
        fs::create_dir_all(&folder).map_err(|_| "Could not open the Trello download cache.")?;
        let file_name: String = suffix.chars().filter(|ch| ch.is_ascii_alphanumeric() || matches!(ch, '-' | '_' | '.')).take(180).collect();
        let file_name = if file_name.is_empty() || file_name == "." || file_name == ".." { "attachment" } else { &file_name };
        // A separate temporary file keeps concurrent downloads and failed requests from exposing partial files.
        let stage = folder.join(format!("pending-{:?}-{}", thread::current().id(), std::process::id()));
        let target = folder.join(file_name);
        download_trello_file(auth, &url, &stage, "250000000", "180")?;
        fs::rename(&stage, &target).map_err(|_| "Could not save the Trello file.")?;
        card_files::open_target(target.as_os_str())
    }).await.map_err(|_| "Could not open the Trello attachment.".to_owned())?
}

#[cfg(any(target_os = "macos", target_os = "linux"))]
fn approve_in_browser(key: &str) -> Result<String, String> {
    if !trello_callback::credential_part_valid(key) {
        return Err("Enter a valid Trello API key.".into());
    }
    let listener = TcpListener::bind("127.0.0.1:8765")
        .map_err(|_| "Kanri could not open the local approval port (8765). Try again after closing the other connection.")?;
    listener.set_nonblocking(true).map_err(|_| "Could not start the local approval listener.")?;
    let mut random = [0u8; 24];
    fs::File::open("/dev/urandom").and_then(|mut source| source.read_exact(&mut random))
        .map_err(|_| "Could not create a secure Trello approval session.")?;
    let state: String = random.iter().map(|byte| format!("{byte:02x}")).collect();
    let callback_path = format!("/trello/{state}");
    let callback = format!("{ORIGIN}{callback_path}");
    let mut authorization = Url::parse("https://trello.com/1/authorize").map_err(|_| "Invalid Trello authorization URL.")?;
    authorization.query_pairs_mut().extend_pairs([
        ("name", "Brewlane"), ("key", key), ("scope", "read,write"), ("expiration", "30days"),
        ("response_type", "token"), ("callback_method", "fragment"), ("return_url", &callback),
    ]);
    #[cfg(target_os = "macos")]
    let opener = "/usr/bin/open";
    #[cfg(target_os = "linux")]
    let opener = "xdg-open";
    let launched = Command::new(opener).arg(authorization.as_str()).status()
        .map_err(|_| "Could not open Trello in your browser.")?;
    if !launched.success() { return Err("Could not open Trello in your browser.".into()); }

    let deadline = Instant::now() + Duration::from_secs(180);
    while Instant::now() < deadline {
        match listener.accept() {
            Ok((stream, _)) => match trello_callback::handle(stream, &callback_path) {
                Some(Approval::Token(token)) => return Ok(token),
                Some(Approval::Denied) => return Err("Trello approval was cancelled.".into()),
                None => (),
            },
            Err(error) if error.kind() == std::io::ErrorKind::WouldBlock => thread::sleep(Duration::from_millis(100)),
            Err(_) => return Err("The local Trello approval connection failed.".into()),
        }
    }
    Err(format!("Trello approval timed out. Check that {ORIGIN} is an allowed origin for the API key."))
}

#[tauri::command]
pub async fn trello_browser_connect(app: AppHandle, key: String, name: String, connection_id: Option<String>, new_connection_id: Option<String>) -> Result<Connection, String> {
    #[cfg(any(target_os = "macos", target_os = "linux"))]
    {
        tauri::async_runtime::spawn_blocking(move || {
            let token = approve_in_browser(&key)?;
            connect(&app, Credentials { key, token, name: String::new(), member_id: String::new() }, name, connection_id, new_connection_id)
        }).await.map_err(|_| "Could not finish Trello browser approval.".to_owned())?
    }
    #[cfg(not(any(target_os = "macos", target_os = "linux")))]
    {
        let _ = (app, key, name, connection_id, new_connection_id);
        Err("Browser approval is available on macOS and Linux. Enter a token manually on this system.".into())
    }
}
