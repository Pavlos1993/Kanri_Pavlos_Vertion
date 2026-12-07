use crate::{planner_images, planner_spreadsheets};
use serde::Serialize;
use std::{
    fs,
    io::Read,
    path::Path,
    process::{Command, Stdio},
    thread,
    time::{Duration, Instant},
};
use tauri::AppHandle;
use tauri_plugin_dialog::DialogExt;

pub const MAX_PLANNER_BYTES: usize = 800_000;
const MAX_FILE_BYTES: u64 = 30_000_000;
const MAX_FILES: usize = 12;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct PlannerSource {
    name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    text: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    image_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    image_bytes: Option<usize>,
}

#[derive(Serialize, Default)]
pub struct SourceSelection {
    sources: Vec<PlannerSource>,
    errors: Vec<String>,
}

#[cfg(target_os = "macos")]
const PDFKIT_SCRIPT: &str = r#"
ObjC.import('Foundation');
ObjC.import('PDFKit');
function run(argv) {
    const url = $.NSURL.fileURLWithPath(argv[0]);
    const document = $.PDFDocument.alloc.initWithURL(url);
    if (!document || document.isLocked) throw new Error('PDF is unreadable or locked');
    const output = $.NSFileHandle.fileHandleWithStandardOutput;
    for (let index = 0; index < document.pageCount; index++) {
        const page = document.pageAtIndex(index);
        const value = ObjC.unwrap(page.string);
        if (typeof value !== 'string' || !value.trim()) continue;
        const data = $(value + '\n\n').dataUsingEncoding($.NSUTF8StringEncoding);
        output.writeData(data);
    }
}
"#;

fn extract_pdf(path: &Path) -> Result<String, String> {
    #[cfg(target_os = "macos")]
    let mut command = {
        let mut command = Command::new("/usr/bin/osascript");
        command.args(["-l", "JavaScript", "-e", PDFKIT_SCRIPT]).arg(path);
        command
    };
    #[cfg(not(target_os = "macos"))]
    let mut command = {
        let mut command = Command::new("pdftotext");
        command.args(["-layout", "-enc", "UTF-8"]).arg(path).arg("-");
        command
    };
    let mut child = command.stdout(Stdio::piped()).stderr(Stdio::null()).spawn().map_err(|error| {
        if cfg!(target_os = "macos") || error.kind() != std::io::ErrorKind::NotFound {
            "Could not start PDF extraction."
        } else {
            "Install Poppler (pdftotext) to attach PDFs on this system."
        }
    })?;
    let stdout = child.stdout.take().ok_or("Could not read the PDF extractor output.")?;
    let reader = thread::spawn(move || {
        let mut bytes = Vec::new();
        stdout.take(MAX_PLANNER_BYTES as u64 + 1).read_to_end(&mut bytes).map(|_| bytes)
    });
    let started = Instant::now();
    let status = loop {
        match child.try_wait() {
            Ok(Some(status)) => break Some(status),
            Ok(None) if started.elapsed() < Duration::from_secs(30) => thread::sleep(Duration::from_millis(80)),
            _ => {
                let _ = child.kill();
                let _ = child.wait();
                break None;
            }
        }
    };
    let bytes = reader.join().map_err(|_| "Could not read the extracted PDF text.")?
        .map_err(|_| "Could not read the extracted PDF text.")?;
    if bytes.len() > MAX_PLANNER_BYTES {
        return Err("The extracted text exceeds the planner budget. Split the document or attach an excerpt.".into());
    }
    if !status.is_some_and(|status| status.success()) {
        return Err("Could not extract this PDF. Check whether it is password-protected, damaged, or too large to read in time.".into());
    }
    String::from_utf8(bytes).map_err(|_| "The extracted PDF text was not valid UTF-8.".to_owned())
}

fn read_source(app: &AppHandle, path: &Path, name: String) -> Result<PlannerSource, String> {
    let record = fs::metadata(path).map_err(|_| "Could not open this file.")?;
    if !record.is_file() || record.len() > MAX_FILE_BYTES {
        return Err("Choose a regular file no larger than 30 MB.".into());
    }
    let extension = path.extension().and_then(|value| value.to_str()).unwrap_or_default().to_ascii_lowercase();
    if matches!(extension.as_str(), "jpg" | "jpeg" | "png" | "gif" | "webp" | "heic" | "heif" | "tif" | "tiff" | "bmp" | "avif") {
        let (id, bytes) = planner_images::stage_image(app, path)?;
        return Ok(PlannerSource { name, text: None, image_id: Some(id), image_bytes: Some(bytes) });
    }
    let text = match extension.as_str() {
        "pdf" => extract_pdf(path)?,
        "xlsx" | "xls" | "xlsm" | "xlsb" | "ods" => planner_spreadsheets::workbook_text(path, MAX_PLANNER_BYTES)?,
        "txt" | "md" | "csv" | "tsv" => {
            if record.len() > MAX_PLANNER_BYTES as u64 {
                return Err("This file exceeds the planner budget. Attach a shorter excerpt.".into());
            }
            let mut bytes = Vec::new();
            fs::File::open(path).map_err(|_| "Could not open this text or delimited file.")?
                .take(MAX_PLANNER_BYTES as u64 + 1).read_to_end(&mut bytes)
                .map_err(|_| "Could not read the file.")?;
            if bytes.len() > MAX_PLANNER_BYTES {
                return Err("This file exceeds the planner budget. Attach a shorter excerpt.".into());
            }
            if bytes.starts_with(&[0xff, 0xfe]) || bytes.starts_with(&[0xfe, 0xff]) {
                let little = bytes[0] == 0xff;
                if bytes.len() % 2 != 0 { return Err("This UTF-16 file is unreadable.".into()); }
                let characters = bytes[2..].chunks_exact(2).map(|pair| {
                    let unit = [pair[0], pair[1]];
                    if little { u16::from_le_bytes(unit) } else { u16::from_be_bytes(unit) }
                }).collect::<Vec<_>>();
                String::from_utf16(&characters).map_err(|_| "This UTF-16 file is unreadable.")?
            } else {
                String::from_utf8(bytes).map_err(|_| "Save the file as UTF-8 or UTF-16 and try again.")?
            }
        }
        _ => return Err("Choose a PDF, image, spreadsheet, or text file.".into()),
    };
    let trimmed = text.trim().trim_start_matches('\u{feff}').trim();
    if trimmed.is_empty() {
        return Err(if extension == "pdf" { "No selectable text was found. Run OCR on a scanned PDF before attaching it." } else { "The file has no text to use." }.into());
    }
    Ok(PlannerSource { name, text: Some(trimmed.to_owned()), image_id: None, image_bytes: None })
}

#[tauri::command]
pub async fn pick_planner_sources(app: AppHandle, remaining: usize) -> Result<SourceSelection, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let remaining = remaining.min(MAX_FILES);
        if remaining == 0 { return Ok(SourceSelection::default()); }
        let Some(files) = app.dialog().file().add_filter("Briefing files", &[
            "pdf", "txt", "md", "csv", "tsv", "xlsx", "xls", "xlsm", "xlsb", "ods",
            "jpg", "jpeg", "png", "gif", "webp", "heic", "heif", "tif", "tiff", "bmp", "avif",
        ]).blocking_pick_files() else {
            return Ok(SourceSelection::default());
        };
        let mut selection = SourceSelection::default();
        if files.len() > remaining {
            selection.errors.push(format!("Only {remaining} more file(s) can be attached."));
        }
        for file in files.into_iter().take(remaining) {
            let path = file.into_path().map_err(|_| "Could not read a selected file path.")?;
            let name = path.file_name().unwrap_or_default().to_string_lossy().into_owned();
            match read_source(&app, &path, name.clone()) {
                Ok(source) => selection.sources.push(source),
                Err(error) => selection.errors.push(format!("{name}: {error}")),
            }
        }
        Ok(selection)
    }).await.map_err(|_| "Could not finish reading the selected files.".to_owned())?
}
