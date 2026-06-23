//! Embedded MCP server — lets an LLM operate the whole vault by conversation.
//!
//! Same strategy as tucano-proxy: the app's own binary IS the MCP server, run
//! as `tucano-env mcp-stdio` and registered in the client's config by the
//! installer (see mcp_install.rs). tucano-proxy bridges stdio→HTTP because its
//! state lives in memory; our state is a file (~/.tucano-env/vault.json), so we
//! serve MCP directly off the vault + providers — no HTTP, no token, and it
//! works whether or not the GUI is open.

use serde_json::{json, Value};
use std::io::{BufRead, Write};

use crate::providers::{self, Kind, Var};
use crate::vault::{self, Environment, Project, Vault};
use crate::Target;

const PROTOCOL_VERSION: &str = "2025-06-18";
const SERVER_VERSION: &str = env!("CARGO_PKG_VERSION");

/// Entry point for the `mcp-stdio` subcommand. Reads newline-delimited JSON-RPC
/// on stdin and writes responses on stdout until stdin closes.
pub fn run() {
    let stdin = std::io::stdin();
    let mut stdout = std::io::stdout();
    for line in stdin.lock().lines() {
        let Ok(line) = line else { break };
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        let msg: Value = match serde_json::from_str(line) {
            Ok(v) => v,
            Err(_) => continue,
        };
        if let Some(resp) = handle_rpc(msg) {
            let _ = writeln!(stdout, "{resp}");
            let _ = stdout.flush();
        }
    }
}

fn rpc_ok(id: Value, result: Value) -> Value {
    json!({ "jsonrpc": "2.0", "id": id, "result": result })
}

fn rpc_err(id: Value, code: i64, message: &str) -> Value {
    json!({ "jsonrpc": "2.0", "id": id, "error": { "code": code, "message": message } })
}

fn handle_rpc(msg: Value) -> Option<Value> {
    let method = msg.get("method").and_then(|m| m.as_str()).unwrap_or("");
    let params = msg.get("params").cloned().unwrap_or(json!({}));
    // No id → notification: act on nothing, stay silent.
    let id = msg.get("id").cloned()?;

    match method {
        "initialize" => {
            let proto = params
                .get("protocolVersion")
                .and_then(|v| v.as_str())
                .unwrap_or(PROTOCOL_VERSION)
                .to_string();
            Some(rpc_ok(
                id,
                json!({
                    "protocolVersion": proto,
                    "capabilities": { "tools": { "listChanged": false } },
                    "serverInfo": { "name": "tucano-env", "version": SERVER_VERSION },
                    "instructions": "tucano-env — a local environment-variable vault. Organize env vars as projects → environments (dev/prod/…) → variables, and sync them to real files: .env (dotenv), .NET user-secrets (dotnet, path = the .csproj), and .envrc (direnv). Address projects and environments by name.",
                }),
            ))
        }
        "ping" => Some(rpc_ok(id, json!({}))),
        "tools/list" => Some(rpc_ok(id, json!({ "tools": tools_list() }))),
        "tools/call" => {
            let name = params.get("name").and_then(|n| n.as_str()).unwrap_or("");
            let args = params.get("arguments").cloned().unwrap_or(json!({}));
            match call_tool(name, args) {
                Ok(result) => {
                    let text = match &result {
                        Value::String(s) => s.clone(),
                        other => serde_json::to_string_pretty(other).unwrap_or_default(),
                    };
                    Some(rpc_ok(
                        id,
                        json!({ "content": [{ "type": "text", "text": text }] }),
                    ))
                }
                Err(e) => Some(rpc_ok(
                    id,
                    json!({
                        "content": [{ "type": "text", "text": format!("tucano-env error: {e}") }],
                        "isError": true,
                    }),
                )),
            }
        }
        other => Some(rpc_err(id, -32601, &format!("method not found: {other}"))),
    }
}

// ---------------------------------------------------------------------------
// Tool catalog
// ---------------------------------------------------------------------------

fn obj(props: Value, required: &[&str]) -> Value {
    json!({ "type": "object", "properties": props, "required": required })
}

fn tools_list() -> Value {
    let s = |d: &str| json!({ "type": "string", "description": d });
    json!([
        { "name": "list", "description": "List the whole vault: projects, their environments, and variable/target counts. Never returns secret values.", "inputSchema": obj(json!({}), &[]) },
        { "name": "get_environment", "description": "Get one environment's variables (values masked unless reveal=true) and its sync targets.", "inputSchema": obj(json!({ "project": s("project name"), "environment": s("environment name"), "reveal": { "type": "boolean", "description": "show real values (default false)" } }), &["project", "environment"]) },
        { "name": "get_var", "description": "Get the real value of a single variable.", "inputSchema": obj(json!({ "project": s("project name"), "environment": s("environment name"), "key": s("variable key") }), &["project", "environment", "key"]) },
        { "name": "create_project", "description": "Create a project. Optionally associate a folder path.", "inputSchema": obj(json!({ "name": s("project name"), "path": s("optional folder path") }), &["name"]) },
        { "name": "rename_project", "description": "Rename a project.", "inputSchema": obj(json!({ "project": s("current name"), "newName": s("new name") }), &["project", "newName"]) },
        { "name": "delete_project", "description": "Delete a project and all its environments.", "inputSchema": obj(json!({ "project": s("project name") }), &["project"]) },
        { "name": "create_environment", "description": "Create an environment (e.g. dev, staging, prod) in a project.", "inputSchema": obj(json!({ "project": s("project name"), "name": s("environment name") }), &["project", "name"]) },
        { "name": "rename_environment", "description": "Rename an environment.", "inputSchema": obj(json!({ "project": s("project name"), "environment": s("current name"), "newName": s("new name") }), &["project", "environment", "newName"]) },
        { "name": "delete_environment", "description": "Delete an environment.", "inputSchema": obj(json!({ "project": s("project name"), "environment": s("environment name") }), &["project", "environment"]) },
        { "name": "set_var", "description": "Create or update a variable in an environment.", "inputSchema": obj(json!({ "project": s("project name"), "environment": s("environment name"), "key": s("variable key"), "value": s("variable value"), "secret": { "type": "boolean", "description": "mark as secret (mask by default)" } }), &["project", "environment", "key", "value"]) },
        { "name": "delete_var", "description": "Delete a variable from an environment.", "inputSchema": obj(json!({ "project": s("project name"), "environment": s("environment name"), "key": s("variable key") }), &["project", "environment", "key"]) },
        { "name": "bind_target", "description": "Attach a sync target (real file) to an environment. kind: dotenv (.env path) | dotnet (.csproj path) | direnv (.envrc path).", "inputSchema": obj(json!({ "project": s("project name"), "environment": s("environment name"), "kind": s("dotenv | dotnet | direnv"), "path": s("file path"), "label": s("optional label") }), &["project", "environment", "kind", "path"]) },
        { "name": "unbind_target", "description": "Remove a sync target from an environment (by its path).", "inputSchema": obj(json!({ "project": s("project name"), "environment": s("environment name"), "path": s("target path") }), &["project", "environment", "path"]) },
        { "name": "sync_target", "description": "Push the environment's variables OUT to a bound target's file (writes .env / secrets.json / .envrc).", "inputSchema": obj(json!({ "project": s("project name"), "environment": s("environment name"), "path": s("target path") }), &["project", "environment", "path"]) },
        { "name": "pull_target", "description": "Read a target file's current values INTO the environment. By default merges; set overwrite=true to replace.", "inputSchema": obj(json!({ "project": s("project name"), "environment": s("environment name"), "path": s("target path"), "overwrite": { "type": "boolean" } }), &["project", "environment", "path"]) },
        { "name": "detect_sources", "description": "Scan a folder for env sources to bind (.env*, .envrc, .csproj with user-secrets).", "inputSchema": obj(json!({ "folder": s("folder path") }), &["folder"]) },
        { "name": "export_dotenv", "description": "Render an environment's variables as a .env document.", "inputSchema": obj(json!({ "project": s("project name"), "environment": s("environment name") }), &["project", "environment"]) },
    ])
}

// ---------------------------------------------------------------------------
// Dispatch
// ---------------------------------------------------------------------------

fn arg_str(args: &Value, key: &str) -> Result<String, String> {
    args.get(key)
        .and_then(|v| v.as_str())
        .map(|s| s.to_string())
        .ok_or_else(|| format!("missing required argument: {key}"))
}

fn arg_bool(args: &Value, key: &str) -> bool {
    args.get(key).and_then(|v| v.as_bool()).unwrap_or(false)
}

fn call_tool(name: &str, args: Value) -> Result<Value, String> {
    match name {
        "list" => tool_list(),
        "get_environment" => tool_get_environment(&args),
        "get_var" => tool_get_var(&args),
        "create_project" => tool_create_project(&args),
        "rename_project" => tool_rename_project(&args),
        "delete_project" => tool_delete_project(&args),
        "create_environment" => tool_create_environment(&args),
        "rename_environment" => tool_rename_environment(&args),
        "delete_environment" => tool_delete_environment(&args),
        "set_var" => tool_set_var(&args),
        "delete_var" => tool_delete_var(&args),
        "bind_target" => tool_bind_target(&args),
        "unbind_target" => tool_unbind_target(&args),
        "sync_target" => tool_sync_target(&args),
        "pull_target" => tool_pull_target(&args),
        "detect_sources" => tool_detect_sources(&args),
        "export_dotenv" => tool_export_dotenv(&args),
        other => Err(format!("unknown tool: {other}")),
    }
}

// ---- lookup helpers (address by name, case-insensitive) -------------------

fn find_project<'a>(vault: &'a Vault, name: &str) -> Result<&'a Project, String> {
    vault
        .projects
        .iter()
        .find(|p| p.name.eq_ignore_ascii_case(name))
        .ok_or_else(|| format!("project not found: {name}"))
}

fn project_index(vault: &Vault, name: &str) -> Result<usize, String> {
    vault
        .projects
        .iter()
        .position(|p| p.name.eq_ignore_ascii_case(name))
        .ok_or_else(|| format!("project not found: {name}"))
}

fn env_index(project: &Project, name: &str) -> Result<usize, String> {
    project
        .environments
        .iter()
        .position(|e| e.name.eq_ignore_ascii_case(name))
        .ok_or_else(|| format!("environment not found: {name}"))
}

fn new_id() -> String {
    uuid::Uuid::new_v4().to_string()
}

fn mask(value: &str) -> String {
    if value.len() <= 4 {
        "••••".to_string()
    } else {
        format!("{}••••{}", &value[..2], &value[value.len() - 2..])
    }
}

// ---- read tools -----------------------------------------------------------

fn tool_list() -> Result<Value, String> {
    let vault = vault::load()?;
    let projects: Vec<Value> = vault
        .projects
        .iter()
        .map(|p| {
            let envs: Vec<Value> = p
                .environments
                .iter()
                .map(|e| {
                    json!({
                        "name": e.name,
                        "vars": e.vars.len(),
                        "targets": e.targets.iter().map(|t| json!({ "kind": t.kind, "path": t.path })).collect::<Vec<_>>(),
                    })
                })
                .collect();
            json!({ "name": p.name, "path": p.path, "environments": envs })
        })
        .collect();
    Ok(json!({ "projects": projects }))
}

fn tool_get_environment(args: &Value) -> Result<Value, String> {
    let vault = vault::load()?;
    let project = find_project(&vault, &arg_str(args, "project")?)?;
    let env = &project.environments[env_index(project, &arg_str(args, "environment")?)?];
    let reveal = arg_bool(args, "reveal");
    let vars: Vec<Value> = env
        .vars
        .iter()
        .map(|v| {
            let shown = if reveal || !v.secret {
                v.value.clone()
            } else {
                mask(&v.value)
            };
            json!({ "key": v.key, "value": shown, "secret": v.secret })
        })
        .collect();
    let targets: Vec<Value> = env
        .targets
        .iter()
        .map(|t| json!({ "kind": t.kind, "path": t.path, "label": t.label }))
        .collect();
    Ok(json!({ "name": env.name, "vars": vars, "targets": targets }))
}

fn tool_get_var(args: &Value) -> Result<Value, String> {
    let vault = vault::load()?;
    let project = find_project(&vault, &arg_str(args, "project")?)?;
    let env = &project.environments[env_index(project, &arg_str(args, "environment")?)?];
    let key = arg_str(args, "key")?;
    let var = env
        .vars
        .iter()
        .find(|v| v.key == key)
        .ok_or_else(|| format!("variable not found: {key}"))?;
    Ok(json!({ "key": var.key, "value": var.value, "secret": var.secret }))
}

// ---- mutation tools -------------------------------------------------------

fn tool_create_project(args: &Value) -> Result<Value, String> {
    let mut vault = vault::load()?;
    let name = arg_str(args, "name")?;
    if vault.projects.iter().any(|p| p.name.eq_ignore_ascii_case(&name)) {
        return Err(format!("project already exists: {name}"));
    }
    // Seed a "default" environment so the project is usable immediately
    // (mirrors the GUI). Callers can rename it or add dev/staging/prod.
    vault.projects.push(Project {
        id: new_id(),
        name: name.clone(),
        path: args.get("path").and_then(|v| v.as_str()).map(String::from),
        environments: vec![Environment {
            id: new_id(),
            name: "default".to_string(),
            vars: vec![],
            targets: vec![],
        }],
    });
    vault::save(&vault)?;
    Ok(Value::String(format!(
        "created project '{name}' with a 'default' environment"
    )))
}

fn tool_rename_project(args: &Value) -> Result<Value, String> {
    let mut vault = vault::load()?;
    let idx = project_index(&vault, &arg_str(args, "project")?)?;
    let new_name = arg_str(args, "newName")?;
    vault.projects[idx].name = new_name.clone();
    vault::save(&vault)?;
    Ok(Value::String(format!("renamed project to '{new_name}'")))
}

fn tool_delete_project(args: &Value) -> Result<Value, String> {
    let mut vault = vault::load()?;
    let idx = project_index(&vault, &arg_str(args, "project")?)?;
    let removed = vault.projects.remove(idx);
    vault::save(&vault)?;
    Ok(Value::String(format!("deleted project '{}'", removed.name)))
}

fn tool_create_environment(args: &Value) -> Result<Value, String> {
    let mut vault = vault::load()?;
    let idx = project_index(&vault, &arg_str(args, "project")?)?;
    let name = arg_str(args, "name")?;
    if vault.projects[idx]
        .environments
        .iter()
        .any(|e| e.name.eq_ignore_ascii_case(&name))
    {
        return Err(format!("environment already exists: {name}"));
    }
    vault.projects[idx].environments.push(Environment {
        id: new_id(),
        name: name.clone(),
        vars: vec![],
        targets: vec![],
    });
    vault::save(&vault)?;
    Ok(Value::String(format!("created environment '{name}'")))
}

fn tool_rename_environment(args: &Value) -> Result<Value, String> {
    let mut vault = vault::load()?;
    let pidx = project_index(&vault, &arg_str(args, "project")?)?;
    let eidx = env_index(&vault.projects[pidx], &arg_str(args, "environment")?)?;
    let new_name = arg_str(args, "newName")?;
    vault.projects[pidx].environments[eidx].name = new_name.clone();
    vault::save(&vault)?;
    Ok(Value::String(format!("renamed environment to '{new_name}'")))
}

fn tool_delete_environment(args: &Value) -> Result<Value, String> {
    let mut vault = vault::load()?;
    let pidx = project_index(&vault, &arg_str(args, "project")?)?;
    let eidx = env_index(&vault.projects[pidx], &arg_str(args, "environment")?)?;
    let removed = vault.projects[pidx].environments.remove(eidx);
    vault::save(&vault)?;
    Ok(Value::String(format!("deleted environment '{}'", removed.name)))
}

fn tool_set_var(args: &Value) -> Result<Value, String> {
    let mut vault = vault::load()?;
    let pidx = project_index(&vault, &arg_str(args, "project")?)?;
    let eidx = env_index(&vault.projects[pidx], &arg_str(args, "environment")?)?;
    let key = arg_str(args, "key")?;
    let value = arg_str(args, "value")?;
    let secret = arg_bool(args, "secret");
    let env = &mut vault.projects[pidx].environments[eidx];
    match env.vars.iter_mut().find(|v| v.key == key) {
        Some(existing) => {
            existing.value = value;
            if args.get("secret").is_some() {
                existing.secret = secret;
            }
        }
        None => env.vars.push(Var { key: key.clone(), value, secret }),
    }
    vault::save(&vault)?;
    Ok(Value::String(format!("set '{key}'")))
}

fn tool_delete_var(args: &Value) -> Result<Value, String> {
    let mut vault = vault::load()?;
    let pidx = project_index(&vault, &arg_str(args, "project")?)?;
    let eidx = env_index(&vault.projects[pidx], &arg_str(args, "environment")?)?;
    let key = arg_str(args, "key")?;
    let env = &mut vault.projects[pidx].environments[eidx];
    let before = env.vars.len();
    env.vars.retain(|v| v.key != key);
    if env.vars.len() == before {
        return Err(format!("variable not found: {key}"));
    }
    vault::save(&vault)?;
    Ok(Value::String(format!("deleted '{key}'")))
}

// ---- target tools ---------------------------------------------------------

fn tool_bind_target(args: &Value) -> Result<Value, String> {
    let mut vault = vault::load()?;
    let pidx = project_index(&vault, &arg_str(args, "project")?)?;
    let eidx = env_index(&vault.projects[pidx], &arg_str(args, "environment")?)?;
    let kind = arg_str(args, "kind")?;
    Kind::parse(&kind)?; // validate
    let path = arg_str(args, "path")?;
    let env = &mut vault.projects[pidx].environments[eidx];
    if env.targets.iter().any(|t| t.path == path) {
        return Err(format!("target already bound: {path}"));
    }
    env.targets.push(Target {
        id: new_id(),
        kind,
        path: path.clone(),
        label: args.get("label").and_then(|v| v.as_str()).map(String::from),
    });
    vault::save(&vault)?;
    Ok(Value::String(format!("bound target {path}")))
}

fn tool_unbind_target(args: &Value) -> Result<Value, String> {
    let mut vault = vault::load()?;
    let pidx = project_index(&vault, &arg_str(args, "project")?)?;
    let eidx = env_index(&vault.projects[pidx], &arg_str(args, "environment")?)?;
    let path = arg_str(args, "path")?;
    let env = &mut vault.projects[pidx].environments[eidx];
    let before = env.targets.len();
    env.targets.retain(|t| t.path != path);
    if env.targets.len() == before {
        return Err(format!("target not bound: {path}"));
    }
    vault::save(&vault)?;
    Ok(Value::String(format!("unbound target {path}")))
}

fn find_target<'a>(env: &'a Environment, path: &str) -> Result<&'a Target, String> {
    env.targets
        .iter()
        .find(|t| t.path == path)
        .ok_or_else(|| format!("target not bound: {path}"))
}

fn tool_sync_target(args: &Value) -> Result<Value, String> {
    let vault = vault::load()?;
    let project = find_project(&vault, &arg_str(args, "project")?)?;
    let env = &project.environments[env_index(project, &arg_str(args, "environment")?)?];
    let target = find_target(env, &arg_str(args, "path")?)?;
    providers::write(Kind::parse(&target.kind)?, &target.path, &env.vars)?;
    Ok(Value::String(format!(
        "synced {} variable(s) → {}",
        env.vars.len(),
        target.path
    )))
}

fn tool_pull_target(args: &Value) -> Result<Value, String> {
    let mut vault = vault::load()?;
    let pidx = project_index(&vault, &arg_str(args, "project")?)?;
    let eidx = env_index(&vault.projects[pidx], &arg_str(args, "environment")?)?;
    let path = arg_str(args, "path")?;
    let overwrite = arg_bool(args, "overwrite");

    let (kind, _) = {
        let env = &vault.projects[pidx].environments[eidx];
        let target = find_target(env, &path)?;
        (Kind::parse(&target.kind)?, ())
    };
    let pulled = providers::read(kind, &path)?;
    let env = &mut vault.projects[pidx].environments[eidx];
    if overwrite {
        env.vars = pulled;
    } else {
        for v in pulled {
            match env.vars.iter_mut().find(|e| e.key == v.key) {
                Some(existing) => existing.value = v.value,
                None => env.vars.push(v),
            }
        }
    }
    let count = env.vars.len();
    vault::save(&vault)?;
    Ok(Value::String(format!(
        "pulled from {path}; environment now has {count} variable(s)"
    )))
}

fn tool_detect_sources(args: &Value) -> Result<Value, String> {
    let folder = arg_str(args, "folder")?;
    crate::detect_sources(folder).map(|sources| {
        json!(sources
            .iter()
            .map(|s| json!({ "kind": s.kind, "path": s.path, "label": s.label, "varCount": s.var_count }))
            .collect::<Vec<_>>())
    })
}

fn tool_export_dotenv(args: &Value) -> Result<Value, String> {
    let vault = vault::load()?;
    let project = find_project(&vault, &arg_str(args, "project")?)?;
    let env = &project.environments[env_index(project, &arg_str(args, "environment")?)?];
    Ok(Value::String(providers::dotenv::render(&env.vars)))
}
