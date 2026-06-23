import { FolderDown, Monitor, Moon, Plug, Sun } from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { LogoMark } from "@/components/Logo";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useTheme, toggleTheme } from "@/stores/theme";
import { useImporter } from "@/stores/importer";
import { useMcp } from "@/stores/mcp";

const IS_MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

export function TopBar() {
  const mode = useTheme((s) => s.mode);
  const importBusy = useImporter((s) => s.busy);
  const importStart = useImporter((s) => s.start);
  const openMcp = useMcp((s) => s.setOpen);

  const ThemeIcon = mode === "dark" ? Moon : mode === "light" ? Sun : Monitor;

  // Drag from the bar (except over controls); double-click maximizes.
  const isInteractive = (el: EventTarget | null) =>
    el instanceof Element && !!el.closest("button, a, input, [role='switch'], [data-no-drag]");
  const onMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0 || isInteractive(e.target)) return;
    getCurrentWindow().startDragging().catch(() => {});
  };
  const onDoubleClick = (e: React.MouseEvent) => {
    if (isInteractive(e.target)) return;
    getCurrentWindow().toggleMaximize().catch(() => {});
  };

  return (
    <header
      onMouseDown={onMouseDown}
      onDoubleClick={onDoubleClick}
      style={{ paddingTop: IS_MAC ? 42 : 12, paddingBottom: 12 }}
      className="tcn-glass relative flex select-none items-center gap-3 border-b border-ink-100/40 px-[18px] dark:border-white/[0.06]
        after:pointer-events-none after:absolute after:inset-x-0 after:-bottom-px after:h-px after:bg-gradient-to-r after:from-tucano-400/80 after:via-tucano-400/30 after:to-transparent"
    >
      {/* Brand — bare mark (no square), like the rest of the Tucano family. */}
      <LogoMark className="h-8 w-8 shrink-0" />
      <div className="shrink-0 text-[16px] leading-none">
        <span className="font-extrabold tracking-tight">Tucano</span>{" "}
        <span className="font-accent text-[17px] font-medium text-tucano-400">Env</span>
      </div>

      <div className="h-full flex-1" />

      {/* Import a folder's env sources into the vault. */}
      <button
        onClick={importStart}
        disabled={importBusy}
        className="tcn-accent tcn-accent-glow flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition disabled:opacity-60"
      >
        <FolderDown size={15} />
        Import from folder
      </button>

      {/* Connect an LLM via the built-in MCP server. */}
      <div className="flex shrink-0 items-center gap-0.5 rounded-xl bg-ink-50/50 p-0.5 ring-1 ring-inset ring-ink-100 dark:bg-white/[0.02] dark:ring-white/[0.07]">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={() => openMcp(true)}
              className="grid h-8 w-8 place-items-center rounded-lg opacity-75 transition hover:bg-ink-100/70 hover:opacity-100 dark:hover:bg-white/[0.06]"
            >
              <Plug size={15} />
            </button>
          </TooltipTrigger>
          <TooltipContent>Connect to your AI (MCP)</TooltipContent>
        </Tooltip>
      </div>

      {/* Theme toggle. */}
      <div className="flex shrink-0 items-center gap-0.5 rounded-xl bg-ink-50/50 p-0.5 ring-1 ring-inset ring-ink-100 dark:bg-white/[0.02] dark:ring-white/[0.07]">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={toggleTheme}
              className="grid h-8 w-8 place-items-center rounded-lg opacity-75 transition hover:bg-ink-100/70 hover:opacity-100 dark:hover:bg-white/[0.06]"
            >
              <ThemeIcon size={15} />
            </button>
          </TooltipTrigger>
          <TooltipContent className="capitalize">{mode}</TooltipContent>
        </Tooltip>
      </div>
    </header>
  );
}
