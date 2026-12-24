import { motion } from "framer-motion";
import {
  BatteryCharging,
  BookOpen,
  Calendar,
  ChevronLeft,
  Command,
  FileText,
  ListTodo,
  Moon,
  Radio,
  Sparkles,
  Sprout,
  Sun,
  Zap,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { BatterySwitcher, batteryMeta } from "../components/ui/BatterySwitcher";
import { Modal } from "../components/ui/Modal";
import { useAuth } from "../lib/auth-context";
import { db } from "../lib/db";
import { motionFor } from "../lib/motion";
import type { SyncStatus } from "../lib/types";
import { useTheme } from "../theme";
import { CommandPalette, type WorkspaceView } from "./CommandPalette";
import { GentleBoost } from "./GentleBoost";
import { LoFiRadio } from "./LoFiRadio";
import { PortabilityModal } from "./PortabilityModal";
import { TodayView } from "./TodayView";
import { CalendarView } from "./CalendarView";
import { JournalView } from "./JournalView";
import { NotesView } from "./NotesView";

const railItems: { id: WorkspaceView; label: string; icon: React.ComponentType<{ size?: number; className?: string }> }[] = [
  { id: "today", label: "Today", icon: ListTodo },
  { id: "notes", label: "Notes", icon: FileText },
  { id: "calendar", label: "Calendar", icon: Calendar },
  { id: "journal", label: "Journal", icon: BookOpen },
];

export function Workspace(): JSX.Element {
  const { battery, theme, toggleTheme } = useTheme();
  const m = motionFor(battery);
  const [view, setView] = useState<WorkspaceView>("today");
  const [railOpen, setRailOpen] = useState(true);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [radioOpen, setRadioOpen] = useState(false);
  const [boostOpen, setBoostOpen] = useState(false);
  const [portabilityOpen, setPortabilityOpen] = useState(false);
  const [batteryModalOpen, setBatteryModalOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const { user, status } = useAuth();
  const progress = useLiveQuery(() => db.userProgress.get("local"), []) ?? null;

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const openView = (v: WorkspaceView) => {
    setView(v);
    setRailOpen(true);
  };

  const calmFocus = () => {
    void (async () => {
      const tasks = await db.tasks.toArray();
      const open = tasks.filter((t) => !t.done).slice(0, 3);
      await Promise.all(
        tasks.map((t) => db.tasks.update(t.id, { topThree: open.some((o) => o.id === t.id) })),
      );
      openView("today");
      showToast("Top 3 set — everything else can wait.");
    })();
  };

  const windDown = () => {
    void (async () => {
      const tasks = await db.tasks.where("done").equals(1).toArray();
      showToast(
        tasks.length
          ? `${tasks.length} thing${tasks.length > 1 ? "s" : ""} done today. Rest is productive too.`
          : "Nothing finished today — and that's allowed. Rest is productive too.",
      );
      setRadioOpen(true);
    })();
  };

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const typing = target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((p) => !p);
        return;
      }
      if (typing) return;
      if (e.key === "[") {
        e.preventDefault();
        setRailOpen((r) => !r);
      } else if (e.key === "n" && view === "today") {
        window.dispatchEvent(new CustomEvent("epact-focus-task-input"));
      } else if (e.key === "m") {
        setRadioOpen((r) => !r);
      } else if (e.key === "q") {
        setBoostOpen(true);
      } else if (e.key === "d") {
        toggleTheme();
      } else if (e.key === "?") {
        setShortcutsOpen(true);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [view, toggleTheme]);

  const statusLabel: Record<SyncStatus, string> = {
    local: "Saved locally",
    synced: "Synced to cloud",
    syncing: "Syncing…",
    error: "Sync paused",
  };

  return (
    <div className="relative min-h-screen">
      <div aria-hidden className="pointer-events-none fixed inset-0 ambient-glow" />

      <div className="relative flex min-h-screen">
        <AnimatePresence initial={false}>
          {railOpen && (
            <motion.aside
              initial={{ x: -40, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -40, opacity: 0 }}
              transition={m.transition}
              className="glass sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between border-r p-5 sm:flex"
            >
              <div>
                <div className="mb-8 flex items-center justify-between">
                  <Link to="/" className="flex items-center gap-2">
                    <Sprout size={20} className="text-[color:var(--sage)]" />
                    <span className="font-serif text-xl">Epact</span>
                  </Link>
                  <button
                    onClick={() => setRailOpen(false)}
                    className="rounded-full p-1.5 text-[color:var(--stone)] hover:bg-[color:var(--ambient)]"
                    title="Collapse rail ( [ )"
                  >
                    <ChevronLeft size={15} />
                  </button>
                </div>

                <nav className="space-y-1">
                  {railItems.map((item) => {
                    const active = view === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => setView(item.id)}
                        className={`relative flex w-full items-center gap-3 rounded-squircle px-4 py-2.5 text-sm ${
                          active ? "font-medium" : "text-[color:var(--stone)] hover:bg-[color:var(--ambient)]"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="rail-active"
                            className="absolute inset-0 rounded-squircle bg-[color:var(--ambient)]"
                            transition={m.transition}
                          />
                        )}
                        <item.icon size={16} className={`relative ${active ? "text-[color:var(--sage)]" : ""}`} />
                        <span className="relative">{item.label}</span>
                      </button>
                    );
                  })}
                </nav>

                <div className="mt-8">
                  <p className="mb-2 px-4 font-mono text-[10px] uppercase tracking-widest text-[color:var(--stone)]">
                    Battery
                  </p>
                  <BatterySwitcher compact />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-2 rounded-squircle hairline px-4 py-3">
                  <Sprout size={16} className="text-[color:var(--sage)]" />
                  <div className="flex-1">
                    <p className="text-xs font-medium">{progress?.xp ?? 0} XP · garden</p>
                    <p className="font-mono text-[10px] text-[color:var(--stone)]">
                      {progress?.streak ?? 0} day{((progress?.streak ?? 0) === 1) ? "" : "s"} tended
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setPaletteOpen(true)}
                  className="flex w-full items-center gap-3 rounded-squircle hairline px-4 py-2.5 text-sm text-[color:var(--stone)] hover:bg-[color:var(--ambient)]"
                >
                  <Command size={15} /> Search
                  <kbd className="ml-auto font-mono text-[10px]">⌘K</kbd>
                </button>
                <div className="flex items-center justify-between px-1">
                  <span className="font-mono text-[10px] text-[color:var(--stone)]">
                    {statusLabel[status]}
                  </span>
                  <button
                    onClick={toggleTheme}
                    className="rounded-full p-2 text-[color:var(--stone)] hover:bg-[color:var(--ambient)]"
                    title="Toggle theme (D)"
                  >
                    {theme === "alabaster" ? <Moon size={14} /> : <Sun size={14} />}
                  </button>
                </div>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        {!railOpen && (
          <motion.button
            layout
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            onClick={() => setRailOpen(true)}
            className="glass fixed left-4 top-4 z-40 flex flex-col items-center gap-2 rounded-full hairline px-3 py-4 shadow-dock dark:shadow-dock-dark"
            title="Expand rail ( [ )"
          >
            {railItems.map((item) => (
              <span
                key={item.id}
                className={view === item.id ? "text-[color:var(--sage)]" : "text-[color:var(--stone)]"}
              >
                <item.icon size={16} />
              </span>
            ))}
            <span className="my-1 h-px w-4 bg-[color:var(--hairline)]" />
            <span className="text-[color:var(--sage)]">
              <Sprout size={16} />
            </span>
            <span
              className="text-[color:var(--stone)]"
              onClick={(e) => {
                e.stopPropagation();
                setPaletteOpen(true);
              }}
            >
              <Command size={16} />
            </span>
          </motion.button>
        )}

        <main className="flex-1 pb-40">
          {view === "today" && <TodayView />}
          {view === "notes" && <NotesView />}
          {view === "calendar" && <CalendarView />}
          {view === "journal" && <JournalView />}
        </main>
      </div>

      <motion.nav
        initial={{ y: 80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={m.transition}
        className="glass fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full hairline px-3 py-2 shadow-dock dark:shadow-dock-dark"
      >
        {railItems.map((item) => (
          <DockButton
            key={item.id}
            active={view === item.id}
            onClick={() => setView(item.id)}
            label={item.label}
          >
            <item.icon size={17} />
          </DockButton>
        ))}
        <span className="mx-2 h-5 w-px bg-[color:var(--hairline)]" />
        <DockButton active={radioOpen} onClick={() => setRadioOpen(true)} label="Lo-Fi Radio (M)">
          <Radio size={17} />
        </DockButton>
        <DockButton active={false} onClick={() => setBoostOpen(true)} label="Gentle Boost (Q)">
          <Zap size={17} />
        </DockButton>
        <DockButton active={false} onClick={() => setShortcutsOpen(true)} label="Shortcuts (?)">
          <Sparkles size={17} />
        </DockButton>
        <span className="mx-2 h-5 w-px bg-[color:var(--hairline)]" />
        <DockButton active={false} onClick={() => setBatteryModalOpen(true)} label={batteryMeta[battery].label}>
          <BatteryCharging size={17} />
        </DockButton>
        <DockButton active={paletteOpen} onClick={() => setPaletteOpen(true)} label="Search (⌘K)">
          <Command size={17} />
        </DockButton>
      </motion.nav>

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={m.transition}
            className="glass fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full hairline px-5 py-2.5 text-sm shadow-lift dark:shadow-lift-dark"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onOpenView={openView}
        onOpenRadio={() => setRadioOpen(true)}
        onOpenBoost={() => setBoostOpen(true)}
        onOpenPortability={() => setPortabilityOpen(true)}
        onCalmFocus={calmFocus}
        onWindDown={windDown}
      />
      <LoFiRadio open={radioOpen} onClose={() => setRadioOpen(false)} />
      <GentleBoost open={boostOpen} onClose={() => setBoostOpen(false)} />
      <PortabilityModal open={portabilityOpen} onClose={() => setPortabilityOpen(false)} />
      <Modal open={batteryModalOpen} onClose={() => setBatteryModalOpen(false)}>
        <h2 className="mb-2 font-serif text-2xl">How do you want to move today?</h2>
        <p className="mb-6 text-sm text-[color:var(--stone)]">
          Your battery mode tunes every animation, sound and suggestion in Epact.
        </p>
        <BatterySwitcher />
      </Modal>
      <Modal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)}>
        <h2 className="mb-6 font-serif text-2xl">Keyboard shortcuts</h2>
        <div className="space-y-3 text-sm">
          {[
            ["⌘/Ctrl + K", "Command palette"],
            ["[", "Collapse / expand rail"],
            ["N", "New task (Today)"],
            ["M", "Lo-fi radio"],
            ["Q", "Gentle boost"],
            ["D", "Toggle theme"],
            ["?", "This panel"],
          ].map(([k, v]) => (
            <div key={k} className="flex items-center justify-between">
              <span className="text-[color:var(--stone)]">{v}</span>
              <kbd className="rounded hairline px-2 py-1 font-mono text-xs">{k}</kbd>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}

function DockButton({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}): JSX.Element {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`relative flex items-center justify-center rounded-full p-3 transition-colors ${
        active ? "text-[color:var(--sage)]" : "text-[color:var(--stone)] hover:text-[color:var(--ink)]"
      }`}
    >
      {active && (
        <motion.span
          layoutId="dock-active"
          className="absolute inset-0 rounded-full bg-[color:var(--ambient)]"
          transition={{ type: "spring", stiffness: 320, damping: 28 }}
        />
      )}
      <span className="relative">{children}</span>
    </button>
  );
}
