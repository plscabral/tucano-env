import { Boxes, Check, KeyRound, Layers, Loader2, Plug } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useVault, useSelection } from "@/stores/vault";
import { useT } from "@/lib/i18n";

const Divider = () => <span className="h-3.5 w-px bg-foreground/10 dark:bg-white/10" />;

export function StatusBar() {
  const t = useT();
  const projects = useVault((s) => s.vault.projects);
  const saving = useVault((s) => s.saving);
  const savedAt = useVault((s) => s.savedAt);
  const { env } = useSelection();

  const projectCount = projects.length;
  const envCount = projects.reduce((n, p) => n + p.environments.length, 0);

  return (
    <footer
      className="tcn-glass relative flex h-9 items-center gap-2.5 border-t border-ink-100/60 px-4 text-[11px] text-foreground/70 dark:border-white/[0.07] dark:text-ink-100
        before:pointer-events-none before:absolute before:inset-x-0 before:-top-px before:h-px before:bg-gradient-to-r before:from-transparent before:via-white/[0.08] before:to-transparent"
    >
      <span className="absolute left-1/2 flex -translate-x-1/2 select-none items-center gap-1.5 text-[11px] opacity-40">
        <span className="h-1 w-1 rounded-full bg-tucano-400/70" />
        {t("status.vault")}
      </span>

      <Tooltip>
        <TooltipTrigger asChild>
          <span className="flex h-6 cursor-default items-center gap-1.5 rounded-md px-1.5 transition hover:bg-ink-100/60 dark:hover:bg-white/[0.05]">
            <Boxes size={12} className="opacity-55" />
            <span className="mono font-semibold tabular-nums text-tucano-300">{projectCount}</span>
          </span>
        </TooltipTrigger>
        <TooltipContent side="top">{t("status.projects")}</TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger asChild>
          <span className="flex h-6 cursor-default items-center gap-1.5 rounded-md px-1.5 transition hover:bg-ink-100/60 dark:hover:bg-white/[0.05]">
            <Layers size={12} className="opacity-55" />
            <span className="mono tabular-nums">{envCount}</span>
          </span>
        </TooltipTrigger>
        <TooltipContent side="top">{t("status.environments")}</TooltipContent>
      </Tooltip>

      {env && (
        <>
          <Divider />
          <span className="flex items-center gap-1.5">
            <KeyRound size={12} className="opacity-55" />
            <span className="mono tabular-nums">
              {env.vars.length} {t("status.vars")}
            </span>
          </span>
          {env.targets.length > 0 && (
            <span className="flex items-center gap-1.5">
              <Plug size={12} className="opacity-55" />
              <span className="mono tabular-nums">
                {env.targets.length} {t("status.targets")}
              </span>
            </span>
          )}
        </>
      )}

      <div className="flex-1" />

      {saving ? (
        <span className="mono flex items-center gap-1.5 text-muted-foreground">
          <Loader2 size={12} className="animate-spin" /> {t("status.saving")}
        </span>
      ) : savedAt ? (
        <span className="mono flex items-center gap-1.5 text-muted-foreground/80">
          <Check size={12} className="text-tucano-300" /> {t("status.saved")}
        </span>
      ) : null}
    </footer>
  );
}
