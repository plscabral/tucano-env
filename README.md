<div align="center">

# Tucano Env

**A local environment-variable vault for all your projects.**

Organize env vars as *projects → environments → variables*, keep them in one
local vault, and sync them out to the real files each stack expects — `.env`,
.NET user-secrets, and `direnv`. Drive the whole thing from a desktop GUI **or**
by talking to an LLM through the built-in MCP server.

Part of the Tucano family · Tauri 2 + React · macOS / Windows / Linux

</div>

---

## Why

Env vars sprawl: a `.env` here, `dotnet user-secrets` there, an `.envrc` in
another repo, plus the values you keep in a password manager. Tucano Env makes
**the vault the source of truth** and treats every file format as a *sync
target* you push to or pull from — so you stop hand-copying secrets between
places and the terminal.

## Model

```
Vault                         ~/.tucano-env/vault.json  (the source of truth)
 └─ Project        e.g. "AqueleImovel"
     └─ Environment   e.g. dev / staging / prod / default
         ├─ Variables   key · value · secret?
         └─ Targets     real files this environment syncs to / imports from
```

A "generic key-value vault" is simply an environment with no targets.

### Sync targets (providers)

| Kind     | File         | Notes                                                        |
|----------|--------------|--------------------------------------------------------------|
| `dotenv` | `.env`       | Node / Vite / Next / Python… quoting & `export` aware        |
| `dotnet` | `*.csproj`   | resolves `<UserSecretsId>` → `~/.microsoft/usersecrets/…`; auto-inits if missing |
| `direnv` | `.envrc`     | `export KEY=value` lines                                     |

- **Sync →** writes the environment's variables out to the target file.
- **Pull ←** reads the file's current values back into the vault (merge or overwrite).
- **Import from folder** scans a directory for `.env*`, `.envrc` and user-secrets `.csproj` and binds what it finds.

## Drive it with an LLM (MCP)

Tucano Env ships an MCP server **built into the binary** — no Node, no npx, no
token. The app registers itself in your AI client's config (Claude Desktop,
Claude Code, Codex, OpenCode) from the **Connect to your AI** panel, and the
client spawns `tucano-env mcp-stdio` to operate the vault by conversation.

> *"Create a project called billing, add a prod env, set STRIPE_KEY, then sync it to ~/code/billing/.env"*

Tools exposed: `list`, `get_environment`, `get_var`, `create_project`,
`rename_project`, `delete_project`, `create_environment`,
`rename_environment`, `delete_environment`, `set_var`, `delete_var`,
`bind_target`, `unbind_target`, `sync_target`, `pull_target`,
`detect_sources`, `export_dotenv`.

Secret values are masked by `get_environment` unless `reveal: true`; `get_var`
returns the real value on request.

## Develop

```bash
pnpm install
pnpm tauri dev      # run the desktop app
pnpm tauri build    # produce a release bundle
```

Frontend: React 19 + Vite + Tailwind + shadcn/ui. Backend: Rust (Tauri 2).

## Layout

```
src/                 React app (vault store, sidebar tree, workspace, MCP panel)
src-tauri/src/
  lib.rs             Tauri commands (vault, pickers, detect/pull/sync)
  vault.rs           ~/.tucano-env/vault.json load/save (atomic)
  providers.rs       dotenv · dotnet · direnv read/write
  mcp.rs             embedded stdio MCP server
  mcp_install.rs     register/unregister in MCP clients
```

## License

MIT © Paulo Cabral
