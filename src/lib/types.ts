/** A kind of real file the vault can sync to / import from. */
export type TargetKind = "dotenv" | "dotnet" | "direnv";

/** A single environment variable — the vault's own source-of-truth value. */
export type Var = {
  key: string;
  value: string;
  /** Whether the value is sensitive (masked by default in the UI). */
  secret: boolean;
};

/** A real file an environment syncs to / imports from. */
export type Target = {
  id: string;
  kind: TargetKind;
  /** dotenv → the .env path · dotnet → the .csproj path · direnv → the .envrc path. */
  path: string;
  label?: string;
};

/** A named environment (dev / staging / prod / default) within a project. */
export type Environment = {
  id: string;
  name: string;
  vars: Var[];
  targets: Target[];
};

/** A project groups one or more environments. */
export type Project = {
  id: string;
  name: string;
  path?: string;
  environments: Environment[];
};

/** The whole vault — the source of truth, persisted by the Rust backend. */
export type Vault = {
  projects: Project[];
};

/** A candidate target discovered when scanning a folder. */
export type DetectedSource = {
  kind: TargetKind;
  path: string;
  label: string;
  varCount: number;
};

/** UI language code. */
export type Language = "en" | "pt" | "es";

/** Persisted app preferences (separate from the vault). */
export type AppSettings = {
  language: Language;
  reopenLast: boolean;
};

/** An MCP client whose config we can register the embedded server into. */
export type McpClientId = "claudeDesktop" | "claudeCode" | "codex" | "opencode";

export type McpClientStatus = {
  id: McpClientId;
  label: string;
  path: string;
  installed: boolean;
};
