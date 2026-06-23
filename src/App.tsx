import { useEffect } from "react";
import { TopBar } from "@/components/TopBar";
import { Sidebar } from "@/components/Sidebar";
import { Workspace } from "@/components/Workspace";
import { StatusBar } from "@/components/StatusBar";
import { StartScreen } from "@/components/StartScreen";
import { ImportDialog } from "@/components/ImportDialog";
import { TextPromptDialog } from "@/components/TextPromptDialog";
import { McpDialog } from "@/components/McpDialog";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useVault } from "@/stores/vault";

export default function App() {
  const loaded = useVault((s) => s.loaded);
  const hasProjects = useVault((s) => s.vault.projects.length > 0);
  const load = useVault((s) => s.load);

  // Load the vault on boot. Also re-load when the window regains focus, so
  // edits made via the MCP server (which writes the file directly) show up.
  useEffect(() => {
    void load();
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [load]);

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
        <McpDialog />
      </div>
    </TooltipProvider>
  );
}
