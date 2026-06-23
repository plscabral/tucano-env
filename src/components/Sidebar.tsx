import { useState } from "react";
import {
  ChevronRight,
  FolderDown,
  Layers,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useVault } from "@/stores/vault";
import { useImporter } from "@/stores/importer";
import { askText } from "@/stores/prompt";
import { useT } from "@/lib/i18n";
import type { Project } from "@/lib/types";
import { cn } from "@/lib/utils";

export function Sidebar() {
  const t = useT();
  const projects = useVault((s) => s.vault.projects);
  const selectedEnvId = useVault((s) => s.selectedEnvId);
  const select = useVault((s) => s.select);
  const addProject = useVault((s) => s.addProject);
  const startImport = useImporter((s) => s.start);

  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(projects.map((p) => p.id)));
  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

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
    <aside className="flex h-full w-full min-w-0 flex-col">
      <div className="flex items-center justify-between px-3 pb-1.5 pt-2.5">
        <div className="flex items-center gap-1.5">
          <Layers className="h-3.5 w-3.5 text-tucano-400" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {t("side.projects")}
          </span>
          {projects.length > 0 && (
            <span className="mono rounded-full bg-muted px-1.5 text-[10px] tabular-nums text-muted-foreground">
              {projects.length}
            </span>
          )}
        </div>
        <div className="flex items-center gap-0.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={startImport}>
                <FolderDown className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t("side.import")}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={newProject}>
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t("side.newProject")}</TooltipContent>
          </Tooltip>
        </div>
      </div>

      <div className="flex-1 overflow-auto px-1.5 pb-2 scroll-thin">
        {projects.map((project) => {
          const isOpen = expanded.has(project.id);
          return (
            <div key={project.id} className="mb-0.5">
              <ProjectRow project={project} open={isOpen} onToggle={() => toggle(project.id)} />
              {isOpen && (
                <div className="ml-[15px] border-l border-border/50 pl-1.5">
                  {project.environments.map((env) => {
                    const active = env.id === selectedEnvId;
                    return (
                      <button
                        key={env.id}
                        onClick={() => (active ? select(null, null) : select(project.id, env.id))}
                        title={active ? t("ws.selectEnv") : env.name}
                        className={cn(
                          "group flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-[12.5px] transition",
                          active
                            ? "tcn-accent-soft font-medium text-tucano-700 ring-1 ring-inset ring-tucano-400/25 dark:text-tucano-200"
                            : "hover:bg-accent",
                        )}
                      >
                        <span
                          className={cn(
                            "h-1.5 w-1.5 shrink-0 rounded-full",
                            active ? "bg-tucano-400" : "bg-muted-foreground/40",
                          )}
                        />
                        <span className="flex-1 truncate">{env.name}</span>
                        <span className="mono text-[10px] text-muted-foreground/70">
                          {env.vars.length}
                        </span>
                        {env.targets.length > 0 && (
                          <span className="mono rounded bg-muted px-1 text-[9px] text-muted-foreground">
                            {env.targets.length}↺
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {projects.length === 0 && (
          <div className="px-3 py-8 text-center text-[11px] text-muted-foreground">
            {t("side.newProject")}
          </div>
        )}
      </div>

      <div className="border-t border-border p-2">
        <Button
          variant="outline"
          size="sm"
          className="h-8 w-full gap-1.5 text-xs"
          onClick={newProject}
        >
          <Plus className="h-3.5 w-3.5" /> {t("side.newProject")}
        </Button>
      </div>
    </aside>
  );
}

function ProjectRow({
  project,
  open,
  onToggle,
}: {
  project: Project;
  open: boolean;
  onToggle: () => void;
}) {
  const t = useT();
  const select = useVault((s) => s.select);
  const addEnvironment = useVault((s) => s.addEnvironment);
  const removeProject = useVault((s) => s.removeProject);
  const renameProject = useVault((s) => s.renameProject);
  const openFor = useImporter((s) => s.openFor);

  const newEnv = async () => {
    const name = await askText({
      title: t("prompt.newEnv.title"),
      label: t("prompt.newEnv.label"),
      placeholder: "staging",
      submitLabel: t("prompt.create"),
    });
    if (name) addEnvironment(project.id, name);
  };
  const rename = async () => {
    const name = await askText({
      title: t("side.rename"),
      initial: project.name,
      submitLabel: t("prompt.rename"),
    });
    if (name) renameProject(project.id, name);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onToggle}
      className="group flex w-full cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-1.5 text-left text-[13px] hover:bg-accent"
    >
      <ChevronRight
        className={cn(
          "h-3.5 w-3.5 shrink-0 text-muted-foreground/70 transition-transform",
          open && "rotate-90",
        )}
      />
      <span className="flex-1 truncate font-semibold">{project.name}</span>
      <span className="mono text-[10px] text-muted-foreground/70">
        {project.environments.length}
      </span>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <span
            role="button"
            tabIndex={-1}
            className="grid h-5 w-5 shrink-0 place-items-center rounded text-muted-foreground opacity-0 transition hover:bg-foreground/10 hover:text-foreground group-hover:opacity-100 data-[state=open]:opacity-100"
            onClick={(e) => e.stopPropagation()}
          >
            <MoreHorizontal className="h-3.5 w-3.5" />
          </span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52" onClick={(e) => e.stopPropagation()}>
          <DropdownMenuItem onClick={() => setTimeout(newEnv, 0)}>
            <Plus className="mr-2 h-3.5 w-3.5" /> {t("side.newEnv")}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setTimeout(rename, 0)}>
            <Pencil className="mr-2 h-3.5 w-3.5" /> {t("side.rename")}
          </DropdownMenuItem>
          {project.path && (
            <DropdownMenuItem onClick={() => project.path && openFor(project.path)}>
              <FolderDown className="mr-2 h-3.5 w-3.5" /> {t("side.import")}
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-destructive"
            onClick={() => {
              if (confirm(`${t("side.delete")} "${project.name}"?`)) {
                removeProject(project.id);
                select(null, null);
              }
            }}
          >
            <Trash2 className="mr-2 h-3.5 w-3.5" /> {t("side.delete")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
