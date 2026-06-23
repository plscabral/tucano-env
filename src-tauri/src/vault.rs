// Vault storage — the source of truth, persisted at ~/.tucano-env/vault.json.

use std::fs;
use std::path::PathBuf;

use serde::{Deserialize, Serialize};

use crate::providers::Var;
use crate::Target;

#[derive(Serialize, Deserialize, Clone, Default)]
pub struct Vault {
    #[serde(default)]
    pub projects: Vec<Project>,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub id: String,
    pub name: String,
    /// Optional folder this project is associated with.
    #[serde(default)]
    pub path: Option<String>,
    #[serde(default)]
    pub environments: Vec<Environment>,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Environment {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub vars: Vec<Var>,
    /// Real files this environment syncs to / imports from.
    #[serde(default)]
    pub targets: Vec<Target>,
}

fn vault_path() -> Result<PathBuf, String> {
    let home = dirs::home_dir().ok_or("Could not resolve the home directory")?;
    Ok(home.join(".tucano-env").join("vault.json"))
}

pub fn load() -> Result<Vault, String> {
    let path = vault_path()?;
    if !path.exists() {
        return Ok(Vault::default());
    }
    let raw = fs::read_to_string(&path).map_err(|e| format!("read vault: {e}"))?;
    let trimmed = raw.trim_start_matches('\u{feff}').trim();
    if trimmed.is_empty() {
        return Ok(Vault::default());
    }
    serde_json::from_str(trimmed).map_err(|e| format!("parse vault: {e}"))
}

pub fn save(vault: &Vault) -> Result<(), String> {
    let path = vault_path()?;
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| format!("create vault dir: {e}"))?;
    }
    let body = serde_json::to_string_pretty(vault).map_err(|e| format!("serialize vault: {e}"))?;
    // Write to a temp file then rename, so a crash never truncates the vault.
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, body).map_err(|e| format!("write vault: {e}"))?;
    fs::rename(&tmp, &path).map_err(|e| format!("commit vault: {e}"))?;
    Ok(())
}
