use std::{fs, path::PathBuf, process::{Child, Command, Stdio}, sync::Mutex};
use tauri::{AppHandle, Manager};

struct Recording {
    process: Child,
    pcm: PathBuf,
    engine: PathBuf,
    model: PathBuf,
}

const RECORDING_SECONDS: u32 = 120;

static RECORDING: Mutex<Option<Recording>> = Mutex::new(None);

fn voice_assets(app: &AppHandle) -> Result<(PathBuf, PathBuf), String> {
    let voice = app.path().home_dir().map_err(|error| error.to_string())?
        .join(".local/share/kanri-install/voice");
    let engine = voice.join("whisper-cli");
    let model = voice.join("ggml-base-q5_1.bin");
    if !engine.is_file() || !model.is_file() {
        return Err("The local Whisper engine or speech model is missing.".into());
    }
    Ok((engine, model))
}

#[tauri::command]
pub fn voice_input_status(app: AppHandle) -> Result<u32, String> {
    voice_assets(&app)?;
    let path = std::env::var_os("PATH").unwrap_or_default();
    for program in ["pw-record", "timeout"] {
        if !std::env::split_paths(&path).any(|dir| dir.join(program).is_file()) {
            return Err(format!("The {program} command is missing from PATH."));
        }
    }
    Ok(RECORDING_SECONDS)
}

#[tauri::command]
pub fn start_voice_input(app: AppHandle) -> Result<u32, String> {
    let mut slot = RECORDING.try_lock().map_err(|_| "Another dictation is finishing.")?;
    if slot.is_some() {
        return Err("A recording is already active.".into());
    }
    let (engine, model) = voice_assets(&app)?;
    let folder = app.path().app_cache_dir().map_err(|error| error.to_string())?.join("voice-input");
    fs::create_dir_all(&folder).map_err(|_| "Could not prepare the recording folder.")?;
    #[cfg(unix)] {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(&folder, fs::Permissions::from_mode(0o700))
            .map_err(|_| "Could not make the recording folder private.")?;
    }
    let pcm = folder.join("recording.pcm");
    let _ = fs::remove_file(&pcm);
    let _ = fs::remove_file(pcm.with_extension("wav"));
    let _ = fs::remove_file(pcm.with_extension("txt"));
    let process = Command::new("timeout")
        .args(["--signal=INT", "--kill-after=3s", &format!("{RECORDING_SECONDS}s"), "pw-record", "--rate", "16000", "--channels", "1",
            "--format", "s16", "--raw"])
        .arg(&pcm)
        .stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null())
        .spawn().map_err(|_| "Could not start the PipeWire recorder.")?;
    *slot = Some(Recording { process, pcm, engine, model });
    Ok(RECORDING_SECONDS * 1000)
}

#[tauri::command]
pub async fn finish_voice_input(discard: bool) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut slot = RECORDING.lock().map_err(|_| "Recording is unavailable.")?;
        let Some(mut recording) = slot.take() else { return Ok(String::new()); };
        if recording.process.try_wait().ok().flatten().is_none() {
            let _ = Command::new("kill").args(["-INT", "--", &recording.process.id().to_string()])
                .stdout(Stdio::null()).stderr(Stdio::null()).status();
            let _ = recording.process.wait();
        }
        let result = if discard {
            Ok(String::new())
        } else if fs::metadata(&recording.pcm).map(|file| file.len()).unwrap_or(0) < 4000 {
            Err("No microphone audio was recorded. Check your input device and try again.".into())
        } else {
            transcribe(&recording)
        };
        let _ = fs::remove_file(&recording.pcm);
        let _ = fs::remove_file(recording.pcm.with_extension("wav"));
        let _ = fs::remove_file(recording.pcm.with_extension("txt"));
        result
    }).await.map_err(|_| "Dictation could not finish.".to_owned())?
}

fn write_wave(pcm: &[u8], path: &std::path::Path) -> Result<(), String> {
    let count = pcm.len() & !1;
    let length = u32::try_from(count).map_err(|_| "The recording was too long.")?;
    let mut wav = Vec::with_capacity(44 + count);
    wav.extend_from_slice(b"RIFF");
    wav.extend_from_slice(&(36 + length).to_le_bytes());
    wav.extend_from_slice(b"WAVEfmt ");
    wav.extend_from_slice(&16_u32.to_le_bytes()); // PCM format chunk size
    wav.extend_from_slice(&1_u16.to_le_bytes()); // PCM encoding
    wav.extend_from_slice(&1_u16.to_le_bytes()); // mono
    wav.extend_from_slice(&16_000_u32.to_le_bytes());
    wav.extend_from_slice(&32_000_u32.to_le_bytes());
    wav.extend_from_slice(&2_u16.to_le_bytes()); // bytes per sample
    wav.extend_from_slice(&16_u16.to_le_bytes());
    wav.extend_from_slice(b"data");
    wav.extend_from_slice(&length.to_le_bytes());
    wav.extend_from_slice(&pcm[..count]);
    fs::write(path, wav).map_err(|_| "Could not prepare the recorded audio.".into())
}

fn transcribe(recording: &Recording) -> Result<String, String> {
    let audio = recording.pcm.with_extension("wav");
    let pcm = fs::read(&recording.pcm).map_err(|_| "Could not read the recorded audio.")?;
    write_wave(&pcm, &audio)?;
    let prefix = audio.with_extension("");
    let status = Command::new("timeout")
        .args(["--kill-after=3s", "240s"])
        .arg(&recording.engine)
        .arg("-m").arg(&recording.model)
        .arg("-f").arg(&audio)
        .args(["-l", "auto", "-t", "4", "-nt", "-otxt", "-of"])
        .arg(&prefix)
        .stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null())
        .status().map_err(|_| "Could not start local transcription.")?;
    if status.code() == Some(124) {
        return Err("Dictation timed out. Try a shorter recording.".into());
    }
    if !status.success() {
        return Err("The local speech engine could not transcribe this recording. Try recording again.".into());
    }
    let output = fs::read_to_string(audio.with_extension("txt"))
        .map_err(|_| "Could not read the transcript.")?;
    let text = output.trim();
    if text.is_empty() || matches!(text, "[BLANK_AUDIO]" | "[Silence]" | "(silence)") {
        return Err("No speech was recognized. Try speaking a little closer to the microphone.".into());
    }
    Ok(text.chars().take(7900).collect())
}
