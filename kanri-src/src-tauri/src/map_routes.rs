use serde::Deserialize;
use serde_json::Value;
use std::{
    process::{Command, Stdio},
    sync::Mutex,
    time::{Duration, Instant},
};

static LAST_REQUEST: Mutex<Option<Instant>> = Mutex::new(None);

#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TravelMode {
    Driving,
    Walking,
}

fn request_route(mode: TravelMode, stops: Vec<[f64; 2]>) -> Result<Value, String> {
    if !(2..=12).contains(&stops.len()) || stops.iter().any(|[lng, lat]| {
        !lng.is_finite() || !lat.is_finite() || lng.abs() > 180.0 || lat.abs() > 85.0
    }) {
        return Err("Choose between 2 and 12 valid stops.".into());
    }
    let network = match mode {
        TravelMode::Driving => "car",
        TravelMode::Walking => "foot",
    };
    let coordinates = stops.iter().map(|[lng, lat]| format!("{lng:.6},{lat:.6}"))
        .collect::<Vec<_>>().join(";");
    let url = format!(
        "https://routing.openstreetmap.de/routed-{network}/route/v1/{network}/{coordinates}?overview=full&geometries=geojson&steps=false&generate_hints=false&skip_waypoints=true"
    );
    let mut last_request = LAST_REQUEST.try_lock()
        .map_err(|_| "A route request is already in progress.".to_owned())?;
    if last_request.is_some_and(|last| last.elapsed() < Duration::from_secs(1)) {
        return Err("Wait a moment before calculating another route.".into());
    }
    *last_request = Some(Instant::now());

    let output = Command::new("curl")
        .args(["-q", "--silent", "--show-error", "--max-time", "12", "--max-filesize", "2097152",
            "--proto", "=https", "--user-agent",
            "Kanri-Pavlos/0.8.2 (+https://github.com/Pavlos1993/Kanri_Pavlos_Vertion)", &url])
        .stdin(Stdio::null())
        .output()
        .map_err(|_| "Route calculation needs curl.".to_owned())?;
    if !output.status.success() {
        return Err("Could not reach the routing service. Try again later.".into());
    }
    serde_json::from_slice(&output.stdout)
        .map_err(|_| "The routing service is temporarily unavailable.".into())
}

#[tauri::command]
pub async fn calculate_map_route(mode: TravelMode, stops: Vec<[f64; 2]>) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || request_route(mode, stops))
        .await.map_err(|_| "The route calculation could not finish.".to_owned())?
}
