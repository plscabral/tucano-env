//! Register / unregister the embedded MCP server in MCP clients' config files.
//!
//! Because our server is stdio (the binary in `mcp-stdio` mode), every client
//! uses the simple `command` + `args` form — no Node, no npx, no HTTP token.

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::path::PathBuf;
use toml_edit::{value, Array, DocumentMut, Item, Table};

const ENTRY_NAME: &str = "tucano-env";

#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum McpClient {
    ClaudeDesktop,
    ClaudeCode,
    Codex,
    #[serde(rename = "opencode")]
    OpenCode,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct McpClientStatus {
    pub id: &'static str,
    pub label: &'static str,
    pub path: String,
    pub installed: bool,
}

const ALL: [McpClient; 4] = [
    McpClient::ClaudeDesktop,
    McpClient::ClaudeCode,
    McpClient::Codex,
    McpClient::OpenCode,
];

fn home() -> Result<PathBuf, String> {
    dirs::home_dir().ok_or_else(|| "no home dir".to_string())
}

fn client_path(c: McpClient) -> Result<PathBuf, String> {
    match c {
        McpClient::ClaudeDesktop => {
            #[cfg(target_os = "macos")]
            {
                Ok(home()?.join("Library/Application Support/Claude/claude_desktop_config.json"))
            }
            #[cfg(target_os = "windows")]
            {
                let appdata = std::env::var_os("APPDATA")
                    .map(PathBuf::from)
                    .ok_or_else(|| "no APPDATA".to_string())?;
                Ok(appdata.join("Claude").join("claude_desktop_config.json"))
            }
            #[cfg(all(not(target_os = "macos"), not(target_os = "windows")))]
            {
                Ok(home()?.join(".config/Claude/claude_desktop_config.json"))
            }
        }
        McpClient::ClaudeCode => Ok(home()?.join(".claude.json")),
        McpClient::Codex => Ok(home()?.join(".codex/config.toml")),
        McpClient::OpenCode => Ok(home()?.join(".config/opencode/opencode.json")),
    }
}

fn client_meta(c: McpClient) -> (&'static str, &'static str) {
    match c {
        McpClient::ClaudeDesktop => ("claudeDesktop", "Claude Desktop"),
        McpClient::ClaudeCode => ("claudeCode", "Claude Code (terminal)"),
        McpClient::Codex => ("codex", "Codex CLI"),
        McpClient::OpenCode => ("opencode", "OpenCode"),
    }
}

fn exe_path() -> Result<String, String> {
    std::env::current_exe()
        .map_err(|e| format!("resolve current exe: {e}"))
        .map(|p| p.to_string_lossy().to_string())
}

// ---- JSON / TOML helpers --------------------------------------------------

fn read_json(path: &PathBuf) -> Result<Value, String> {
    if !path.exists() {
        return Ok(json!({}));
    }
    let s = std::fs::read_to_string(path).map_err(|e| format!("read {}: {e}", path.display()))?;
    if s.trim().is_empty() {
        return Ok(json!({}));
    }
    serde_json::from_str(&s).map_err(|e| format!("parse {}: {e}", path.display()))
}

fn write_json(path: &PathBuf, v: &Value) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("mkdir {}: {e}", parent.display()))?;
    }
    let s = serde_json::to_string_pretty(v).map_err(|e| e.to_string())?;
    std::fs::write(path, s + "\n").map_err(|e| format!("write {}: {e}", path.display()))
}

fn read_toml(path: &PathBuf) -> Result<DocumentMut, String> {
    if !path.exists() {
        return Ok(DocumentMut::new());
    }
    let s = std::fs::read_to_string(path).map_err(|e| format!("read {}: {e}", path.display()))?;
    s.parse::<DocumentMut>()
        .map_err(|e| format!("parse {}: {e}", path.display()))
}

fn write_toml(path: &PathBuf, doc: &DocumentMut) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| format!("mkdir {}: {e}", parent.display()))?;
    }
    std::fs::write(path, doc.to_string()).map_err(|e| format!("write {}: {e}", path.display()))
}

// ---- status ---------------------------------------------------------------

fn is_installed(c: McpClient, path: &PathBuf) -> bool {
    if !path.exists() {
        return false;
    }
    match c {
        McpClient::ClaudeDesktop | McpClient::ClaudeCode => read_json(path)
            .ok()
            .and_then(|v| v.get("mcpServers").and_then(|m| m.get(ENTRY_NAME)).cloned())
            .is_some(),
        McpClient::OpenCode => read_json(path)
            .ok()
            .and_then(|v| v.get("mcp").and_then(|m| m.get(ENTRY_NAME)).cloned())
            .is_some(),
        McpClient::Codex => read_toml(path)
            .ok()
            .and_then(|doc| {
                doc.get("mcp_servers")
                    .and_then(|t| t.as_table())
                    .map(|t| t.contains_key(ENTRY_NAME))
            })
            .unwrap_or(false),
    }
}

// ---- install / uninstall --------------------------------------------------

fn install_one(c: McpClient) -> Result<(), String> {
    let path = client_path(c)?;
    let exe = exe_path()?;
    match c {
        McpClient::ClaudeDesktop | McpClient::ClaudeCode => {
            let mut root = read_json(&path)?;
            if !root.is_object() {
                root = json!({});
            }
            let map = root.as_object_mut().unwrap();
            let servers = map
                .entry("mcpServers".to_string())
                .or_insert_with(|| json!({}));
            if !servers.is_object() {
                *servers = json!({});
            }
            servers.as_object_mut().unwrap().insert(
                ENTRY_NAME.to_string(),
                json!({ "command": exe, "args": ["mcp-stdio"] }),
            );
            write_json(&path, &root)
        }
        McpClient::OpenCode => {
            let mut root = read_json(&path)?;
            if !root.is_object() {
                root = json!({});
            }
            let map = root.as_object_mut().unwrap();
            let servers = map.entry("mcp".to_string()).or_insert_with(|| json!({}));
            if !servers.is_object() {
                *servers = json!({});
            }
            servers.as_object_mut().unwrap().insert(
                ENTRY_NAME.to_string(),
                json!({ "type": "local", "command": [exe, "mcp-stdio"], "enabled": true }),
            );
            write_json(&path, &root)
        }
        McpClient::Codex => {
            let mut doc = read_toml(&path)?;
            if doc.get("mcp_servers").and_then(|t| t.as_table()).is_none() {
                doc["mcp_servers"] = Item::Table(Table::new());
            }
            let mut entry = Table::new();
            entry["command"] = value(exe);
            let mut args = Array::new();
            args.push("mcp-stdio");
            entry["args"] = value(args);
            doc["mcp_servers"][ENTRY_NAME] = Item::Table(entry);
            write_toml(&path, &doc)
        }
    }
}

fn uninstall_one(c: McpClient) -> Result<(), String> {
    let path = client_path(c)?;
    if !path.exists() {
        return Ok(());
    }
    match c {
        McpClient::ClaudeDesktop | McpClient::ClaudeCode => {
            let mut root = read_json(&path)?;
            if let Some(servers) = root.get_mut("mcpServers").and_then(|m| m.as_object_mut()) {
                servers.remove(ENTRY_NAME);
            }
            write_json(&path, &root)
        }
        McpClient::OpenCode => {
            let mut root = read_json(&path)?;
            if let Some(servers) = root.get_mut("mcp").and_then(|m| m.as_object_mut()) {
                servers.remove(ENTRY_NAME);
            }
            write_json(&path, &root)
        }
        McpClient::Codex => {
            let mut doc = read_toml(&path)?;
            if let Some(t) = doc.get_mut("mcp_servers").and_then(|t| t.as_table_mut()) {
                t.remove(ENTRY_NAME);
            }
            write_toml(&path, &doc)
        }
    }
}

// ---- Tauri commands -------------------------------------------------------

#[tauri::command]
pub fn mcp_clients() -> Vec<McpClientStatus> {
    ALL.iter()
        .map(|&c| {
            let (id, label) = client_meta(c);
            let path = client_path(c)
                .map(|p| p.to_string_lossy().to_string())
                .unwrap_or_default();
            let installed = client_path(c).map(|p| is_installed(c, &p)).unwrap_or(false);
            McpClientStatus {
                id,
                label,
                path,
                installed,
            }
        })
        .collect()
}

#[tauri::command]
pub fn mcp_install(client: McpClient) -> Result<(), String> {
    install_one(client)
}

#[tauri::command]
pub fn mcp_uninstall(client: McpClient) -> Result<(), String> {
    uninstall_one(client)
}
