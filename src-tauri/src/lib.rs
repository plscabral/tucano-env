// tucano-env — a local environment-variable vault.
//
// The vault (stored at ~/.tucano-env/vault.json) is the source of truth:
// projects → environments (dev/staging/prod) → variables. Each environment
// can declare *targets* — real files it syncs to / imports from:
//
//   * dotenv  — a .env file (Node/Vite/Next/Python/…)
//   * dotnet  — .NET user-secrets, resolved from a .csproj <UserSecretsId>
//   * direnv  — a .envrc file (`export KEY=value`)
//
// The generic key-value vault is just an environment with no targets.

mod mcp;
mod mcp_install;
mod providers;
mod settings;
mod vault;

use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use tauri_plugin_dialog::DialogExt;
use walkdir::WalkDir;

use providers::{Kind, Var};
use vault::Vault;

// ---------------------------------------------------------------------------
// Shared shapes
// ---------------------------------------------------------------------------

/// A sync destination attached to an environment.
#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Target {
    pub id: String,
    /// "dotenv" | "dotnet" | "direnv"
    pub kind: String,
    /// dotenv → .env path · dotnet → .csproj path · direnv → .envrc path
    pub path: String,
    #[serde(default)]
    pub label: Option<String>,
}

impl Target {
    fn parsed_kind(&self) -> Result<Kind, String> {
        Kind::parse(&self.kind)
    }
}

/// A candidate env source discovered while scanning a folder.
#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct DetectedSource {
    kind: String,
    path: String,
    label: String,
    var_count: usize,
}

// ---------------------------------------------------------------------------
// Vault commands
// ---------------------------------------------------------------------------

#[tauri::command]
fn load_vault() -> Result<Vault, String> {
    vault::load()
}

#[tauri::command]
fn save_vault(vault: Vault) -> Result<(), String> {
    vault::save(&vault)
}

// ---------------------------------------------------------------------------
// File pickers
// ---------------------------------------------------------------------------

#[tauri::command]
async fn pick_folder(app: tauri::AppHandle) -> Option<String> {
    app.dialog()
        .file()
        .blocking_pick_folder()
        .and_then(|p| p.into_path().ok())
        .map(|p| p.to_string_lossy().to_string())
}

#[tauri::command]
async fn pick_file(app: tauri::AppHandle) -> Option<String> {
    app.dialog()
        .file()
        .blocking_pick_file()
        .and_then(|p| p.into_path().ok())
        .map(|p| p.to_string_lossy().to_string())
}

// ---------------------------------------------------------------------------
// Discovery — scan a folder for env sources to bind
// ---------------------------------------------------------------------------

#[tauri::command]
fn detect_sources(folder: String) -> Result<Vec<DetectedSource>, String> {
    let root = PathBuf::from(&folder);
    if !root.exists() {
        return Err(format!("Path does not exist: {folder}"));
    }

    let mut found = Vec::new();
    for entry in WalkDir::new(&root)
        .max_depth(5)
        .into_iter()
        .filter_entry(|e| {
            let name = e.file_name().to_string_lossy();
            !matches!(
                name.as_ref(),
                "bin" | "obj" | "node_modules" | ".git" | "dist" | "target"
            )
        })
        .filter_map(|e| e.ok())
    {
        let p = entry.path();
        if !p.is_file() {
            continue;
        }
        let name = p.file_name().and_then(|n| n.to_str()).unwrap_or("");

        let kind = if name == ".env" || name.starts_with(".env.") {
            Some(Kind::Dotenv)
        } else if name == ".envrc" {
            Some(Kind::Direnv)
        } else if name.ends_with(".csproj") {
            // Only count it if it actually opts into user-secrets.
            match std::fs::read_to_string(p) {
                Ok(c) if providers::dotnet::user_secrets_id(&c).is_some() => Some(Kind::Dotnet),
                _ => None,
            }
        } else {
            None
        };

        if let Some(kind) = kind {
            let path_str = p.to_string_lossy().to_string();
            let var_count = providers::read(kind, &path_str).map(|v| v.len()).unwrap_or(0);
            let label = match kind {
                Kind::Dotnet => format!(
                    "{} (user-secrets)",
                    p.file_stem().and_then(|s| s.to_str()).unwrap_or("project")
                ),
                _ => name.to_string(),
            };
            found.push(DetectedSource {
                kind: kind.as_str().to_string(),
                path: path_str,
                label,
                var_count,
            });
        }
    }

    found.sort_by(|a, b| a.path.cmp(&b.path));
    Ok(found)
}

// ---------------------------------------------------------------------------
// Provider sync / import
// ---------------------------------------------------------------------------

/// Read the current variables straight from a target file.
#[tauri::command]
fn pull_target(target: Target) -> Result<Vec<Var>, String> {
    providers::read(target.parsed_kind()?, &target.path)
}

/// Write the given variables out to a target file in its native format.
#[tauri::command]
fn sync_target(target: Target, vars: Vec<Var>) -> Result<(), String> {
    providers::write(target.parsed_kind()?, &target.path, &vars)
}

/// Render variables as a `.env` document (for copy-to-clipboard / preview).
#[tauri::command]
fn export_dotenv(vars: Vec<Var>) -> String {
    providers::dotenv::render(&vars)
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

#[tauri::command]
fn get_settings() -> settings::AppSettings {
    settings::load()
}

#[tauri::command]
fn set_settings(settings: settings::AppSettings) -> Result<(), String> {
    settings::save(&settings)
}

#[tauri::command]
fn app_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

/// Open a URL in the user's default browser.
#[tauri::command]
fn open_external(url: String) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    let result = std::process::Command::new("open").arg(&url).status();
    #[cfg(target_os = "windows")]
    let result = std::process::Command::new("cmd")
        .args(["/C", "start", "", &url])
        .status();
    #[cfg(all(unix, not(target_os = "macos")))]
    let result = std::process::Command::new("xdg-open").arg(&url).status();
    result.map(|_| ()).map_err(|e| format!("open failed: {e}"))
}

/// Reveal a file in the OS file manager.
#[tauri::command]
fn reveal_in_finder(path: String) -> Result<(), String> {
    let p = PathBuf::from(&path);
    #[cfg(target_os = "macos")]
    let result = std::process::Command::new("open").arg("-R").arg(&p).status();
    #[cfg(target_os = "windows")]
    let result = std::process::Command::new("explorer")
        .arg(format!("/select,{}", p.display()))
        .status();
    #[cfg(all(unix, not(target_os = "macos")))]
    let result = std::process::Command::new("xdg-open")
        .arg(p.parent().unwrap_or(&p))
        .status();
    result.map(|_| ()).map_err(|e| format!("reveal failed: {e}"))
}

/// Entry point for the `mcp-stdio` subcommand — serves MCP over stdin/stdout.
pub fn run_mcp_stdio() {
    mcp::run();
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            load_vault,
            save_vault,
            pick_folder,
            pick_file,
            detect_sources,
            pull_target,
            sync_target,
            export_dotenv,
            reveal_in_finder,
            get_settings,
            set_settings,
            app_version,
            open_external,
            mcp_install::mcp_clients,
            mcp_install::mcp_install,
            mcp_install::mcp_uninstall,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
