import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePrompt } from "@/stores/prompt";

/** Renders the single in-flight text prompt (driven by usePrompt.ask). */
export function TextPromptDialog() {
  const req = usePrompt((s) => s.req);
  const submit = usePrompt((s) => s.submit);
  const cancel = usePrompt((s) => s.cancel);
  const [value, setValue] = useState("");

  useEffect(() => {
    if (req) setValue(req.initial ?? "");
  }, [req]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = value.trim();
    if (v) submit(v);
  };

  return (
    <Dialog open={!!req} onOpenChange={(o) => !o && cancel()}>
      <DialogContent className="sm:max-w-sm">
        <form onSubmit={onSubmit}>
          <DialogHeader>
            <DialogTitle>{req?.title}</DialogTitle>
          </DialogHeader>
          <div className="py-3">
            {req?.label && (
              <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                {req.label}
              </label>
            )}
            <Input
              autoFocus
              value={value}
              placeholder={req?.placeholder}
              onChange={(e) => setValue(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" size="sm" onClick={cancel}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={!value.trim()}>
              {req?.submitLabel ?? "OK"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
