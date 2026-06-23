// Providers — translate between the vault's variables and the real files each
// ecosystem uses. Every provider can `read` (import) and `write` (sync).

use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Clone)]
pub struct Var {
    pub key: String,
    pub value: String,
    /// Whether the UI should mask this value by default.
    #[serde(default)]
    pub secret: bool,
}

#[derive(Clone, Copy)]
pub enum Kind {
    Dotenv,
    Dotnet,
    Direnv,
}

impl Kind {
    pub fn parse(s: &str) -> Result<Kind, String> {
        match s {
            "dotenv" => Ok(Kind::Dotenv),
            "dotnet" => Ok(Kind::Dotnet),
            "direnv" => Ok(Kind::Direnv),
            other => Err(format!("Unknown target kind: {other}")),
        }
    }

    pub fn as_str(&self) -> &'static str {
        match self {
            Kind::Dotenv => "dotenv",
            Kind::Dotnet => "dotnet",
            Kind::Direnv => "direnv",
        }
    }
}

pub fn read(kind: Kind, path: &str) -> Result<Vec<Var>, String> {
    match kind {
        Kind::Dotenv => dotenv::read(path, false),
        Kind::Direnv => dotenv::read(path, true),
        Kind::Dotnet => dotnet::read(path),
    }
}

pub fn write(kind: Kind, path: &str, vars: &[Var]) -> Result<(), String> {
    match kind {
        Kind::Dotenv => dotenv::write(path, vars, false),
        Kind::Direnv => dotenv::write(path, vars, true),
        Kind::Dotnet => dotnet::write(path, vars),
    }
}

// ===========================================================================
// dotenv / direnv  (KEY=value, optionally `export `-prefixed)
// ===========================================================================

pub mod dotenv {
    use super::Var;
    use std::fs;

    /// Parse a .env / .envrc document. `export_prefix` only affects writing.
    pub fn read(path: &str, _export_prefix: bool) -> Result<Vec<Var>, String> {
        let p = std::path::Path::new(path);
        if !p.exists() {
            return Ok(vec![]);
        }
        let raw = fs::read_to_string(p).map_err(|e| format!("read {path}: {e}"))?;
        Ok(parse(&raw))
    }

    pub fn parse(content: &str) -> Vec<Var> {
        let mut out = Vec::new();
        for line in content.lines() {
            let mut line = line.trim();
            if line.is_empty() || line.starts_with('#') {
                continue;
            }
            if let Some(rest) = line.strip_prefix("export ") {
                line = rest.trim();
            }
            let Some(eq) = line.find('=') else { continue };
            let key = line[..eq].trim().to_string();
            if key.is_empty() {
                continue;
            }
            let value = unquote(line[eq + 1..].trim());
            out.push(Var {
                key,
                value,
                secret: false,
            });
        }
        out
    }

    fn unquote(raw: &str) -> String {
        let bytes = raw.as_bytes();
        if raw.len() >= 2
            && ((bytes[0] == b'"' && bytes[raw.len() - 1] == b'"')
                || (bytes[0] == b'\'' && bytes[raw.len() - 1] == b'\''))
        {
            let inner = &raw[1..raw.len() - 1];
            return inner.replace("\\n", "\n").replace("\\\"", "\"");
        }
        raw.to_string()
    }

    pub fn write(path: &str, vars: &[Var], export_prefix: bool) -> Result<(), String> {
        let p = std::path::Path::new(path);
        if let Some(dir) = p.parent() {
            fs::create_dir_all(dir).map_err(|e| format!("create {}: {e}", dir.display()))?;
        }
        let body = serialize(vars, export_prefix);
        fs::write(p, body).map_err(|e| format!("write {path}: {e}"))
    }

    /// Render as a plain `.env` document (no export prefix).
    pub fn render(vars: &[Var]) -> String {
        serialize(vars, false)
    }

    fn serialize(vars: &[Var], export_prefix: bool) -> String {
        let mut out = String::new();
        for v in vars {
            let key = v.key.trim();
            if key.is_empty() {
                continue;
            }
            if export_prefix {
                out.push_str("export ");
            }
            out.push_str(key);
            out.push('=');
            out.push_str(&quote_if_needed(&v.value));
            out.push('\n');
        }
        out
    }

    fn quote_if_needed(value: &str) -> String {
        let needs = value.is_empty()
            || value.contains(|c: char| c.is_whitespace() || c == '#' || c == '"' || c == '\'');
        if needs {
            format!("\"{}\"", value.replace('\\', "\\\\").replace('"', "\\\"").replace('\n', "\\n"))
        } else {
            value.to_string()
        }
    }
}

// ===========================================================================
// .NET user-secrets  (csproj <UserSecretsId> → ~/.microsoft/usersecrets/<id>)
// ===========================================================================

pub mod dotnet {
    use super::Var;
    use serde_json::{Map, Value};
    use std::fs;
    use std::path::{Path, PathBuf};

    /// Read <UserSecretsId> out of a .csproj's text, if present.
    pub fn user_secrets_id(csproj: &str) -> Option<String> {
        let open = "<UserSecretsId>";
        let close = "</UserSecretsId>";
        let start = csproj.find(open)? + open.len();
        let end = csproj[start..].find(close)? + start;
        let id = csproj[start..end].trim();
        (!id.is_empty()).then(|| id.to_string())
    }

    fn secrets_root() -> Result<PathBuf, String> {
        let home = dirs::home_dir().ok_or("Could not resolve the home directory")?;
        if cfg!(windows) {
            let appdata = dirs::config_dir().unwrap_or(home);
            Ok(appdata.join("Microsoft").join("UserSecrets"))
        } else {
            Ok(home.join(".microsoft").join("usersecrets"))
        }
    }

    fn secrets_file(id: &str) -> Result<PathBuf, String> {
        Ok(secrets_root()?.join(id).join("secrets.json"))
    }

    /// Resolve the store path for a project, initializing user-secrets
    /// (generating a GUID and injecting it into the .csproj) when missing.
    fn resolve_or_init(csproj_path: &str) -> Result<PathBuf, String> {
        let path = Path::new(csproj_path);
        let content = fs::read_to_string(path).map_err(|e| format!("read {csproj_path}: {e}"))?;

        let id = match user_secrets_id(&content) {
            Some(id) => id,
            None => {
                let id = uuid::Uuid::new_v4().to_string();
                let updated = inject_id(&content, &id)?;
                fs::write(path, updated).map_err(|e| format!("write {csproj_path}: {e}"))?;
                id
            }
        };
        Ok(secrets_file(&id)?)
    }

    fn inject_id(csproj: &str, id: &str) -> Result<String, String> {
        let line = format!("    <UserSecretsId>{id}</UserSecretsId>");
        if let Some(idx) = csproj.find("<PropertyGroup>") {
            let at = idx + "<PropertyGroup>".len();
            Ok(format!("{}\n{line}{}", &csproj[..at], &csproj[at..]))
        } else if let Some(idx) = csproj.find("</Project>") {
            let block = format!("  <PropertyGroup>\n{line}\n  </PropertyGroup>\n");
            Ok(format!("{}{block}{}", &csproj[..idx], &csproj[idx..]))
        } else {
            Err("Could not find a place to insert UserSecretsId in the .csproj".into())
        }
    }

    pub fn read(csproj_path: &str) -> Result<Vec<Var>, String> {
        let content =
            fs::read_to_string(csproj_path).map_err(|e| format!("read {csproj_path}: {e}"))?;
        let Some(id) = user_secrets_id(&content) else {
            return Ok(vec![]);
        };
        let file = secrets_file(&id)?;
        if !file.exists() {
            return Ok(vec![]);
        }
        let raw = fs::read_to_string(&file).map_err(|e| format!("read secrets: {e}"))?;
        let trimmed = raw.trim_start_matches('\u{feff}').trim();
        if trimmed.is_empty() {
            return Ok(vec![]);
        }
        let value: Value = serde_json::from_str(trimmed).map_err(|e| format!("parse secrets: {e}"))?;
        let mut out = Vec::new();
        flatten(&value, String::new(), &mut out);
        Ok(out)
    }

    fn flatten(value: &Value, prefix: String, out: &mut Vec<Var>) {
        match value {
            Value::Object(map) => {
                for (k, v) in map {
                    let next = if prefix.is_empty() {
                        k.clone()
                    } else {
                        format!("{prefix}:{k}")
                    };
                    flatten(v, next, out);
                }
            }
            Value::Array(items) => {
                for (i, v) in items.iter().enumerate() {
                    flatten(v, format!("{prefix}:{i}"), out);
                }
            }
            Value::String(s) => out.push(Var {
                key: prefix,
                value: s.clone(),
                secret: true,
            }),
            Value::Null => out.push(Var {
                key: prefix,
                value: String::new(),
                secret: true,
            }),
            other => out.push(Var {
                key: prefix,
                value: other.to_string(),
                secret: true,
            }),
        }
    }

    pub fn write(csproj_path: &str, vars: &[Var]) -> Result<(), String> {
        let file = resolve_or_init(csproj_path)?;
        if let Some(dir) = file.parent() {
            fs::create_dir_all(dir).map_err(|e| format!("create store dir: {e}"))?;
        }
        let mut map = Map::new();
        for v in vars {
            let key = v.key.trim();
            if key.is_empty() {
                continue;
            }
            map.insert(key.to_string(), Value::String(v.value.clone()));
        }
        let body = serde_json::to_string_pretty(&Value::Object(map))
            .map_err(|e| format!("serialize secrets: {e}"))?;
        fs::write(&file, body).map_err(|e| format!("write secrets: {e}"))
    }
}
