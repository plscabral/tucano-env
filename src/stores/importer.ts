import { create } from "zustand";
import { ipc } from "@/lib/ipc";
import type { DetectedSource } from "@/lib/types";

type ImporterState = {
  open: boolean;
  busy: boolean;
  folder: string | null;
  sources: DetectedSource[];
  /** Pick a folder, scan it for sources, and open the import dialog. */
  start: () => Promise<void>;
  /** Open the dialog for an already-known folder (e.g. a project's path). */
  openFor: (folder: string) => Promise<void>;
  close: () => void;
};

export const useImporter = create<ImporterState>((set) => ({
  open: false,
  busy: false,
  folder: null,
  sources: [],

  async start() {
    const folder = await ipc.pickFolder();
    if (!folder) return;
    await useImporter.getState().openFor(folder);
  },

  async openFor(folder) {
    set({ open: true, busy: true, folder, sources: [] });
    try {
      const sources = await ipc.detectSources(folder);
      set({ sources, busy: false });
    } catch {
      set({ sources: [], busy: false });
    }
  },

  close() {
    set({ open: false, busy: false, folder: null, sources: [] });
  },
}));
