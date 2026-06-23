import { create } from "zustand";
import { useShallow } from "zustand/shallow";
import { ipc } from "@/lib/ipc";
import type { Environment, Project, Target, Var, Vault } from "@/lib/types";

export const uid = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

let saveTimer: ReturnType<typeof setTimeout> | undefined;

type VaultState = {
  vault: Vault;
  loaded: boolean;
  selectedProjectId: string | null;
  selectedEnvId: string | null;
  savedAt: number | null;
  saving: boolean;

  load: () => Promise<void>;
  saveNow: () => Promise<void>;
  select: (projectId: string | null, envId: string | null) => void;

  addProject: (name: string, path?: string) => string;
  addFullProject: (project: Project) => void;
  removeProject: (id: string) => void;
  renameProject: (id: string, name: string) => void;

  addEnvironment: (projectId: string, name: string) => string;
  removeEnvironment: (projectId: string, envId: string) => void;
  renameEnvironment: (projectId: string, envId: string, name: string) => void;

  setVars: (projectId: string, envId: string, vars: Var[]) => void;
  addTarget: (projectId: string, envId: string, target: Omit<Target, "id">) => void;
  removeTarget: (projectId: string, envId: string, targetId: string) => void;
};

export const useVault = create<VaultState>((set, get) => {
  /** Apply an immutable update to the vault and schedule a debounced save. */
  const commit = (producer: (v: Vault) => Vault) => {
    const next = producer(get().vault);
    set({ vault: next });
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => void get().saveNow(), 400);
  };

  const mapProject = (v: Vault, id: string, fn: (p: Project) => Project): Vault => ({
    projects: v.projects.map((p) => (p.id === id ? fn(p) : p)),
  });
  const mapEnv = (p: Project, envId: string, fn: (e: Environment) => Environment): Project => ({
    ...p,
    environments: p.environments.map((e) => (e.id === envId ? fn(e) : e)),
  });

  return {
    vault: { projects: [] },
    loaded: false,
    selectedProjectId: null,
    selectedEnvId: null,
    savedAt: null,
    saving: false,

    async load() {
      try {
        const vault = await ipc.loadVault();
        // Auto-select the first environment so the workspace isn't blank.
        const p0 = vault.projects[0];
        const e0 = p0?.environments[0];
        set({
          vault: vault ?? { projects: [] },
          loaded: true,
          selectedProjectId: p0?.id ?? null,
          selectedEnvId: e0?.id ?? null,
        });
      } catch {
        set({ vault: { projects: [] }, loaded: true });
      }
    },

    async saveNow() {
      set({ saving: true });
      try {
        await ipc.saveVault(get().vault);
        set({ savedAt: Date.now(), saving: false });
      } catch {
        set({ saving: false });
      }
    },

    select(projectId, envId) {
      set({ selectedProjectId: projectId, selectedEnvId: envId });
    },

    addProject(name, path) {
      const envId = uid();
      const project: Project = {
        id: uid(),
        name,
        path,
        environments: [{ id: envId, name: "default", vars: [], targets: [] }],
      };
      commit((v) => ({ projects: [...v.projects, project] }));
      set({ selectedProjectId: project.id, selectedEnvId: envId });
      return project.id;
    },

    addFullProject(project) {
      commit((v) => ({ projects: [...v.projects, project] }));
      set({
        selectedProjectId: project.id,
        selectedEnvId: project.environments[0]?.id ?? null,
      });
    },

    removeProject(id) {
      commit((v) => ({ projects: v.projects.filter((p) => p.id !== id) }));
      if (get().selectedProjectId === id) {
        const p0 = get().vault.projects[0];
        set({ selectedProjectId: p0?.id ?? null, selectedEnvId: p0?.environments[0]?.id ?? null });
      }
    },

    renameProject(id, name) {
      commit((v) => mapProject(v, id, (p) => ({ ...p, name })));
    },

    addEnvironment(projectId, name) {
      const envId = uid();
      commit((v) =>
        mapProject(v, projectId, (p) => ({
          ...p,
          environments: [...p.environments, { id: envId, name, vars: [], targets: [] }],
        })),
      );
      set({ selectedProjectId: projectId, selectedEnvId: envId });
      return envId;
    },

    removeEnvironment(projectId, envId) {
      commit((v) =>
        mapProject(v, projectId, (p) => ({
          ...p,
          environments: p.environments.filter((e) => e.id !== envId),
        })),
      );
      if (get().selectedEnvId === envId) {
        const p = get().vault.projects.find((x) => x.id === projectId);
        set({ selectedEnvId: p?.environments[0]?.id ?? null });
      }
    },

    renameEnvironment(projectId, envId, name) {
      commit((v) => mapProject(v, projectId, (p) => mapEnv(p, envId, (e) => ({ ...e, name }))));
    },

    setVars(projectId, envId, vars) {
      commit((v) => mapProject(v, projectId, (p) => mapEnv(p, envId, (e) => ({ ...e, vars }))));
    },

    addTarget(projectId, envId, target) {
      const full: Target = { ...target, id: uid() };
      commit((v) =>
        mapProject(v, projectId, (p) =>
          mapEnv(p, envId, (e) => ({ ...e, targets: [...e.targets, full] })),
        ),
      );
    },

    removeTarget(projectId, envId, targetId) {
      commit((v) =>
        mapProject(v, projectId, (p) =>
          mapEnv(p, envId, (e) => ({ ...e, targets: e.targets.filter((t) => t.id !== targetId) })),
        ),
      );
    },
  };
});

/**
 * The currently selected project + environment objects.
 * `useShallow` is required: the selector builds a fresh `{ project, env }`
 * object each render, so without shallow equality zustand would re-render
 * forever (blank screen).
 */
export function useSelection(): { project: Project | null; env: Environment | null } {
  return useVault(
    useShallow((s) => {
      const project = s.vault.projects.find((p) => p.id === s.selectedProjectId) ?? null;
      const env = project?.environments.find((e) => e.id === s.selectedEnvId) ?? null;
      return { project, env };
    }),
  );
}

/** Infer a target kind from a file path/name. */
export function inferKind(path: string): Target["kind"] {
  const base = path.split(/[/\\]/).pop()?.toLowerCase() ?? "";
  if (base.endsWith(".csproj")) return "dotnet";
  if (base === ".envrc" || base.endsWith(".envrc")) return "direnv";
  return "dotenv";
}
