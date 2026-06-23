// App settings — persisted at ~/.tucano-env/settings.json (separate from the
// vault). Holds UI preferences like language and startup behaviour.

use std::fs;
use std::path::PathBuf;

use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    /// UI language code, e.g. "en" | "pt".
    #[serde(default = "default_language")]
    pub language: String,
    /// Re-select the last opened environment on launch.
    #[serde(default = "default_true")]
    pub reopen_last: bool,
}

fn default_language() -> String {
    "en".to_string()
}
fn default_true() -> bool {
    true
}

impl Default for AppSettings {
    fn default() -> Self {
        AppSettings {
            language: default_language(),
            reopen_last: true,
        }
    }
}

fn settings_path() -> Result<PathBuf, String> {
    let home = dirs::home_dir().ok_or("Could not resolve the home directory")?;
    Ok(home.join(".tucano-env").join("settings.json"))
}

pub fn load() -> AppSettings {
    let Ok(path) = settings_path() else {
        return AppSettings::default();
    };
    let Ok(raw) = fs::read_to_string(&path) else {
        return AppSettings::default();
    };
    let trimmed = raw.trim_start_matches('\u{feff}').trim();
    serde_json::from_str(trimmed).unwrap_or_default()
}

pub fn save(settings: &AppSettings) -> Result<(), String> {
    let path = settings_path()?;
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| format!("create settings dir: {e}"))?;
    }
    let body =
        serde_json::to_string_pretty(settings).map_err(|e| format!("serialize settings: {e}"))?;
    fs::write(&path, body).map_err(|e| format!("write settings: {e}"))
}
