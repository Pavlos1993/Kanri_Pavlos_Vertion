use std::{
    fs,
    io::{Read, Write},
    path::{Path, PathBuf},
    sync::atomic::{AtomicU64, Ordering},
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Manager};

const MAX_IMAGE_BYTES: usize = 3_000_000;
pub const MAX_PLANNER_IMAGE_BYTES: usize = 5_000_000;
static NEXT_IMAGE: AtomicU64 = AtomicU64::new(0);

pub struct BriefImage {
    pub path: PathBuf,
    pub media_type: &'static str,
    pub bytes: Vec<u8>,
}

fn image_format(bytes: &[u8]) -> Option<(&'static str, &'static str)> {
    if bytes.starts_with(&[0xff, 0xd8, 0xff]) { Some(("jpg", "image/jpeg")) }
    else if bytes.starts_with(b"\x89PNG\r\n\x1a\n") { Some(("png", "image/png")) }
    else if bytes.starts_with(b"GIF87a") || bytes.starts_with(b"GIF89a") { Some(("gif", "image/gif")) }
    else if bytes.starts_with(b"RIFF") && bytes.get(8..12) == Some(b"WEBP") { Some(("webp", "image/webp")) }
    else { None }
}

fn cache(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_cache_dir().map_err(|_| "Could not locate the planner image cache.")?.join("planner-images"))
}

fn read_up_to(path: &Path) -> Result<Vec<u8>, String> {
    let mut bytes = Vec::new();
    fs::File::open(path).map_err(|_| "Could not read the image.")?
        .take((MAX_IMAGE_BYTES + 1) as u64).read_to_end(&mut bytes).map_err(|_| "Could not read the image.")?;
    Ok(bytes)
}

fn cache_file(app: &AppHandle, id: &str) -> Result<PathBuf, String> {
    let (prefix, extension) = id.rsplit_once('.').ok_or("Invalid briefing image ID.")?;
    if prefix.is_empty() || prefix.len() > 90 || !prefix.bytes().all(|byte| byte.is_ascii_digit() || byte == b'-') ||
       !matches!(extension, "jpg" | "png" | "gif" | "webp") {
        return Err("Invalid briefing image ID.".into());
    }
    Ok(cache(app)?.join(id))
}

pub fn stage_image(app: &AppHandle, path: &Path) -> Result<(String, usize), String> {
    let folder = cache(app)?;
    fs::create_dir_all(&folder).map_err(|_| "Could not create the planner image cache.")?;
    let timestamp = SystemTime::now().duration_since(UNIX_EPOCH).map_err(|_| "Could not identify the image.")?;
    let slug = format!("{}-{}-{}", timestamp.as_nanos(), std::process::id(), NEXT_IMAGE.fetch_add(1, Ordering::Relaxed));
    let bytes = read_up_to(path)?;
    #[cfg(target_os = "macos")]
    let bytes = if bytes.len() > MAX_IMAGE_BYTES ||
        matches!(image_format(&bytes), None | Some(("gif", _))) {
        let output = folder.join(format!("pending-{slug}.jpg"));
        let status = std::process::Command::new("/usr/bin/sips")
            .args(["--resampleHeightWidthMax", "1600", "--setProperty", "format", "jpeg",
                "--setProperty", "formatOptions", "82"])
            .arg(path).arg("--out").arg(&output)
            .stdout(std::process::Stdio::null()).stderr(std::process::Stdio::null()).status();
        let converted = if status.is_ok_and(|value| value.success()) { read_up_to(&output) }
            else { Err("Could not convert this image. Try JPEG or PNG.".into()) };
        let _ = fs::remove_file(output);
        converted?
    } else { bytes };
    let (extension, _) = image_format(&bytes).ok_or("Choose a supported image format.")?;
    if bytes.len() > MAX_IMAGE_BYTES { return Err("Resize the image to 3 MB or less.".into()); }
    let id = format!("{slug}.{extension}");
    let target = cache_file(app, &id)?;
    let mut options = fs::OpenOptions::new();
    options.create_new(true).write(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(0o600);
    }
    let mut file = options.open(&target).map_err(|_| "Could not save the selected image for the briefing.")?;
    if file.write_all(&bytes).is_err() {
        drop(file);
        let _ = fs::remove_file(target);
        return Err("Could not save the selected image for the briefing.".into());
    }
    Ok((id, bytes.len()))
}

pub fn load_images(app: &AppHandle, conversation: &serde_json::Value) -> Result<Vec<BriefImage>, String> {
    let Some(sources) = conversation["sources"].as_array() else { return Ok(Vec::new()); };
    if sources.len() > 12 { return Err("Attach up to 12 briefing files.".into()); }
    let mut total = 0;
    let mut output = Vec::new();
    for source in sources {
        let Some(id) = source["imageId"].as_str() else { continue; };
        let path = cache_file(app, id)?;
        if !path.symlink_metadata().is_ok_and(|metadata| metadata.is_file() && metadata.len() <= MAX_IMAGE_BYTES as u64) {
            return Err("A briefing image is unavailable. Remove it and attach it again.".into());
        }
        let bytes = read_up_to(&path)?;
        if bytes.len() > MAX_IMAGE_BYTES { return Err("Resize the image to 3 MB or less.".into()); }
        let (_, media_type) = image_format(&bytes).ok_or("A briefing image is unreadable. Attach it again.")?;
        total += bytes.len();
        if total > MAX_PLANNER_IMAGE_BYTES { return Err("The attached images exceed the combined 5 MB budget.".into()); }
        output.push(BriefImage { path, media_type, bytes });
    }
    Ok(output)
}

#[tauri::command]
pub fn remove_planner_images(app: AppHandle, ids: Vec<String>) -> Result<(), String> {
    if ids.len() > 12 { return Err("Invalid number of briefing images.".into()); }
    for id in ids {
        let path = cache_file(&app, &id)?;
        match fs::remove_file(path) {
            Ok(()) => (),
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => (),
            Err(_) => return Err("Could not clear a cached briefing image.".into()),
        }
    }
    Ok(())
}
