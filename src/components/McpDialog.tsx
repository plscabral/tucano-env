import { Check, Plug, RefreshCw } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useMcp } from "@/stores/mcp";
import { cn } from "@/lib/utils";

/**
 * Settings panel to register tucano-env's built-in MCP server into the user's
 * AI clients — so they can create/edit/sync the whole vault by conversation.
 * The server is this app's own binary in `mcp-stdio` mode (no Node, no token).
 */
export function McpDialog() {
  const open = useMcp((s) => s.open);
  const setOpen = useMcp((s) => s.setOpen);
  const busy = useMcp((s) => s.busy);
  const clients = useMcp((s) => s.clients);
  const toggle = useMcp((s) => s.toggle);
  const refresh = useMcp((s) => s.refresh);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plug className="h-4 w-4 text-tucano-400" />
            Connect to your AI
          </DialogTitle>
          <DialogDescription>
            Register tucano-env's built-in MCP server so an assistant can create, edit and sync your
            whole vault by chatting. Restart the client after toggling.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-1 flex flex-col gap-1.5">
          {clients.map((c) => (
            <div
              key={c.id}
              className="flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-sm font-medium">
                  {c.label}
                  {c.installed && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-tucano-400/10 px-1.5 py-0.5 text-[10px] font-semibold text-tucano-300">
                      <Check className="h-2.5 w-2.5" /> installed
                    </span>
                  )}
                </div>
                <div className="mono truncate text-[10px] text-muted-foreground" title={c.path}>
                  {c.path}
                </div>
              </div>
              <Switch
                checked={c.installed}
                disabled={busy}
                onCheckedChange={(v) => void toggle(c.id, v)}
              />
            </div>
          ))}
          {clients.length === 0 && (
            <p className="px-1 py-6 text-center text-sm text-muted-foreground">
              {busy ? "Scanning clients…" : "No supported MCP clients found."}
            </p>
          )}
        </div>

        <button
          onClick={() => void refresh()}
          disabled={busy}
          className="mt-1 inline-flex items-center gap-1.5 self-start text-xs text-muted-foreground transition hover:text-foreground disabled:opacity-50"
        >
          <RefreshCw className={cn("h-3 w-3", busy && "animate-spin")} /> Refresh
        </button>
      </DialogContent>
    </Dialog>
  );
}
