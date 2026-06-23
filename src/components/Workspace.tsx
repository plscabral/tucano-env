import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ClipboardCopy,
  Copy,
  Eye,
  EyeOff,
  FileCog,
  FileKey,
  FileTerminal,
  FolderSearch,
  KeyRound,
  Link2,
  Lock,
  Plus,
  RefreshCw,
  Trash2,
  Unlock,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ipc } from "@/lib/ipc";
import { inferKind, useSelection, useVault } from "@/stores/vault";
import { useImporter } from "@/stores/importer";
import { askText } from "@/stores/prompt";
import { useT } from "@/lib/i18n";
import type { DetectedSource, Environment, Project, Target, TargetKind, Var } from "@/lib/types";
import { cn } from "@/lib/utils";

type Row = { id: number; key: string; value: string; secret: boolean };
let ROW_SEQ = 1;
const toRows = (vars: Var[]): Row[] =>
  vars.map((v) => ({ id: ROW_SEQ++, key: v.key, value: v.value, secret: v.secret }));
const rowsToVars = (rows: Row[]): Var[] =>
  rows.filter((r) => r.key.trim()).map((r) => ({ key: r.key.trim(), value: r.value, secret: r.secret }));

const KIND_ICON: Record<TargetKind, typeof FileCog> = {
  dotenv: FileTerminal,
  dotnet: FileCog,
  direnv: FileKey,
};
const KIND_LABEL: Record<TargetKind, string> = {
  dotenv: ".env file",
  dotnet: ".NET user-secrets",
  direnv: "direnv (.envrc)",
};

export function Workspace() {
  const { project, env } = useSelection();
  if (!project || !env) return <EmptyWorkspace />;
  return <EnvEditor key={env.id} project={project} env={env} />;
}

function EnvEditor({ project, env }: { project: Project; env: Environment }) {
  const t = useT();
  const setVars = useVault((s) => s.setVars);
  const [rows, setRows] = useState<Row[]>(() => toRows(env.vars));
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const lastRowRef = useRef<HTMLInputElement | null>(null);

  const commit = useCallback(
    (next: Row[]) => {
      setRows(next);
      setVars(project.id, env.id, rowsToVars(next));
    },
    [project.id, env.id, setVars],
  );

  const update = (id: number, patch: Partial<Row>) =>
    commit(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const remove = (id: number) => commit(rows.filter((r) => r.id !== id));
  const addRow = () => {
    const id = ROW_SEQ++;
    const next = [...rows, { id, key: "", value: "", secret: true }];
    commit(next);
    setRevealed((s) => new Set(s).add(id));
    requestAnimationFrame(() => lastRowRef.current?.focus());
  };

  return (
    <div className="flex h-full w-full min-w-0 flex-col bg-background tcn-grid">
      <EnvHeader project={project} env={env} onAdd={addRow} />

      <div className="min-h-0 flex-1 overflow-auto scroll-thin">
        <div className="mx-auto flex max-w-3xl flex-col gap-7 px-5 py-5">
          {/* Variables */}
          <div className="flex flex-col gap-2">
            <SectionLabel icon={<KeyRound className="h-3.5 w-3.5" />} text={t("ws.variables")} count={rowsToVars(rows).length} />

            {rows.length === 0 && (
              <button
                onClick={addRow}
                className="mt-2 flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-12 text-center transition hover:border-tucano-400/50"
              >
                <KeyRound className="h-7 w-7 text-muted-foreground/50" />
                <span className="text-sm text-muted-foreground">{t("ws.noVars")}</span>
              </button>
            )}

            {rows.map((r, i) => {
              const masked = r.secret && !revealed.has(r.id);
              return (
                <div
                  key={r.id}
                  className="group flex items-center gap-2 rounded-lg border border-border bg-card px-2 py-2 transition focus-within:border-tucano-400/50 hover:border-border/80"
                >
                  <input
                    value={r.key}
                    onChange={(e) => update(r.id, { key: e.target.value })}
                    placeholder="KEY"
                    spellCheck={false}
                    className="mono h-8 w-[38%] min-w-0 rounded-md bg-transparent px-2 text-[12.5px] outline-none placeholder:text-muted-foreground/50"
                  />
                  <span className="select-none text-muted-foreground/40">=</span>
                  <div className="flex h-8 flex-1 items-center gap-0.5 rounded-md bg-background/60 px-1 ring-1 ring-inset ring-border focus-within:ring-tucano-400/50">
                    <input
                      ref={i === rows.length - 1 ? lastRowRef : undefined}
                      value={r.value}
                      onChange={(e) => update(r.id, { value: e.target.value })}
                      placeholder="value"
                      type={masked ? "password" : "text"}
                      spellCheck={false}
                      autoComplete="off"
                      className="mono h-full min-w-0 flex-1 bg-transparent px-1.5 text-[12.5px] outline-none placeholder:text-muted-foreground/50"
                    />
                    <IconBtn
                      label={r.secret ? t("ws.secret") : t("ws.plain")}
                      onClick={() => update(r.id, { secret: !r.secret })}
                    >
                      {r.secret ? <Lock className="h-3.5 w-3.5 text-tucano-400" /> : <Unlock className="h-3.5 w-3.5" />}
                    </IconBtn>
                    {r.secret && (
                      <IconBtn
                        label={masked ? t("ws.reveal") : t("ws.secret")}
                        onClick={() =>
                          setRevealed((s) => {
                            const n = new Set(s);
                            n.has(r.id) ? n.delete(r.id) : n.add(r.id);
                            return n;
                          })
                        }
                      >
                        {masked ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      </IconBtn>
                    )}
                    <CopyBtn value={r.value} />
                  </div>
                  <IconBtn label={t("side.delete")} danger onClick={() => remove(r.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </IconBtn>
                </div>
              );
            })}

            {rows.length > 0 && (
              <button
                onClick={addRow}
                className="mt-1 flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-border py-2.5 text-xs font-medium text-muted-foreground transition hover:border-tucano-400/50 hover:text-foreground"
              >
                <Plus className="h-3.5 w-3.5" /> {t("ws.addVariable")}
              </button>
            )}
          </div>

          {/* Targets */}
          <TargetsPanel project={project} env={env} />
        </div>
      </div>
    </div>
  );
}

// ── Header ────────────────────────────────────────────────────────────────────

function EnvHeader({ project, env, onAdd }: { project: Project; env: Environment; onAdd: () => void }) {
  const t = useT();
  const renameEnvironment = useVault((s) => s.renameEnvironment);
  const removeEnvironment = useVault((s) => s.removeEnvironment);
  const select = useVault((s) => s.select);
  const [name, setName] = useState(env.name);
  const [copied, setCopied] = useState(false);
  useEffect(() => setName(env.name), [env.name]);

  const commitName = () => {
    const v = name.trim();
    if (v && v !== env.name) renameEnvironment(project.id, env.id, v);
    else setName(env.name);
  };

  const copyDotenv = async () => {
    try {
      const doc = await ipc.exportDotenv(env.vars);
      await navigator.clipboard.writeText(doc);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (e) {
      alert(`Export failed:\n${e}`);
    }
  };

  return (
    <div className="flex items-center gap-3 border-b border-border bg-background/80 px-5 py-3.5 backdrop-blur">
      <div className="min-w-0 flex-1">
        {/* Project eyebrow — click to leave the environment. */}
        <button
          onClick={() => select(null, null)}
          title={t("ws.selectEnv")}
          className="block max-w-full truncate text-[11px] font-medium uppercase tracking-wide text-muted-foreground transition hover:text-tucano-400"
        >
          {project.name}
        </button>
        {/* Environment name — an inline-editable page title. */}
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={commitName}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
            if (e.key === "Escape") {
              setName(env.name);
              (e.target as HTMLInputElement).blur();
            }
          }}
          spellCheck={false}
          className="-ml-1.5 mt-0.5 w-full max-w-[26ch] truncate rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-[19px] font-extrabold tracking-tight outline-none transition appearance-none hover:border-border/70 focus:border-tucano-400/50 focus:bg-accent/50"
        />
      </div>

      <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={copyDotenv}>
        {copied ? (
          <Check className="h-3.5 w-3.5 text-tucano-400" />
        ) : (
          <ClipboardCopy className="h-3.5 w-3.5" />
        )}
        {copied ? t("ws.copied") : t("ws.copyDotenv")}
      </Button>
      <Button size="sm" className="h-8 gap-1.5 text-xs" onClick={onAdd}>
        <Plus className="h-3.5 w-3.5" /> {t("ws.add")}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="h-8 w-8">
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem
            className="text-destructive"
            onClick={() => {
              if (confirm(`${t("ws.deleteEnv")} "${env.name}"?`)) {
                removeEnvironment(project.id, env.id);
              }
            }}
          >
            <Trash2 className="mr-2 h-3.5 w-3.5" /> {t("ws.deleteEnv")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

// ── Targets panel ─────────────────────────────────────────────────────────────

type Drift = "unknown" | "insync" | "drift" | "error";

function compareDrift(vars: Var[], pulled: Var[]): Drift {
  const a = new Map(vars.map((v) => [v.key, v.value]));
  const b = new Map(pulled.map((v) => [v.key, v.value]));
  if (a.size !== b.size) return "drift";
  for (const [k, v] of a) if (!b.has(k) || b.get(k) !== v) return "drift";
  return "insync";
}

function TargetsPanel({ project, env }: { project: Project; env: Environment }) {
  const t = useT();
  const addTarget = useVault((s) => s.addTarget);
  const removeTarget = useVault((s) => s.removeTarget);
  const setVars = useVault((s) => s.setVars);
  const openImport = useImporter((s) => s.openFor);

  const [drift, setDrift] = useState<Record<string, Drift>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [detected, setDetected] = useState<DetectedSource[]>([]);

  const checkDrift = useCallback(
    async (t: Target) => {
      try {
        const pulled = await ipc.pullTarget(t);
        setDrift((d) => ({ ...d, [t.id]: compareDrift(env.vars, pulled) }));
      } catch {
        setDrift((d) => ({ ...d, [t.id]: "error" }));
      }
    },
    [env.vars],
  );

  useEffect(() => {
    env.targets.forEach(checkDrift);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [env.id, env.targets.length]);

  // Load detected sources for the project's folder (for quick-bind).
  useEffect(() => {
    if (!project.path) return;
    ipc.detectSources(project.path).then(setDetected).catch(() => setDetected([]));
  }, [project.path]);

  const sync = async (t: Target) => {
    setBusy(t.id);
    try {
      await ipc.syncTarget(t, env.vars);
      await checkDrift(t);
    } catch (e) {
      alert(`Sync failed:\n${e}`);
    } finally {
      setBusy(null);
    }
  };

  const pull = async (t: Target) => {
    setBusy(t.id);
    try {
      const pulled = await ipc.pullTarget(t);
      if (
        confirm(
          `Pull ${pulled.length} variable(s) from ${t.label ?? t.path}?\nMatching keys in this environment will be overwritten.`,
        )
      ) {
        const map = new Map(env.vars.map((v) => [v.key, v]));
        for (const v of pulled) map.set(v.key, v);
        setVars(project.id, env.id, [...map.values()]);
      }
      await checkDrift(t);
    } catch (e) {
      alert(`Pull failed:\n${e}`);
    } finally {
      setBusy(null);
    }
  };

  const bindFile = async () => {
    const path = await ipc.pickFile();
    if (!path) return;
    const kind = inferKind(path);
    addTarget(project.id, env.id, { kind, path, label: path.split(/[/\\]/).pop() });
  };

  const bound = new Set(env.targets.map((t) => t.path));
  const quickBind = detected.filter((d) => !bound.has(d.path));

  return (
    <div className="flex flex-col border-t border-border/60 pt-5">
      <div className="mb-2 flex items-center justify-between">
        <SectionLabel icon={<Link2 className="h-3.5 w-3.5" />} text={t("ws.targets")} count={env.targets.length} />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-7 gap-1.5 text-xs">
                <Plus className="h-3.5 w-3.5" /> {t("ws.bindTarget")}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuItem onClick={() => setTimeout(bindFile, 0)}>
                <FolderSearch className="mr-2 h-3.5 w-3.5" /> {t("ws.chooseFile")}
              </DropdownMenuItem>
              {project.path && (
                <DropdownMenuItem onClick={() => project.path && openImport(project.path)}>
                  <FileCog className="mr-2 h-3.5 w-3.5" /> {t("ws.scanFolder")}
                </DropdownMenuItem>
              )}
              {quickBind.length > 0 && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    {t("ws.detected")}
                  </DropdownMenuLabel>
                  {quickBind.map((d) => (
                    <DropdownMenuItem
                      key={d.path}
                      onClick={() =>
                        addTarget(project.id, env.id, { kind: d.kind, path: d.path, label: d.label })
                      }
                    >
                      {(() => {
                        const Icon = KIND_ICON[d.kind];
                        return <Icon className="mr-2 h-3.5 w-3.5" />;
                      })()}
                      <span className="truncate">{d.label}</span>
                    </DropdownMenuItem>
                  ))}
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {env.targets.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border px-3 py-5 text-center text-xs text-muted-foreground">
            {t("ws.noTargets")}
          </div>
        ) : (
          <div className="flex flex-col gap-1.5 pb-1">
            {env.targets.map((target) => {
              const Icon = KIND_ICON[target.kind];
              const st = drift[target.id] ?? "unknown";
              return (
                <div
                  key={target.id}
                  className="flex items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-2"
                >
                  <Icon className="h-4 w-4 shrink-0 text-tucano-400" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[13px] font-medium">
                      <span className="truncate">{target.label ?? target.path.split(/[/\\]/).pop()}</span>
                      <DriftBadge state={st} />
                    </div>
                    <div className="mono truncate text-[10px] text-muted-foreground">{target.path}</div>
                  </div>
                  <span className="mono hidden shrink-0 rounded bg-muted px-1.5 py-px text-[10px] text-muted-foreground sm:inline-block">
                    {KIND_LABEL[target.kind]}
                  </span>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 gap-1 px-2 text-[11px]"
                          disabled={busy === target.id}
                          onClick={() => sync(target)}
                        >
                          <RefreshCw className={cn("h-3 w-3", busy === target.id && "animate-spin")} /> {t("ws.sync")}
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>{t("ws.sync")}</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 gap-1 px-2 text-[11px]"
                          disabled={busy === target.id}
                          onClick={() => pull(target)}
                        >
                          {t("ws.pull")}
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>{t("ws.pull")}</TooltipContent>
                    </Tooltip>
                    <IconBtn label={t("ws.reveal")} onClick={() => ipc.revealInFinder(target.path)}>
                      <FolderSearch className="h-3.5 w-3.5" />
                    </IconBtn>
                    <IconBtn label={t("ws.unbind")} danger onClick={() => removeTarget(project.id, env.id, target.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </IconBtn>
                  </div>
                </div>
              );
            })}
          </div>
        )}
    </div>
  );
}

function DriftBadge({ state }: { state: Drift }) {
  const t = useT();
  if (state === "insync")
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="h-1.5 w-1.5 rounded-full bg-tucano-400" />
        </TooltipTrigger>
        <TooltipContent>{t("ws.inSync")}</TooltipContent>
      </Tooltip>
    );
  if (state === "drift")
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="text-[9px] font-semibold uppercase tracking-wide text-amber-500">
            {t("ws.outOfSync")}
          </span>
        </TooltipTrigger>
        <TooltipContent>{t("ws.outOfSync")}</TooltipContent>
      </Tooltip>
    );
  if (state === "error")
    return <span className="text-[9px] uppercase tracking-wide text-destructive">{t("ws.missing")}</span>;
  return null;
}

// ── Small shared bits ─────────────────────────────────────────────────────────

function SectionLabel({ icon, text, count }: { icon: React.ReactNode; text: string; count: number }) {
  return (
    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
      <span className="text-tucano-400">{icon}</span>
      {text}
      <span className="mono rounded-full bg-muted px-1.5 text-[10px] tabular-nums">{count}</span>
    </div>
  );
}

function IconBtn({
  children,
  label,
  danger,
  onClick,
}: {
  children: React.ReactNode;
  label: string;
  danger?: boolean;
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          onClick={onClick}
          className={cn(
            "grid h-7 w-7 shrink-0 place-items-center rounded-md text-muted-foreground transition hover:bg-foreground/5 hover:text-foreground",
            danger && "hover:bg-destructive/10 hover:text-destructive",
          )}
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );
}

function CopyBtn({ value }: { value: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  return (
    <IconBtn
      label={copied ? t("ws.copied") : "Copy"}
      onClick={() =>
        navigator.clipboard.writeText(value).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1200);
        })
      }
    >
      {copied ? <Check className="h-3.5 w-3.5 text-tucano-400" /> : <Copy className="h-3.5 w-3.5" />}
    </IconBtn>
  );
}

function EmptyWorkspace() {
  const t = useT();
  const addProject = useVault((s) => s.addProject);
  const importStart = useImporter((s) => s.start);

  const newProject = async () => {
    const name = await askText({
      title: t("prompt.newProject.title"),
      label: t("prompt.newProject.label"),
      placeholder: "my-service",
      submitLabel: t("prompt.create"),
    });
    if (name) addProject(name);
  };

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center bg-background tcn-grid px-6 text-center">
      <div className="tcn-glow-radial pointer-events-none absolute inset-x-0 top-0 h-56" />
      <div className="relative flex max-w-sm flex-col items-center">
        <div className="relative mb-4 grid place-items-center">
          <div className="tcn-aura absolute h-16 w-16" />
          <KeyRound className="relative h-9 w-9 text-tucano-400/80" />
        </div>
        <p className="text-sm text-muted-foreground">{t("ws.selectEnv")}</p>
        <div className="mt-5 flex items-center gap-2">
          <Button size="sm" className="gap-1.5" onClick={newProject}>
            <Plus className="h-3.5 w-3.5" /> {t("start.newProject")}
          </Button>
          <Button size="sm" variant="outline" className="gap-1.5" onClick={importStart}>
            <FolderSearch className="h-3.5 w-3.5" /> {t("start.import")}
          </Button>
        </div>
      </div>
    </div>
  );
}
