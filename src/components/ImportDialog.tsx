import { useEffect, useState } from "react";
import { FileCog, FileKey, FileTerminal, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ipc } from "@/lib/ipc";
import { useImporter } from "@/stores/importer";
import { uid, useVault } from "@/stores/vault";
import type { Environment, Project, Target, TargetKind, Var } from "@/lib/types";
import { cn } from "@/lib/utils";

const KIND_ICON: Record<TargetKind, typeof FileCog> = {
  dotenv: FileTerminal,
  dotnet: FileCog,
  direnv: FileKey,
};
const KIND_LABEL: Record<TargetKind, string> = {
  dotenv: ".env",
  dotnet: "user-secrets",
  direnv: "direnv",
};

function basename(p: string): string {
  return p.split(/[/\\]/).filter(Boolean).pop() ?? p;
}

/** Merge pulled vars into an accumulator, last-write-wins by key. */
function mergeVars(acc: Var[], incoming: Var[]): Var[] {
  const map = new Map(acc.map((v) => [v.key, v]));
  for (const v of incoming) map.set(v.key, v);
  return [...map.values()];
}

export function ImportDialog() {
  const { open, busy, folder, sources } = useImporter();
  const close = useImporter((s) => s.close);
  const addFullProject = useVault((s) => s.addFullProject);

  const [name, setName] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pull, setPull] = useState(true);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    if (open && folder) {
      setName(basename(folder));
      setWorking(false);
    }
  }, [open, folder]);

  // Pre-select every detected source once the scan completes.
  useEffect(() => {
    setSelected(new Set(sources.map((s) => s.path)));
  }, [sources]);

  const toggle = (path: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(path) ? next.delete(path) : next.add(path);
      return next;
    });

  const create = async () => {
    if (!folder || !name.trim()) return;
    setWorking(true);
    const chosen = sources.filter((s) => selected.has(s.path));
    const targets: Target[] = chosen.map((s) => ({
      id: uid(),
      kind: s.kind,
      path: s.path,
      label: s.label,
    }));

    let vars: Var[] = [];
    if (pull) {
      for (const t of targets) {
        try {
          vars = mergeVars(vars, await ipc.pullTarget(t));
        } catch {
          /* skip unreadable target */
        }
      }
    }

    const env: Environment = { id: uid(), name: "default", vars, targets };
    const project: Project = { id: uid(), name: name.trim(), path: folder, environments: [env] };
    addFullProject(project);
    setWorking(false);
    close();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Import from folder</DialogTitle>
          <DialogDescription className="mono truncate text-[11px]">{folder}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3 py-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
              Project name
            </label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="my-service" />
          </div>

          <div>
            <div className="mb-1.5 text-xs font-medium text-muted-foreground">
              Detected sources {sources.length > 0 && `(${sources.length})`}
            </div>
            {busy ? (
              <div className="flex items-center gap-2 rounded-lg border border-border px-3 py-6 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Scanning…
              </div>
            ) : sources.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground">
                No <span className="mono">.env</span>, <span className="mono">.envrc</span> or{" "}
                <span className="mono">.csproj</span> files found. You can still create the project and
                bind targets later.
              </div>
            ) : (
              <div className="flex max-h-56 flex-col gap-1 overflow-auto scroll-thin">
                {sources.map((s) => {
                  const Icon = KIND_ICON[s.kind];
                  const on = selected.has(s.path);
                  return (
                    <button
                      key={s.path}
                      onClick={() => toggle(s.path)}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition",
                        on
                          ? "border-tucano-400/50 tcn-accent-soft"
                          : "border-border hover:border-border/80",
                      )}
                    >
                      <span
                        className={cn(
                          "grid h-4 w-4 shrink-0 place-items-center rounded border",
                          on ? "border-tucano-400 bg-tucano-400 text-white" : "border-muted-foreground/40",
                        )}
                      >
                        {on && <span className="text-[10px] leading-none">✓</span>}
                      </span>
                      <Icon className="h-4 w-4 shrink-0 text-tucano-400" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-medium">{s.label}</div>
                        <div className="mono truncate text-[10px] text-muted-foreground">{s.path}</div>
                      </div>
                      <span className="mono shrink-0 rounded bg-muted px-1.5 py-px text-[10px] text-muted-foreground">
                        {KIND_LABEL[s.kind]} · {s.varCount}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {sources.length > 0 && (
            <label className="flex cursor-pointer select-none items-center gap-2 text-xs text-muted-foreground">
              <input type="checkbox" checked={pull} onChange={(e) => setPull(e.target.checked)} />
              Pull current values from the selected files into the vault
            </label>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={close}>
            Cancel
          </Button>
          <Button size="sm" disabled={!name.trim() || working} onClick={create}>
            {working ? "Creating…" : "Create project"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
