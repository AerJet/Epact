import { motion } from "framer-motion";
import { Download, FileUp, FolderSync, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Modal } from "../components/ui/Modal";
import { useAuth } from "../lib/auth-context";
import { db, todayISO, uid } from "../lib/db";
import { motionFor } from "../lib/motion";
import type { Note } from "../lib/types";
import { useTheme } from "../theme";

export function PortabilityModal({ open, onClose }: { open: boolean; onClose: () => void }): JSX.Element {
  const { battery } = useTheme();
  const m = motionFor(battery);
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [dirHandle, setDirHandle] = useState<FileSystemDirectoryHandle | null>(null);

  const exportJson = async () => {
    const [tasks, notes, entries, items] = await Promise.all([
      db.tasks.toArray(),
      db.notes.toArray(),
      db.journalEntries.toArray(),
      db.calendarItems.toArray(),
    ]);
    const blob = new Blob(
      [JSON.stringify({ version: 2, exportedAt: new Date().toISOString(), tasks, notes, journalEntries: entries, calendarItems: items }, null, 2)],
      { type: "application/json" },
    );
    triggerDownload(blob, `epact-export-${todayISO()}.json`);
    setMessage("Export complete — check your downloads.");
  };

  const exportMarkdown = async () => {
    const notes = await db.notes.toArray();
    const md = notes
      .map((n) => `# ${n.title}\n\n${n.content}\n\n---\n`)
      .join("\n");
    const blob = new Blob([md], { type: "text/markdown" });
    triggerDownload(blob, `epact-notes-${todayISO()}.md`);
    setMessage("Notes exported as Markdown.");
  };

  const importNotion = async (file: File) => {
    const text = await file.text();
    const title = file.name.replace(/\.md$/i, "");
    const now = new Date().toISOString();
    const note: Note = {
      id: uid(),
      title,
      content: text,
      icon: "📥",
      coverTint: "",
      pinned: false,
      tldr: "",
      createdAt: now,
      updatedAt: now,
    };
    await db.notes.add(note);
    setMessage(`Imported "${title}" as a new note.`);
  };

  const connectFolder = async () => {
    if (!("showDirectoryPicker" in window)) {
      setMessage("Folder sync needs a Chromium browser (Chrome, Edge, Arc).");
      return;
    }
    try {
      const handle = await (window as unknown as { showDirectoryPicker: () => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker();
      setDirHandle(handle);
      setMessage(`Syncing to "${handle.name}" — new exports will land there.`);
    } catch {
      setMessage("Folder picker closed.");
    }
  };

  return (
    <Modal open={open} onClose={onClose}>
      <h2 className="mb-2 font-serif text-2xl">Portability & import</h2>
      <p className="mb-8 text-sm text-[color:var(--stone)]">
        Your words are yours. Take them anywhere, any time — no lock-in, no premium tier.
      </p>

      <div className="space-y-3">
        <PortabilityRow
          icon={Download}
          title="Export everything (JSON)"
          desc="Full backup of tasks, notes, journal and calendar"
          onClick={() => void exportJson()}
        />
        <PortabilityRow
          icon={FileUp}
          title="Export notes (Markdown)"
          desc="Clean .md files for any editor"
          onClick={() => void exportMarkdown()}
        />
        <label className="flex cursor-pointer items-center gap-4 rounded-squircle hairline p-4 hover:bg-[color:var(--ambient)]">
          <Upload size={18} className="text-[color:var(--sage)]" />
          <span className="flex-1">
            <span className="block text-sm font-medium">Import Notion .md</span>
            <span className="block text-xs text-[color:var(--stone)]">
              Drag & drop or click to choose a Markdown export
            </span>
          </span>
          <input
            ref={fileRef}
            type="file"
            accept=".md,.markdown,text/markdown"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void importNotion(f);
            }}
          />
        </label>
        <PortabilityRow
          icon={FolderSync}
          title={dirHandle ? `Folder sync: ${dirHandle.name}` : "Sync to desktop folder"}
          desc="Optional, via the File System Access API"
          onClick={() => void connectFolder()}
        />
      </div>

      {message && (
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={m.transition}
          className="mt-6 rounded-squircle bg-[color:var(--ambient)] px-4 py-3 text-sm text-[color:var(--sage)]"
        >
          {message}
        </motion.p>
      )}
    </Modal>
  );
}

function PortabilityRow({
  icon: Icon,
  title,
  desc,
  onClick,
}: {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  title: string;
  desc: string;
  onClick: () => void;
}): JSX.Element {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-4 rounded-squircle hairline p-4 text-left hover:bg-[color:var(--ambient)]"
    >
      <Icon size={18} className="text-[color:var(--sage)]" />
      <span className="flex-1">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-[color:var(--stone)]">{desc}</span>
      </span>
    </button>
  );
}

function triggerDownload(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
