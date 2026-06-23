import { FileCog, FileKey, FileTerminal, FolderDown, Plus } from "lucide-react";
import { LogoMark } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { useVault } from "@/stores/vault";
import { useImporter } from "@/stores/importer";
import { useSettings } from "@/stores/settings";
import { askText } from "@/stores/prompt";
import { useT } from "@/lib/i18n";

export function StartScreen() {
  const t = useT();
  const addProject = useVault((s) => s.addProject);
  const importStart = useImporter((s) => s.start);
  const importBusy = useImporter((s) => s.busy);
  const openSettings = useSettings((s) => s.setOpen);

  const newProject = async () => {
    const name = await askText({
      title: t("prompt.newProject.title"),
      label: t("prompt.newProject.label"),
      placeholder: "my-app",
      submitLabel: t("prompt.create"),
    });
    if (name?.trim()) addProject(name.trim());
  };

  const CARDS = [
    { icon: FileTerminal, title: ".env", caption: t("start.card.dotenv") },
    { icon: FileCog, title: ".NET user-secrets", caption: t("start.card.dotnet") },
    { icon: FileKey, title: "direnv", caption: t("start.card.direnv") },
  ];

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center bg-background tcn-grid px-6">
      <div className="tcn-glow-radial pointer-events-none absolute inset-x-0 top-0 h-72" />

      <div className="tcn-rise relative flex w-full max-w-xl flex-col items-center">
        <div className="relative mb-5 grid place-items-center">
          <div className="tcn-aura absolute h-20 w-20" />
          <LogoMark className="relative h-16 w-16" />
        </div>

        <h1 className="text-2xl font-extrabold tracking-tight">
          Tucano <span className="font-accent font-medium text-tucano-400">Env</span>
        </h1>
        <p className="mt-1.5 max-w-sm text-center text-sm text-muted-foreground">
          {t("start.tagline")}
        </p>

        <div className="mt-6 flex items-center gap-2.5">
          <Button size="lg" className="gap-2" onClick={newProject}>
            <Plus className="h-4 w-4" />
            {t("start.newProject")}
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="gap-2"
            disabled={importBusy}
            onClick={importStart}
          >
            <FolderDown className="h-4 w-4" />
            {importBusy ? t("start.scanning") : t("start.import")}
          </Button>
        </div>

        {/* What the vault syncs to — feature communication. */}
        <div className="mt-10 w-full">
          <div className="mb-2.5 text-center text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
            {t("start.syncsTo")}
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {CARDS.map((c) => (
              <div
                key={c.title}
                className="flex flex-col items-center gap-1.5 rounded-xl border border-border bg-card/40 px-3 py-3.5 text-center transition hover:border-tucano-400/40"
              >
                <c.icon className="h-5 w-5 text-tucano-400" />
                <div className="mono text-[12px] font-medium">{c.title}</div>
                <div className="text-[10.5px] leading-tight text-muted-foreground">{c.caption}</div>
              </div>
            ))}
          </div>
        </div>

        <button
          onClick={() => openSettings(true)}
          className="mt-6 text-[11px] text-muted-foreground/70 transition hover:text-tucano-400"
        >
          {t("start.mcpHint")}
        </button>
      </div>
    </div>
  );
}
