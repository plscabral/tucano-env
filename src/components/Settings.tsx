import { useEffect, useState } from "react";
import {
  ChevronDown,
  Check,
  Monitor,
  Moon,
  Palette,
  Plug,
  RefreshCw,
  Sun,
  X,
} from "lucide-react";
import { useSettings } from "@/stores/settings";
import { useTheme, setTheme, type ThemeMode } from "@/stores/theme";
import { useMcp } from "@/stores/mcp";
import { useI18n, useT } from "@/lib/i18n";
import { ipc } from "@/lib/ipc";
import { LogoMark } from "@/components/Logo";
import type { Language } from "@/lib/types";
import { cn } from "@/lib/utils";

const REPO = "https://github.com/plscabral/tucano-env";
const RELEASES = `${REPO}/releases`;

const LOCALES: { id: Language; flag: string; label: string }[] = [
  { id: "en", flag: "🇺🇸", label: "English" },
  { id: "pt", flag: "🇧🇷", label: "Português (BR)" },
  { id: "es", flag: "🇪🇸", label: "Español" },
];

type TabId = "appearance" | "mcp" | "about";

export function Settings() {
  const t = useT();
  const open = useSettings((s) => s.open);
  const setOpen = useSettings((s) => s.setOpen);
  const [tab, setTab] = useState<TabId>("appearance");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, setOpen]);

  if (!open) return null;

  const NAV: { label: string; items: { id: TabId; icon: React.ReactNode; label: string }[] }[] = [
    {
      label: t("set.group.general"),
      items: [{ id: "appearance", icon: <Palette size={14} />, label: t("set.appearance") }],
    },
    {
      label: t("set.group.integrations"),
      items: [{ id: "mcp", icon: <Plug size={14} />, label: t("set.mcp") }],
    },
    {
      label: t("set.group.about"),
      items: [{ id: "about", icon: <RefreshCw size={14} />, label: t("set.about") }],
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/50 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="flex h-[600px] max-h-[88vh] w-[860px] max-w-[94vw] flex-col overflow-hidden rounded-2xl border border-border bg-[var(--tcn-canvas)] text-foreground shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative shrink-0 overflow-hidden border-b border-border">
          <div className="tcn-grid pointer-events-none absolute inset-0 opacity-50" />
          <div className="tcn-glow-radial pointer-events-none absolute inset-0" />
          <div className="relative flex h-16 items-center justify-between px-5">
            <div className="flex items-center gap-3">
              <div className="tcn-sheen grid h-9 w-9 place-items-center rounded-xl shadow-soft ring-1 ring-inset ring-ink-200/50 dark:ring-white/10">
                <LogoMark className="h-5 w-5" />
              </div>
              <div className="leading-none">
                <div className="text-base font-bold tracking-tight">{t("set.title")}</div>
                <div className="mt-1.5 text-[11px] opacity-50">
                  Tucano <span className="font-accent">Env</span>
                </div>
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="grid h-8 w-8 place-items-center rounded-lg opacity-70 transition hover:bg-accent hover:opacity-100"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1">
          <nav className="flex w-52 shrink-0 flex-col gap-4 overflow-auto border-r border-border px-2 py-3 scroll-thin">
            {NAV.map((g) => (
              <div key={g.label} className="flex flex-col gap-0.5">
                <div className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-[0.12em] opacity-40">
                  {g.label}
                </div>
                {g.items.map((it) => (
                  <button
                    key={it.id}
                    onClick={() => setTab(it.id)}
                    className={cn(
                      "flex h-9 w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs transition",
                      tab === it.id
                        ? "tcn-accent-soft font-semibold text-tucano-700 ring-1 ring-inset ring-tucano-400/25 dark:text-tucano-300"
                        : "opacity-75 hover:bg-accent hover:opacity-100",
                    )}
                  >
                    <span className={tab === it.id ? "" : "opacity-80"}>{it.icon}</span>
                    <span className="truncate">{it.label}</span>
                  </button>
                ))}
              </div>
            ))}
          </nav>

          <div className="min-w-0 flex-1 overflow-auto scroll-thin">
            {tab === "appearance" && <AppearanceTab />}
            {tab === "mcp" && <McpTab />}
            {tab === "about" && <AboutTab />}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function Section({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-border/60 px-5 py-4 last:border-0">
      <div className="flex items-center gap-2 text-tucano-400">
        {icon}
        <span className="text-xs font-semibold uppercase tracking-wider">{title}</span>
      </div>
      {children}
    </div>
  );
}

function Row({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="min-w-0 flex-1">
        <div className="text-sm">{title}</div>
        {hint && <div className="mt-0.5 text-xs leading-relaxed opacity-60">{hint}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors",
        checked ? "bg-tucano-400" : "bg-muted",
      )}
    >
      <span
        className={cn(
          "inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform",
          checked ? "translate-x-[22px]" : "translate-x-0.5",
        )}
      />
    </button>
  );
}

// ── Tabs ─────────────────────────────────────────────────────────────────────

function AppearanceTab() {
  const t = useT();
  const mode = useTheme((s) => s.mode);
  const lang = useI18n((s) => s.lang);
  const reopenLast = useSettings((s) => s.settings.reopenLast);
  const update = useSettings((s) => s.update);

  const ThemeOpt = ({ m, icon, label }: { m: ThemeMode; icon: React.ReactNode; label: string }) => (
    <button
      onClick={() => setTheme(m)}
      className={cn(
        "flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg text-xs transition",
        mode === m ? "bg-background text-tucano-400 shadow-sm" : "opacity-70 hover:opacity-100",
      )}
    >
      {icon} {label}
    </button>
  );

  return (
    <Section icon={<Sun size={14} />} title={t("set.appearance")}>
      <Row title={t("set.theme")}>
        <div className="flex w-[320px] gap-1 rounded-xl bg-muted p-1">
          <ThemeOpt m="light" icon={<Sun size={13} />} label={t("set.themeLight")} />
          <ThemeOpt m="dark" icon={<Moon size={13} />} label={t("set.themeDark")} />
          <ThemeOpt m="system" icon={<Monitor size={13} />} label={t("set.themeSystem")} />
        </div>
      </Row>
      <Row title={t("set.language")}>
        <div className="relative w-[320px]">
          <select
            value={lang}
            onChange={(e) => update({ language: e.currentTarget.value as Language })}
            className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-input bg-muted pl-3.5 pr-9 text-xs outline-none transition hover:border-tucano-400/60 focus:border-tucano-400"
          >
            {LOCALES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.flag}  {l.label}
              </option>
            ))}
          </select>
          <ChevronDown
            size={13}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 opacity-60"
          />
        </div>
      </Row>
      <Row title={t("set.startup")} hint={t("set.startupHint")}>
        <Toggle checked={reopenLast} onChange={(v) => update({ reopenLast: v })} />
      </Row>
    </Section>
  );
}

function McpTab() {
  const t = useT();
  const busy = useMcp((s) => s.busy);
  const clients = useMcp((s) => s.clients);
  const toggle = useMcp((s) => s.toggle);
  const refresh = useMcp((s) => s.refresh);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <Section icon={<Plug size={14} />} title={t("set.mcp.title")}>
      <p className="text-xs leading-relaxed opacity-70">{t("set.mcp.hint")}</p>
      <div className="flex flex-col gap-2">
        {clients.map((c) => (
          <div key={c.id} className="flex items-center gap-3 rounded-xl border border-border p-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-sm font-medium">
                {c.label}
                {c.installed && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-tucano-400/40 bg-tucano-400/15 px-1.5 py-0.5 text-[10px] text-tucano-300">
                    <Check size={10} /> {t("set.mcp.installed")}
                  </span>
                )}
              </div>
              <div className="mono truncate text-[11px] opacity-60" title={c.path}>
                {c.path}
              </div>
            </div>
            <Toggle checked={c.installed} onChange={(v) => void toggle(c.id, v)} />
          </div>
        ))}
        {clients.length === 0 && (
          <p className="px-1 py-6 text-center text-sm opacity-60">
            {busy ? "…" : t("set.mcp.empty")}
          </p>
        )}
      </div>
      <button
        onClick={() => void refresh()}
        disabled={busy}
        className="flex h-8 items-center gap-1.5 self-start rounded-lg border border-input px-3 text-xs transition hover:border-tucano-400/60 disabled:opacity-50"
      >
        <RefreshCw className={cn("h-3 w-3", busy && "animate-spin")} /> {t("set.mcp.refresh")}
      </button>
    </Section>
  );
}

function AboutTab() {
  const t = useT();
  const [version, setVersion] = useState("");

  useEffect(() => {
    ipc.appVersion().then(setVersion).catch(() => {});
  }, []);

  return (
    <Section icon={<RefreshCw size={14} />} title={t("set.about")}>
      {/* Updates */}
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="opacity-70">{t("set.currentVersion")}</span>
        <span className="mono">{version || "—"}</span>
      </div>
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="opacity-70">{t("set.updateStatus")}</span>
        <span className="flex items-center gap-1.5 text-tucano-400">
          <Check size={13} /> {t("set.upToDate")}
        </span>
      </div>
      <button
        onClick={() => void ipc.openExternal(RELEASES)}
        className="flex h-8 items-center gap-1.5 self-start rounded-lg bg-muted px-3 text-xs transition hover:bg-accent"
      >
        <RefreshCw size={13} /> {t("set.checkUpdates")}
      </button>

      {/* About */}
      <div className="mt-2 flex items-center gap-3 border-t border-border/60 pt-4">
        <LogoMark className="h-11 w-11" />
        <div>
          <div className="text-lg font-bold tracking-tight">
            Tucano <span className="font-accent font-medium text-tucano-400">Env</span>
          </div>
          <div className="mono text-[11px] opacity-60">v{version || "—"}</div>
        </div>
      </div>
      <p className="max-w-md text-xs leading-relaxed opacity-70">{t("set.about.desc")}</p>
      <div className="flex flex-col gap-2 pt-1 text-sm">
        <div className="flex items-center justify-between gap-3">
          <span className="opacity-70">{t("set.license")}</span>
          <span className="mono">MIT</span>
        </div>
        <button
          onClick={() => void ipc.openExternal(REPO)}
          className="flex items-center justify-between gap-3 text-left transition hover:text-tucano-400"
        >
          <span className="opacity-70">{t("set.repo")}</span>
          <span className="mono truncate text-[11px]">github.com/plscabral/tucano-env</span>
        </button>
      </div>
    </Section>
  );
}
