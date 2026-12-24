import { motion } from "framer-motion";
import { ArrowLeft, Pin, Plus, Search, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, uid } from "../lib/db";
import { motionFor } from "../lib/motion";
import type { Note } from "../lib/types";
import { useTheme } from "../theme";
import { NoteEditor } from "./NoteEditor";

export function NotesView(): JSX.Element {
  const { battery } = useTheme();
  const m = motionFor(battery);
  const notes = useLiveQuery(() => db.notes.orderBy("updatedAt").reverse().toArray(), []) ?? [];
  const [openId, setOpenId] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const openNote = notes.find((n) => n.id === openId) ?? null;

  const tags = useMemo(() => {
    const set = new Set<string>();
    notes.forEach((n) => {
      const matches = n.content.match(/#([\w-]+)/g) ?? [];
      matches.forEach((t) => set.add(t.slice(1)));
    });
    return Array.from(set).slice(0, 8);
  }, [notes]);

  const filtered = notes.filter(
    (n) =>
      !query.trim() ||
      n.title.toLowerCase().includes(query.toLowerCase()) ||
      n.content.toLowerCase().includes(query.toLowerCase()),
  );
  const pinned = filtered.filter((n) => n.pinned);
  const rest = filtered.filter((n) => !n.pinned);

  const createNote = () => {
    const id = uid();
    const now = new Date().toISOString();
    void db.notes.add({
      id,
      title: "Untitled",
      content: "",
      icon: "",
      coverTint: "",
      pinned: false,
      tldr: "",
      createdAt: now,
      updatedAt: now,
    });
    setOpenId(id);
  };

  if (openNote) {
    return <NoteEditor note={openNote} onBack={() => setOpenId(null)} />;
  }

  return (
    <div className="mx-auto max-w-5xl px-6 pt-16">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest text-[color:var(--stone)]">
            Writing studio
          </p>
          <h1 className="mt-2 font-serif text-4xl">Notes</h1>
        </div>
        <button
          onClick={createNote}
          className="flex items-center gap-2 rounded-full bg-[color:var(--sage)] px-5 py-2.5 text-sm font-medium text-[#FAF8F3] transition-transform hover:scale-[1.03] dark:text-[#121210]"
        >
          <Plus size={15} /> New document
        </button>
      </header>

      <div className="flex items-center gap-3 rounded-squircle hairline px-5 py-3">
        <Search size={15} className="text-[color:var(--stone)]" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search documents…"
          className="w-full bg-transparent text-sm placeholder:text-[color:var(--stone)]"
        />
      </div>

      {tags.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {tags.map((t) => (
            <button
              key={t}
              onClick={() => setQuery(t)}
              className="rounded-full hairline px-3 py-1 font-mono text-[11px] text-[color:var(--stone)] hover:bg-[color:var(--ambient)]"
            >
              #{t}
            </button>
          ))}
        </div>
      )}

      {pinned.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 font-mono text-[11px] uppercase tracking-widest text-[color:var(--sage)]">
            Pinned
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pinned.map((n) => (
              <NoteCard key={n.id} note={n} onOpen={() => setOpenId(n.id)} />
            ))}
          </div>
        </section>
      )}

      <section className="mt-10 pb-24">
        <h2 className="mb-3 font-mono text-[11px] uppercase tracking-widest text-[color:var(--stone)]">
          All documents
        </h2>
        {rest.length === 0 && pinned.length === 0 ? (
          <div className="rounded-xl2 hairline p-10 text-center">
            <Sparkles size={22} className="mx-auto mb-3 text-[color:var(--sage)]" />
            <p className="text-sm text-[color:var(--stone)]">
              A blank page is a good day. Create your first document.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((n) => (
              <NoteCard key={n.id} note={n} onOpen={() => setOpenId(n.id)} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function NoteCard({ note, onOpen }: { note: Note; onOpen: () => void }): JSX.Element {
  const { battery } = useTheme();
  const m = motionFor(battery);  return (
    <motion.button
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={m.transition}
      whileHover={{ y: -4 }}
      onClick={onOpen}
      className="glass rounded-xl2 hairline p-5 text-left shadow-lift dark:shadow-lift-dark"
    >
      <div className="mb-2 flex items-start justify-between">
        <span className="text-xl">{note.icon || "📄"}</span>
        {note.pinned && <Pin size={13} className="text-[color:var(--sage)]" />}
      </div>
      <h3 className="font-serif text-lg leading-snug">{note.title || "Untitled"}</h3>
      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[color:var(--stone)]">
        {note.content.replace(/[#>*[\]!/-]/g, "").slice(0, 120) || "An empty page, waiting."}
      </p>
      <p className="mt-3 font-mono text-[10px] text-[color:var(--stone)]">
        {new Date(note.updatedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
      </p>
    </motion.button>
  );
}

export function BackLinkFooter({ note, onBack }: { note: Note; onBack: () => void }): JSX.Element {
  return null;
}

export { ArrowLeft };
