import { FolderDown, Plus } from "lucide-react";
import { LogoMark } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { useVault } from "@/stores/vault";
import { useImporter } from "@/stores/importer";
import { askText } from "@/stores/prompt";

export function StartScreen() {
  const addProject = useVault((s) => s.addProject);
  const importStart = useImporter((s) => s.start);
  const importBusy = useImporter((s) => s.busy);

  const newProject = async () => {
    const name = await askText({
      title: "New project",
      label: "Project name",
      placeholder: "my-app",
      submitLabel: "Create",
    });
    if (name?.trim()) addProject(name.trim());
  };

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center bg-background tcn-grid px-6">
      <div className="tcn-glow-radial pointer-events-none absolute inset-x-0 top-0 h-72" />

      <div className="tcn-rise relative flex w-full max-w-lg flex-col items-center">
        <div className="relative mb-5 grid place-items-center">
          <div className="tcn-aura absolute h-20 w-20" />
          <LogoMark className="relative h-16 w-16" />
        </div>

        <h1 className="text-2xl font-extrabold tracking-tight">
          Tucano <span className="font-accent font-medium text-tucano-400">Env</span>
        </h1>
        <p className="mt-1.5 max-w-sm text-center text-sm text-muted-foreground">
          A local vault for all your environment variables. Organize them by project and
          environment, then sync to <span className="mono text-foreground">.env</span>,{" "}
          <span className="mono text-foreground">user-secrets</span> and{" "}
          <span className="mono text-foreground">.envrc</span>.
        </p>

        <div className="mt-6 flex items-center gap-2.5">
          <Button size="lg" className="gap-2" onClick={newProject}>
            <Plus className="h-4 w-4" />
            New project
          </Button>
          <Button size="lg" variant="outline" className="gap-2" disabled={importBusy} onClick={importStart}>
            <FolderDown className="h-4 w-4" />
            {importBusy ? "Scanning…" : "Import from a folder"}
          </Button>
        </div>
      </div>
    </div>
  );
}
