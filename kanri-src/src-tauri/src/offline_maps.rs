use std::{fs, path::{Path, PathBuf}, process::{Command, Stdio}, sync::Mutex};
use tauri::{ipc::Response, AppHandle, Manager, Url};

const MAX_FILES: usize = 200;
const MAX_BYTES: usize = 50_000_000;
static DOWNLOAD: Mutex<()> = Mutex::new(());

fn resource_path(root: &Path, value: &str) -> Result<PathBuf, String> {
    let url = Url::parse(value).map_err(|_| "Invalid map resource.")?;
    if url.scheme() != "https" || url.host_str() != Some("tiles.openfreemap.org") ||
        !url.username().is_empty() || url.password().is_some() || url.port().is_some() ||
        url.query().is_some() || url.fragment().is_some() {
        return Err("Invalid map resource.".into());
    }
    let mut parts: Vec<_> = url.path().trim_start_matches('/').split('/').collect();
    if parts.is_empty() || parts.iter().any(|part| part.is_empty() || matches!(*part, "." | "..") ||
        !part.bytes().all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'.' | b'@'))) {
        return Err("Invalid map resource path.".into());
    }
    // Published vector tile versions rotate. Coordinates remain compatible with
    // the same OpenFreeMap style, so retain previously saved regions.
    if parts.len() == 5 && parts[0] == "planet" && parts[1].ends_with("_pt") {
        parts.remove(1);
    }
    let filename = parts.pop().ok_or("Invalid map resource path.")?;
    let folder = parts.into_iter().fold(root.to_path_buf(), |path, part| path.join(part));
    Ok(folder.join(format!("{filename}.resource")))
}

#[tauri::command]
pub async fn read_offline_map_resource(app: AppHandle, url: String) -> Result<Response, String> {
    let root = app.path().app_data_dir().map_err(|error| error.to_string())?.join("offline-maps");
    let path = resource_path(&root, &url)?;
    tauri::async_runtime::spawn_blocking(move || {
        fs::read(path).map(Response::new).map_err(|_| "This part of the map has not been downloaded.".into())
    }).await.map_err(|error| error.to_string())?
}

#[tauri::command]
pub async fn download_offline_map_resources(app: AppHandle, urls: Vec<String>) -> Result<usize, String> {
    if urls.is_empty() || urls.len() > MAX_FILES { return Err("Zoom in to download a smaller area.".into()); }
    let root = app.path().app_data_dir().map_err(|error| error.to_string())?.join("offline-maps");
    tauri::async_runtime::spawn_blocking(move || {
        let _lock = DOWNLOAD.try_lock().map_err(|_| "Another map download is in progress.")?;
        let mut bytes_saved = 0;
        for url in &urls {
            let path = resource_path(&root, url)?;
            let remaining = MAX_BYTES.saturating_sub(bytes_saved);
            if remaining == 0 { return Err("The map download reached its size limit.".into()); }
            let output = Command::new("curl")
                .args(["-q", "--fail", "--silent", "--max-time", "12", "--proto", "=https",
                    "--max-filesize", &remaining.to_string(), "--user-agent",
                    "Kanri-Pavlos/0.8.2 (+https://github.com/Pavlos1993/Kanri_Pavlos_Vertion)", url])
                .stdin(Stdio::null()).output().map_err(|_| "Map downloads require curl.")?;
            if !output.status.success() || output.stdout.is_empty() || output.stdout.len() > remaining {
                return Err("The area could not be fully downloaded. Try a smaller area or check your connection.".into());
            }
            bytes_saved += output.stdout.len();
            fs::create_dir_all(path.parent().ok_or("Invalid cache path.")?)
                .map_err(|_| "Could not create an offline map folder.")?;
            let temp = path.with_extension("download");
            fs::write(&temp, output.stdout).and_then(|_| fs::rename(&temp, &path))
                .map_err(|_| "Could not save an offline map resource.")?;
        }
        Ok(bytes_saved)
    }).await.map_err(|error| error.to_string())?
}

#[tauri::command]
pub fn offline_greece_available(app: AppHandle) -> bool {
    app.path().app_data_dir().is_ok_and(|dir| dir.join("offline-maps").join("greece.json").is_file())
}
