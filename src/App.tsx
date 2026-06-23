import { useEffect } from "react";
import { TopBar } from "@/components/TopBar";
import { Sidebar } from "@/components/Sidebar";
import { Workspace } from "@/components/Workspace";
import { StatusBar } from "@/components/StatusBar";
import { StartScreen } from "@/components/StartScreen";
import { ImportDialog } from "@/components/ImportDialog";
import { TextPromptDialog } from "@/components/TextPromptDialog";
import { Settings } from "@/components/Settings";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useVault } from "@/stores/vault";
import { useSettings } from "@/stores/settings";
import { useImporter } from "@/stores/importer";

export default function App() {
  const loaded = useVault((s) => s.loaded);
  const hasProjects = useVault((s) => s.vault.projects.length > 0);
  const load = useVault((s) => s.load);
  const loadSettings = useSettings((s) => s.load);

  // Load settings + vault on boot. Re-load the vault when the window regains
  // focus, so edits made via the MCP server (which writes the file directly)
  // show up in the UI.
  useEffect(() => {
    void loadSettings();
    void load();
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [load, loadSettings]);

  // Escape leaves the current environment (back to the neutral home), unless an
  // overlay is open — those handle their own Escape.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const overlayOpen =
        useSettings.getState().open || useImporter.getState().open;
      if (overlayOpen) return;
      const { selectedEnvId, select } = useVault.getState();
      if (selectedEnvId) {
        e.preventDefault();
        select(null, null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex h-screen flex-col overflow-hidden bg-background text-foreground">
        <TopBar />

        {loaded && !hasProjects ? (
          <div className="min-h-0 flex-1">
            <StartScreen />
          </div>
        ) : (
          <div className="flex min-h-0 flex-1">
            <Sidebar />
            <Workspace />
          </div>
        )}

        <StatusBar />

        {/* Global overlays. */}
        <ImportDialog />
        <TextPromptDialog />
        <Settings />
      </div>
    </TooltipProvider>
  );
}
