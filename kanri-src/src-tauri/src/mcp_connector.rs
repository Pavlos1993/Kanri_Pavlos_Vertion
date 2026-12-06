use tauri::{AppHandle, Manager};

#[tauri::command]
pub fn mcp_connector_info(app: AppHandle) -> Result<(String, bool), String> {
    let path = app.path().home_dir().map_err(|_| "Could not locate the home folder.")?
        .join(".local/share/kanri-install/mcp/server.mjs");
    Ok((path.to_string_lossy().into_owned(), path.is_file()))
}
