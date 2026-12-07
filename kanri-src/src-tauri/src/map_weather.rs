use serde::Serialize;
use serde_json::Value;
use std::process::{Command, Stdio};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ForecastResponse {
    data: Option<Value>,
    expires: Option<String>,
    last_modified: Option<String>,
}

fn fetch_forecast(lat: f64, lng: f64, modified_since: Option<String>) -> Result<ForecastResponse, String> {
    if !lat.is_finite() || !lng.is_finite() || lat.abs() > 85.0 || lng.abs() > 180.0 {
        return Err("The pin has invalid coordinates.".into());
    }
    let url = format!("https://api.met.no/weatherapi/locationforecast/2.0/compact?lat={lat:.4}&lon={lng:.4}");
    let mut command = Command::new("curl");
    command.args(["-q", "--silent", "--show-error", "--fail", "--include", "--compressed",
        "--suppress-connect-headers", "--location", "--max-redirs", "2", "--max-time", "12",
        "--max-filesize", "1048576", "--proto", "=https", "--proto-redir", "=https",
        "--user-agent", "Kanri-Pavlos (+https://github.com/Pavlos1993/Kanri_Pavlos_Vertion)"]);
    if let Some(value) = modified_since.filter(|value| {
        value.len() <= 64 && value.bytes().all(|byte| byte.is_ascii_alphanumeric() || b" ,:".contains(&byte))
    }) {
        command.arg("--header").arg(format!("If-Modified-Since: {value}"));
    }
    let unavailable = || "Could not load the forecast. Try again when online.".to_owned();
    let output = command.arg(url).stdin(Stdio::null()).output().map_err(|_| unavailable())?;
    if !output.status.success() {
        return Err(unavailable());
    }
    let mut response = std::str::from_utf8(&output.stdout).map_err(|_| unavailable())?;
    loop {
        let (headers, body) = response.split_once("\r\n\r\n").ok_or_else(unavailable)?;
        let mut lines = headers.lines();
        let status = lines.next().and_then(|line| line.split_whitespace().nth(1));
        if body.starts_with("HTTP/") {
            response = body;
            continue;
        }
        let mut expires = None;
        let mut last_modified = None;
        for (name, value) in lines.filter_map(|line| line.split_once(':')) {
            if name.eq_ignore_ascii_case("expires") {
                expires = Some(value.trim().to_owned());
            }
            if name.eq_ignore_ascii_case("last-modified") {
                last_modified = Some(value.trim().to_owned());
            }
        }
        let data = match status {
            Some("200" | "203") => Some(serde_json::from_str(body).map_err(|_| unavailable())?),
            Some("304") => None,
            _ => return Err(unavailable()),
        };
        return Ok(ForecastResponse { data, expires, last_modified });
    }
}

#[tauri::command]
pub async fn map_weather(lat: f64, lng: f64, modified_since: Option<String>) -> Result<ForecastResponse, String> {
    tauri::async_runtime::spawn_blocking(move || fetch_forecast(lat, lng, modified_since))
        .await.map_err(|_| "The forecast request could not finish.".to_owned())?
}
