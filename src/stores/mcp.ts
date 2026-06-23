import { create } from "zustand";
import { ipc } from "@/lib/ipc";
import type { McpClientId, McpClientStatus } from "@/lib/types";

type McpState = {
  open: boolean;
  busy: boolean;
  clients: McpClientStatus[];
  setOpen: (open: boolean) => void;
  refresh: () => Promise<void>;
  toggle: (id: McpClientId, install: boolean) => Promise<void>;
};

/** Drives the MCP settings dialog: which clients have the embedded server. */
export const useMcp = create<McpState>((set, get) => ({
  open: false,
  busy: false,
  clients: [],

  setOpen(open) {
    set({ open });
    if (open) void get().refresh();
  },

  async refresh() {
    set({ busy: true });
    try {
      set({ clients: await ipc.mcpClients(), busy: false });
    } catch {
      set({ busy: false });
    }
  },

  async toggle(id, install) {
    set({ busy: true });
    try {
      if (install) await ipc.mcpInstall(id);
      else await ipc.mcpUninstall(id);
    } finally {
      await get().refresh();
    }
  },
}));
