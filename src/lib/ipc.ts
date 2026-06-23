import { invoke } from "@tauri-apps/api/core";
import type {
  AppSettings,
  DetectedSource,
  McpClientId,
  McpClientStatus,
  Target,
  Var,
  Vault,
} from "./types";

/** Centralized Tauri command wrapper — one method per backend #[tauri::command]. */
export const ipc = {
  /** Load the full vault (empty `{ projects: [] }` on first run). */
  loadVault: () => invoke<Vault>("load_vault"),

  /** Persist the WHOLE vault (the source of truth). */
  saveVault: (vault: Vault) => invoke<void>("save_vault", { vault }),

  /** Native folder picker. Resolves to the chosen path, or null. */
  pickFolder: () => invoke<string | null>("pick_folder"),

  /** Native file picker. Resolves to the chosen path, or null. */
  pickFile: () => invoke<string | null>("pick_file"),

  /** Scan a folder for `.env*`, `.envrc` and `.csproj` (with UserSecretsId). */
  detectSources: (folder: string) => invoke<DetectedSource[]>("detect_sources", { folder }),

  /** Read the CURRENT values from a target file (import / refresh / drift). */
  pullTarget: (target: Target) => invoke<Var[]>("pull_target", { target }),

  /** Write the environment's vars OUT to the target file in its native format. */
  syncTarget: (target: Target, vars: Var[]) => invoke<void>("sync_target", { target, vars }),

  /** Render vars as a `.env` document (copy-to-clipboard / preview). */
  exportDotenv: (vars: Var[]) => invoke<string>("export_dotenv", { vars }),

  /** Reveal a path in the OS file manager. */
  revealInFinder: (path: string) => invoke<void>("reveal_in_finder", { path }),

  /** List MCP clients and whether the embedded server is registered in each. */
  mcpClients: () => invoke<McpClientStatus[]>("mcp_clients"),

  /** Register the embedded MCP server in a client's config. */
  mcpInstall: (client: McpClientId) => invoke<void>("mcp_install", { client }),

  /** Remove the embedded MCP server from a client's config. */
  mcpUninstall: (client: McpClientId) => invoke<void>("mcp_uninstall", { client }),

  /** Load persisted app settings. */
  getSettings: () => invoke<AppSettings>("get_settings"),

  /** Persist app settings. */
  setSettings: (settings: AppSettings) => invoke<void>("set_settings", { settings }),

  /** The running app version. */
  appVersion: () => invoke<string>("app_version"),

  /** Open a URL in the default browser. */
  openExternal: (url: string) => invoke<void>("open_external", { url }),
};
