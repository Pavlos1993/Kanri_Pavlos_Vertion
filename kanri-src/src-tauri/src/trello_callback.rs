use std::{
    io::{BufRead, BufReader, Read, Write},
    net::TcpStream,
    time::Duration,
};

pub const ORIGIN: &str = "http://127.0.0.1:8765";

const PAGE: &str = r#"<!doctype html>
<html lang="en"><meta charset="utf-8"><title>Connect to Trello</title>
<h1>Connect to Trello</h1>
<p id="status">Returning to Kanri…</p>
<script nonce="kanri-callback">
const result = new URLSearchParams(location.hash.slice(1));
history.replaceState(null, "", location.pathname);
const token = result.get("token");
const denied = result.has("error");
const status = document.getElementById("status");
if (!token && !denied) {
  status.textContent = "Reopen the approval page from Kanri.";
} else {
  fetch(location.pathname, {method: "POST", body: token ?? ""})
    .then(response => {
      if (!response.ok) throw new Error();
      status.textContent = token ? "Trello approved. Return to Kanri to finish connecting."
        : "Trello approval was cancelled. You can close this tab.";
    })
    .catch(() => { status.textContent = "Kanri did not receive the approval. Try connecting again from Kanri."; });
}
</script></html>"#;

pub enum Approval {
    Token(String),
    Denied,
}

pub fn credential_part_valid(value: &str) -> bool {
    !value.is_empty() && value.len() <= 512 && value.bytes().all(|byte|
        byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'.'))
}

fn reply(stream: &mut TcpStream, status: &str, body: &str) {
    let _ = write!(stream, "HTTP/1.1 {status}\r\nContent-Type: text/html; charset=utf-8\r\n\
        Content-Length: {}\r\nConnection: close\r\nCache-Control: no-store\r\n\
        Referrer-Policy: no-referrer\r\nX-Content-Type-Options: nosniff\r\n\
        Content-Security-Policy: default-src 'none'; script-src 'nonce-kanri-callback'; connect-src 'self'; frame-ancestors 'none'\r\n\r\n{body}",
        body.len());
}

pub fn handle(mut stream: TcpStream, callback_path: &str) -> Option<Approval> {
    stream.set_read_timeout(Some(Duration::from_secs(2))).ok()?;
    stream.set_write_timeout(Some(Duration::from_secs(2))).ok()?;
    let mut reader = BufReader::new(&mut stream).take(8192);
    let mut line = String::new();
    reader.read_line(&mut line).ok()?;
    let mut request = line.split_whitespace();
    let method = request.next()?.to_owned();
    if request.next() != Some(callback_path) {
        reply(&mut stream, "404 Not Found", "");
        return None;
    }
    let mut trusted_origin = false;
    let mut content_length = None;
    loop {
        line.clear();
        if reader.read_line(&mut line).ok()? == 0 { return None; }
        if line == "\r\n" { break; }
        if let Some((name, value)) = line.split_once(':') {
            if name.eq_ignore_ascii_case("origin") { trusted_origin = value.trim() == ORIGIN; }
            if name.eq_ignore_ascii_case("content-length") { content_length = value.trim().parse::<usize>().ok(); }
        }
    }
    if method == "GET" {
        reply(&mut stream, "200 OK", PAGE);
        return None;
    }
    if method != "POST" || !trusted_origin || !content_length.is_some_and(|length| length <= 512) {
        reply(&mut stream, "403 Forbidden", "");
        return None;
    }
    let mut body = vec![0; content_length?];
    reader.read_exact(&mut body).ok()?;
    let token = String::from_utf8(body).ok()?;
    let approval = if token.is_empty() {
        Approval::Denied
    } else if credential_part_valid(&token) {
        Approval::Token(token)
    } else {
        reply(&mut stream, "400 Bad Request", "");
        return None;
    };
    reply(&mut stream, "200 OK", "");
    Some(approval)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{net::TcpListener, thread};

    fn send(request: &str) -> (String, Option<Approval>) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let addr = listener.local_addr().unwrap();
        let server = thread::spawn(move || handle(listener.accept().unwrap().0, "/trello/test-state"));
        let mut client = TcpStream::connect(addr).unwrap();
        client.write_all(request.as_bytes()).unwrap();
        let mut response = String::new();
        client.read_to_string(&mut response).unwrap();
        (response, server.join().unwrap())
    }

    #[test]
    fn serves_fragment_handler_only_at_the_session_path() {
        let (reply, approval) = send("GET /trello/test-state HTTP/1.1\r\n\r\n");
        assert!(reply.starts_with("HTTP/1.1 200"));
        assert!(reply.contains("location.hash"));
        assert!(approval.is_none());
        assert!(send("GET /trello/other HTTP/1.1\r\n\r\n").0.starts_with("HTTP/1.1 404"));
    }

    #[test]
    fn accepts_the_local_token_and_rejects_a_foreign_origin() {
        let request = |origin: &str| format!(
            "POST /trello/test-state HTTP/1.1\r\nOrigin: {origin}\r\nContent-Length: 9\r\n\r\nmocktoken"
        );
        let (_, approval) = send(&request(ORIGIN));
        assert!(matches!(approval, Some(Approval::Token(token)) if token == "mocktoken"));
        let (reply, approval) = send(&request("https://example.test"));
        assert!(reply.starts_with("HTTP/1.1 403"));
        assert!(approval.is_none());
    }
}
