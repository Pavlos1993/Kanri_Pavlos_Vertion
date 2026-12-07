use base64::{engine::general_purpose::STANDARD, Engine};
use crate::planner_images::BriefImage;
use serde::Deserialize;
use serde_json::{json, Value};
use std::{io::Write, process::{Command, Stdio}};

#[derive(Deserialize, Default, Clone)]
pub struct Provider {
    #[serde(default)]
    pub kind: String,
    #[serde(default)]
    pub model: String,
}

impl Provider {
    pub fn direct(&self) -> bool { !matches!(self.kind.as_str(), "" | "codex") }

    fn validate(&self) -> Result<(), String> {
        if !matches!(self.kind.as_str(), "openai" | "claude") ||
            self.model.is_empty() || self.model.len() > 100 ||
            !self.model.bytes().all(|b| b.is_ascii_alphanumeric() || b"-_.:".contains(&b)) {
            return Err("Choose a provider and enter a valid model ID.".into());
        }
        Ok(())
    }
}

fn keyring(kind: &str, operation: &str, key: Option<&str>) -> Result<String, String> {
    if !matches!(kind, "openai" | "claude") { return Err("Unknown provider.".into()); }
    let script = r#"
import sys, gi
gi.require_version("Secret", "1")
from gi.repository import Secret
schema = Secret.Schema.new("app.kanri.provider", Secret.SchemaFlags.NONE, {"provider": Secret.SchemaAttributeType.STRING})
account = {"provider": sys.argv[1]}
if sys.argv[2] == "save":
    if not Secret.password_store_sync(schema, account, Secret.COLLECTION_DEFAULT, "Kanri " + sys.argv[1], sys.stdin.read(), None):
        raise RuntimeError("Unable to store credential")
elif sys.argv[2] == "remove":
    Secret.password_clear_sync(schema, account, None)
else:
    sys.stdout.write(Secret.password_lookup_sync(schema, account, None) or "")
"#;
    let mut child = Command::new("timeout").args(["15", "/usr/bin/python3", "-c", script, kind, operation])
        .stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null())
        .spawn().map_err(|_| "Could not open the system keyring.")?;
    if let Some(mut stdin) = child.stdin.take() {
        let _ = stdin.write_all(key.unwrap_or("").as_bytes());
    }
    let result = child.wait_with_output().map_err(|_| "Could not open the system keyring.")?;
    if !result.status.success() { return Err("The system keyring is unavailable or locked.".into()); }
    String::from_utf8(result.stdout).map_err(|_| "The keyring returned an unreadable credential.".into())
}

#[tauri::command]
pub async fn provider_key(kind: String, key: Option<String>, remove: bool) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || {
        if remove { keyring(&kind, "remove", None)?; return Ok(false); }
        if let Some(key) = key {
            let key = key.trim();
            if key.is_empty() || key.len() > 512 || !key.bytes().all(|b| b.is_ascii_graphic()) {
                return Err("Enter a valid API key.".into());
            }
            keyring(&kind, "save", Some(key))?;
            return Ok(true);
        }
        Ok(!keyring(&kind, "lookup", None)?.is_empty())
    }).await.map_err(|_| "Could not access the system keyring.".to_owned())?
}

pub fn request(provider: &Provider, prompt: &str, schema: &Value) -> Result<Value, String> {
    request_with_images(provider, prompt, schema, &[])
}

pub fn request_with_images(provider: &Provider, prompt: &str, schema: &Value, images: &[BriefImage]) -> Result<Value, String> {
    provider.validate()?;
    let key = keyring(&provider.kind, "lookup", None)?;
    if key.is_empty() { return Err("Save the provider API key in Settings first.".into()); }
    let openai = provider.kind == "openai";
    let (url, headers, body) = if openai {
        let input = if images.is_empty() { json!(prompt) } else {
            let mut parts = vec![json!({"type":"input_text","text":prompt})];
            parts.extend(images.iter().map(|image| json!({"type":"input_image","detail":"auto",
                "image_url": format!("data:{};base64,{}", image.media_type, STANDARD.encode(&image.bytes))})));
            json!([{"role":"user","content":parts}])
        };
        ("https://api.openai.com/v1/responses", vec![format!("Authorization: Bearer {key}")],
         json!({"model":provider.model,"input":input,"store":false,"text":{"format":{"type":"json_schema","name":"kanri_result","strict":true,"schema":schema}}}))
    } else {
        let content = if images.is_empty() { json!(prompt) } else {
            let mut parts = images.iter().map(|image| json!({"type":"image","source":{
                "type":"base64","media_type":image.media_type,"data":STANDARD.encode(&image.bytes)}})).collect::<Vec<_>>();
            parts.push(json!({"type":"text","text":prompt}));
            json!(parts)
        };
        ("https://api.anthropic.com/v1/messages", vec![format!("x-api-key: {key}"),"anthropic-version: 2023-06-01".to_owned()],
         json!({"model":provider.model,"max_tokens":8192,"messages":[{"role":"user","content":content}],
            "output_config":{"format":{"type":"json_schema","schema":schema}}}))
    };
    let mut config = "header = \"Content-Type: application/json\"\n".to_owned();
    for header in headers { config.push_str(&format!("header = {}\n", json!(header))); }
    config.push_str(&format!("data-binary = {}\n", json!(body.to_string())));
    let mut child = Command::new("curl").args(["-q","--silent","--max-time","100","--proto","=https",
        "--max-filesize","2097152","--write-out","\n%{http_code}","--config","-",url])
        .stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null())
        .spawn().map_err(|_| "Could not start the provider request.")?;
    if let Some(mut input) = child.stdin.take() {
        if input.write_all(config.as_bytes()).is_err() {
            let _ = child.kill(); let _ = child.wait();
            return Err("Could not send the provider request.".into());
        }
    }
    let output = child.wait_with_output().map_err(|_| "Could not finish the provider request.")?;
    if !output.status.success() { return Err("The provider request timed out or the connection failed.".into()); }
    let raw = String::from_utf8_lossy(&output.stdout);
    let (body, status) = raw.rsplit_once('\n').ok_or("The provider returned no status.")?;
    if status != "200" {
        if status == "400" || status == "413" {
            let details = serde_json::from_str::<Value>(body).unwrap_or_default();
            let code = details["error"]["code"].as_str().unwrap_or_default();
            let message = details["error"]["message"].as_str().unwrap_or_default().to_ascii_lowercase();
            if status == "413" || code == "context_length_exceeded" || ["context length", "prompt is too long", "maximum context"]
                .iter().any(|phrase| message.contains(phrase)) {
                return Err("The selected model’s input limit is smaller than this request. Shorten the message or remove an attachment, then retry.".into());
            }
        }
        return Err(match status {
            "401" | "403" => "The provider rejected the API key or its permissions.".into(),
            "429" => "The provider rate limit or usage limit was reached.".into(),
            _ => format!("The provider returned HTTP {status}. Check the model ID and its availability."),
        });
    }
    let response: Value = serde_json::from_str(body).map_err(|_| "The provider returned an unreadable response.")?;
    let text = if openai {
        response["output"].as_array().into_iter().flatten().flat_map(|item| item["content"].as_array().into_iter().flatten())
            .find_map(|part| (part["type"] == "output_text").then(|| part["text"].as_str()).flatten())
    } else {
        response["content"].as_array().into_iter().flatten()
            .find_map(|part| (part["type"] == "text").then(|| part["text"].as_str()).flatten())
    }.ok_or("The provider returned no draft or reply.")?;
    serde_json::from_str(text).map_err(|_| "The provider returned an invalid structured reply.".into())
}

#[tauri::command]
pub async fn test_provider(provider: Provider) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let schema = json!({"type":"object","properties":{"ready":{"type":"boolean"}},"required":["ready"],"additionalProperties":false});
        let reply = request(&provider, "Return ready=true for this connection test.", &schema)?;
        if reply["ready"] == true { Ok(()) } else { Err("The provider did not confirm the test.".into()) }
    }).await.map_err(|_| "The connection test could not finish.".to_owned())?
}
