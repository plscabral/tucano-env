import { create } from "zustand";

export type PromptReq = {
  title: string;
  label?: string;
  placeholder?: string;
  initial?: string;
  submitLabel?: string;
};

type PromptState = {
  req: PromptReq | null;
  resolve: ((v: string | null) => void) | null;
  ask: (req: PromptReq) => Promise<string | null>;
  submit: (value: string) => void;
  cancel: () => void;
};

/** Promise-based single-field text prompt (new project / env / rename). */
export const usePrompt = create<PromptState>((set, get) => ({
  req: null,
  resolve: null,
  ask(req) {
    return new Promise<string | null>((resolve) => {
      // Resolve any in-flight prompt as cancelled before opening a new one.
      get().resolve?.(null);
      set({ req, resolve });
    });
  },
  submit(value) {
    get().resolve?.(value);
    set({ req: null, resolve: null });
  },
  cancel() {
    get().resolve?.(null);
    set({ req: null, resolve: null });
  },
}));

export const askText = (req: PromptReq) => usePrompt.getState().ask(req);
