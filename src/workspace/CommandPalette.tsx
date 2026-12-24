import { motion } from "framer-motion";
import {
  BookOpen,
  Calendar,
  Check,
  Command,
  FileText,
  ListTodo,
  LogIn,
  LogOut,
  Moon,
  Radio,
  Search,
  Sparkles,
  Sun,
  Upload,
  Wind,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Modal } from "../components/ui/Modal";
import { motionFor } from "../lib/motion";
import type { Note } from "../lib/types";
import { useTheme } from "../theme";
import { useAuth } from "../lib/auth-context";
import { db } from "../lib/db";
import { useLiveQuery } from "dexie-react-hooks";

export type WorkspaceView = "today" | "notes" | "calendar" | "journal";

export type PaletteAction = {
  id: string;
  label: string;
  hint: string;
  icon: React.ComponentType<{ size?: number | string; className?: string }>;
  run: () => void;
};

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onOpenView: (v: WorkspaceView) => void;
  onOpenRadio: () => void;
  onOpenBoost: () => void;
  onOpenPortability: () => void;
  onCalmFocus: () => void;
  onWindDown: () => void;
}

export function CommandPalette(props: CommandPaletteProps): JSX.Element {
  const { open, onClose, onOpenView, onOpenRadio, onOpenBoost, onOpenPortability, onCalmFocus, onWindDown } = props;
  const { battery } = useTheme();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const notes = useLiveQuery(() => db.notes.toArray(), []) ?? [];

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelected(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const actions: PaletteAction[] = useMemo(() => {
    const base: PaletteAction[] = [
      { id: "view-today", label: "Go to Today", hint: "view", icon: ListTodo, run: () => onOpenView("today") },
      { id: "view-notes", label: "Go to Notes", hint: "view", icon: FileText, run: () => onOpenView("notes") },
      { id: "view-calendar", label: "Go to Calendar", hint: "view", icon: Calendar, run: () => onOpenView("calendar") },
      { id: "view-journal", label: "Go to Journal", hint: "view", icon: BookOpen, run: () => onOpenView("journal") },
      { id: "act-calm", label: "Calm Focus Top 3", hint: "action", icon: Sparkles, run: onCalmFocus },
      { id: "act-wind", label: "Gentle Wind-Down", hint: "action", icon: Wind, run: onWindDown },
      { id: "act-radio", label: "Lo-Fi Radio", hint: "ambient", icon: Radio, run: onOpenRadio },
      { id: "act-boost", label: "Gentle Boost", hint: "ambient", icon: Zap, run: onOpenBoost },
      { id: "act-export", label: "Sync & Export", hint: "data", icon: Upload, run: onOpenPortability },
    ];
    const noteActions: PaletteAction[] = notes.map((n: Note) => ({
      id: `note-${n.id}`,
      label: n.title || "Untitled",
      hint: "note",
      icon: FileText,
      run: () => {
        onOpenView("notes");
        setTimeout(() => window.dispatchEvent(new CustomEvent("epact-open-note", { detail: n.id })), 50);
      },
    }));
    const auth: PaletteAction[] = user
      ? [{ id: "auth-out", label: "Sign Out", hint: "account", icon: LogOut, run: () => void signOut() }]
      : [{ id: "auth-in", label: "Sign In", hint: "account", icon: LogIn, run: () => navigate("/") }];
    return [...base, ...noteActions, ...auth];
  }, [notes, user, onOpenView, onOpenRadio, onOpenBoost, onOpenPortability, onCalmFocus, onWindDown, signOut, navigate]);

  const filtered = useMemo(() => {
    if (!query.trim()) return actions.slice(0, 9);
    const q = query.toLowerCase();
    const terms = q.split(/\s+/);
    return actions
      .filter((a) => terms.every((t) => a.label.toLowerCase().includes(t)))
      .slice(0, 9);
  }, [actions, query]);

  useEffect(() => setSelected(0), [query]);

  const runAt = (i: number) => {
    const item = filtered[i];
    if (!item) return;
    item.run();
    onClose();
  };

  const m = motionFor(battery);

  return (
    <Modal open={open} onClose={onClose} wide={false}>
      <div className="-m-2">
        <div className="flex items-center gap-3 border-b px-4 pb-3">
          <Search size={16} className="text-[color:var(--stone)]" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelected((s) => Math.min(s + 1, filtered.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelected((s) => Math.max(s - 1, 0));
              } else if (e.key === "Enter") {
                runAt(selected);
              }
            }}
            placeholder="Search notes, tasks, actions…"
            className="w-full bg-transparent text-base placeholder:text-[color:var(--stone)]"
          />
          <kbd className="rounded hairline px-1.5 py-0.5 font-mono text-[10px] text-[color:var(--stone)]">
            ESC
          </kbd>
        </div>
        <div className="py-2">
          {filtered.length === 0 && (
            <p className="px-4 py-6 text-sm text-[color:var(--stone)]">
              Nothing found for "{query}".
            </p>
          )}
          {filtered.map((a, i) => (
            <button
              key={a.id}
              onClick={() => runAt(i)}
              onMouseEnter={() => setSelected(i)}
              className={`relative flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm ${
                i === selected ? "" : ""
              }`}
            >
              {i === selected && (
                <motion.span
                  layoutId="palette-cursor"
                  className="absolute inset-x-2 inset-y-0 rounded-lg bg-[color:var(--ambient)]"
                  transition={m.transition}
                />
              )}
              <a.icon size={15} className="relative text-[color:var(--sage)]" />
              <span className="relative flex-1">{a.label}</span>
              <span className="relative font-mono text-[10px] uppercase tracking-wider text-[color:var(--stone)]">
                {a.hint}
              </span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 border-t px-4 py-2.5 font-mono text-[10px] text-[color:var(--stone)]">
          <span className="flex items-center gap-1"><Command size={10} /> K palette</span>
          <span>↑↓ navigate</span>
          <span>↵ open</span>
        </div>
      </div>
    </Modal>
  );
}

export function DockIcon({ name }: { name: string }): JSX.Element | null {
  switch (name) {
    case "today": return <ListTodo size={17} />;
    case "notes": return <FileText size={17} />;
    case "calendar": return <Calendar size={17} />;
    case "journal": return <BookOpen size={17} />;
    default: return null;
  }
}

export { Check, Moon, Sun };
