import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Pin, Sparkles } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, ChevronRight } from "lucide-react";
import { db, uid } from "../lib/db";
import { motionFor } from "../lib/motion";
import type { Note } from "../lib/types";
import { useTheme } from "../theme";

type BlockType = "p" | "h1" | "h2" | "h3" | "quote" | "callout" | "divider" | "todo" | "date" | "tldr";

interface Block {
  id: string;
  type: BlockType;
  text: string;
  checked?: boolean;
}

export function parseMarkdown(md: string): Block[] {
  const lines = md.split("\n");
  const blocks: Block[] = [];
  lines.forEach((line, i) => {
    let type: BlockType = "p";
    let text = line;
    if (line.startsWith("# ")) { type = "h1"; text = line.slice(2); }
    else if (line.startsWith("## ")) { type = "h2"; text = line.slice(3); }
    else if (line.startsWith("### ")) { type = "h3"; text = line.slice(4); }
    else if (line.startsWith("> ")) { type = "quote"; text = line.slice(2); }
    else if (line.startsWith("!callout ")) { type = "callout"; text = line.slice(9); }
    else if (line === "---") { type = "divider"; text = ""; }
    else if (line.startsWith("- [ ] ") || line.startsWith("- [x] ")) {
      type = "todo";
      text = line.startsWith("- [x] ") ? line.slice(6) : line.slice(6);
      blocks.push({ id: `b${i}`, type, text, checked: line.startsWith("- [x] ") });
      return;
    }
    else if (line.startsWith("!date ")) { type = "date"; text = line.slice(6); }
    else if (line.startsWith("!tldr ")) { type = "tldr"; text = line.slice(6); }
    blocks.push({ id: `b${i}`, type, text });
  });
  return blocks;
}

export function blockToMarkdown(blocks: Block[]): string {
  return blocks
    .map((b) => {
      switch (b.type) {
        case "h1": return `# ${b.text}`;
        case "h2": return `## ${b.text}`;
        case "h3": return `### ${b.text}`;
        case "quote": return `> ${b.text}`;
        case "callout": return `!callout ${b.text}`;
        case "divider": return "---";
        case "todo": return `- [${b.checked ? "x" : " "}] ${b.text}`;
        case "date": return `!date ${b.text}`;
        case "tldr": return `!tldr ${b.text}`;
        default: return b.text;
      }
    })
    .join("\n");
}

export function WikiText({ text, onOpenNote }: { text: string; onOpenNote: (id: string) => void }): JSX.Element {
  const parts = useMemo(() => {
    const re = /\[\[([^\]]+)\]\]/g;
    const out: { kind: "text" | "link"; value: string }[] = [];
    let last = 0;
    let match: RegExpExecArray | null;
    while ((match = re.exec(text)) !== null) {
      if (match.index > last) out.push({ kind: "text", value: text.slice(last, match.index) });
      out.push({ kind: "link", value: match[1] });
      last = match.index + match[0].length;
    }
    if (last < text.length) out.push({ kind: "text", value: text.slice(last) });
    return out;
  }, [text]);

  return (
    <span>
      {parts.map((p, i) =>
        p.kind === "text" ? (
          <span key={i}>{p.value}</span>
        ) : (
          <NoteLink key={i} target={p.value} onOpenNote={onOpenNote} />
        ),
      )}
    </span>
  );
}

function NoteLink({ target, onOpenNote }: { target: string; onOpenNote: (id: string) => void }): JSX.Element {
  const notes = useLiveQuery(() => db.notes.toArray(), []) ?? [];
  const targetNote = notes.find((n) => n.title.toLowerCase() === target.toLowerCase());
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        if (targetNote) onOpenNote(targetNote.id);
      }}
      className="rounded px-0.5 text-[color:var(--sage)] underline decoration-[color:var(--sage)]/30 underline-offset-2 hover:decoration-[color:var(--sage)]"
    >
      {target}
    </button>
  );
}

export function NoteEditor({
  note,
  onBack,
  fullPage: initialFullPage = false,
}: {
  note: Note;
  onBack: () => void;
  fullPage?: boolean;
}): JSX.Element {
  const { battery } = useTheme();
  const m = motionFor(battery);
  const notes = useLiveQuery(() => db.notes.toArray(), []) ?? [];
  const [title, setTitle] = useState(note.title);
  const [icon, setIcon] = useState(note.icon);
  const [content, setContent] = useState(note.content);
  const [tldrOpen, setTldrOpen] = useState(Boolean(note.tldr));
  const [fullPage, setFullPage] = useState(initialFullPage);
  const [slashQuery, setSlashQuery] = useState<string | null>(null);
  const [slashAt, setSlashAt] = useState(0);
  const [wikiQuery, setWikiQuery] = useState<string | null>(null);
  const [wikiAt, setWikiAt] = useState(0);
  const [selection, setSelection] = useState<{ text: string; x: number; y: number } | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const save = (t: string, c: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void db.notes.update(note.id, { title: t, content: c, updatedAt: new Date().toISOString() });
    }, 600);
  };

  useEffect(() => {
    save(title, content);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [title, content]);

  const backlinks = useMemo(
    () => notes.filter((n) => n.id !== note.id && n.content.includes(`[[${note.title}]]`)),
    [notes, note.title, note.id],
  );

  const slashCommands: { type: BlockType; label: string; snippet: string }[] = [
    { type: "todo", label: "/todo", snippet: "- [ ] " },
    { type: "h2", label: "/heading", snippet: "## " },
    { type: "quote", label: "/quote", snippet: "> " },
    { type: "callout", label: "/callout", snippet: "!callout " },
    { type: "divider", label: "/divider", snippet: "---" },
    { type: "date", label: "/date", snippet: `!date ${new Date().toLocaleDateString()}` },
    { type: "tldr", label: "/tldr", snippet: "!tldr " },
  ];

  const filteredSlash = slashCommands.filter((c) =>
    slashQuery ? c.label.startsWith(`/${slashQuery.replace(/^\//, "")}`) : true,
  );

  const handleContentKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const el = contentRef.current;
    if (!el) return;
    if (slashQuery !== null) {
      if (e.key === "Escape") {
        setSlashQuery(null);
        return;
      }
      if (e.key === "Enter" && filteredSlash.length > 0) {
        e.preventDefault();
        const cmd = filteredSlash[0];
        const before = el.value.slice(0, slashAt);
        const after = el.value.slice(el.selectionStart);
        const insert = cmd.snippet;
        const next = `${before}${insert}${after}`;
        setContent(next);
        setSlashQuery(null);
        setTimeout(() => {
          el.selectionStart = el.selectionEnd = slashAt + insert.length;
        }, 10);
        return;
      }
    }
    if (wikiQuery !== null) {
      if (e.key === "Escape") {
        setWikiQuery(null);
        return;
      }
      if (e.key === "Enter" && notes.length > 0) {
        e.preventDefault();
        const match = notes.find((n) => wikiQuery ? n.title.toLowerCase().startsWith(wikiQuery.toLowerCase()) : true);
        if (match) {
          const before = el.value.slice(0, wikiAt);
          const after = el.value.slice(el.selectionStart);
          const insert = `[[${match.title}]]`;
          const next = `${before}${insert} ${after}`;
          setContent(next);
          setWikiQuery(null);
          setTimeout(() => {
            el.selectionStart = el.selectionEnd = wikiAt + insert.length + 1;
          }, 10);
        }
        return;
      }
    }
    if (e.key === "Enter") {
      const before = el.value.slice(0, el.selectionStart);
      if (before.endsWith("/")) {
        setSlashAt(el.selectionStart - 1);
        setSlashQuery("");
        return;
      }
      if (before.endsWith("[[")) {
        setWikiAt(el.selectionStart - 2);
        setWikiQuery("");
        return;
      }
    }
  };

  const handleContentChange = (v: string) => {
    setContent(v);
    const el = contentRef.current;
    if (!el) return;
    const pos = el.selectionStart;
    const before = v.slice(0, pos);
    const slashIdx = before.lastIndexOf("/");
    if (slashIdx >= 0 && !before.slice(slashIdx).includes(" ") && before.length - slashIdx < 12) {
      setSlashAt(slashIdx);
      setSlashQuery(before.slice(slashIdx));
    } else {
      setSlashQuery(null);
    }
    const wikiIdx = before.lastIndexOf("[[");
    if (wikiIdx >= 0 && !before.slice(wikiIdx).includes("]]") && before.length - wikiIdx < 30) {
      setWikiAt(wikiIdx);
      setWikiQuery(before.slice(wikiIdx + 2));
    } else {
      setWikiQuery(null);
    }
  };

  const handleSelect = () => {
    const el = contentRef.current;
    if (!el) return;
    const sel = el.value.slice(el.selectionStart, el.selectionEnd).trim();
    if (sel.length > 4) {
      const rect = el.getBoundingClientRect();
      setSelection({ text: sel, x: rect.left + rect.width / 2, y: rect.top + 60 });
    } else {
      setSelection(null);
    }
  };

  const sendToToday = () => {
    if (!selection) return;
    void db.tasks.add({
      id: uid(),
      title: selection.text.slice(0, 80),
      done: false,
      energy: "medium",
      topThree: false,
      createdAt: new Date().toISOString(),
      completedAt: null,
      dueDate: null,
    });
    setSelection(null);
  };

  const toggleTodo = (blockId: string) => {
    const blocks = parseMarkdown(content);
    const idx = parseInt(blockId.slice(1), 10);
    if (blocks[idx] && blocks[idx].type === "todo") {
      blocks[idx].checked = !blocks[idx].checked;
      setContent(blockToMarkdown(blocks));
    }
  };

  const blocks = useMemo(() => parseMarkdown(content), [content]);
  const openNote = (id: string) => {
    save(title, content);
    window.dispatchEvent(new CustomEvent("epact-open-note", { detail: id }));
  };

  const openFromEvent = (e: Event) => {
    const detail = (e as CustomEvent<string>).detail;
    if (detail === note.id) return;
    const target = notes.find((n) => n.id === detail);
    if (target) {
      setTitle(target.title);
      setContent(target.content);
      setIcon(target.icon);
      save(target.title, target.content);
    }
  };

  useEffect(() => {
    window.addEventListener("epact-open-note", openFromEvent);
    return () => window.removeEventListener("epact-open-note", openFromEvent);
  });

  return (
    <div className="relative">
      <div aria-hidden className="pointer-events-none fixed inset-0 ambient-glow" />
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={m.transition}
        className="relative mx-auto px-6 pt-12"
        style={{ maxWidth: fullPage ? "100%" : "680px" }}
      >
        <div className="mb-6 flex items-center justify-between">
          <button
            onClick={onBack}
            className="flex items-center gap-2 rounded-full px-3 py-1.5 text-sm text-[color:var(--stone)] hover:bg-[color:var(--ambient)]"
          >
            <ArrowLeft size={15} /> All notes
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={() => void db.notes.update(note.id, { pinned: !note.pinned })}
              className={`rounded-full p-2 transition-colors ${
                note.pinned ? "text-[color:var(--sage)]" : "text-[color:var(--stone)] hover:bg-[color:var(--ambient)]"
              }`}
              title={note.pinned ? "Unpin" : "Pin"}
            >
              <Pin size={15} />
            </button>
            <button
              onClick={() => setFullPage((f) => !f)}
              className="rounded-full hairline px-4 py-1.5 text-xs text-[color:var(--stone)] hover:bg-[color:var(--ambient)]"
              title="Distraction-free full page"
            >
              {fullPage ? "Narrow" : "Full page"}
            </button>
          </div>
        </div>

        {note.coverTint && (
          <div
            className="mb-6 h-28 rounded-xl2"
            style={{
              background:
                note.coverTint === "sage"
                  ? "linear-gradient(135deg, rgba(61,107,76,0.18), rgba(61,107,76,0.05))"
                  : "linear-gradient(135deg, rgba(214,148,78,0.16), rgba(214,148,78,0.04))",
            }}
          />
        )}

        <div className="mb-4 flex items-center gap-3">
          <input
            value={icon}
            onChange={(e) => setIcon(e.target.value.slice(0, 2))}
            placeholder="🌿"
            className="w-14 rounded-lg hairline px-2 py-1 text-center text-xl"
          />
          <h1
            ref={titleRef}
            contentEditable
            suppressContentEditableWarning
            onInput={(e) => setTitle((e.target as HTMLElement).textContent ?? "")}
            className="flex-1 font-serif text-4xl leading-tight outline-none empty:before:content-['Untitled'] empty:before:text-[color:var(--stone)]"
          >
            {title}
          </h1>
        </div>

        {tldrOpen && note.tldr && (
          <div className="mb-6 rounded-squircle bg-[color:var(--ambient)] p-4">
            <button
              onClick={() => setTldrOpen(false)}
              className="mb-1 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-[color:var(--sage)]"
            >
              <Sparkles size={11} /> Low-battery TL;DR <ChevronRight size={11} className="rotate-90" />
            </button>
            <p className="text-sm text-[color:var(--stone)]">{note.tldr}</p>
          </div>
        )}

        <textarea
          ref={contentRef}
          value={content}
          onChange={(e) => handleContentChange(e.target.value)}
          onKeyDown={handleContentKey}
          onMouseUp={handleSelect}
          rows={18}
          placeholder="Press / for commands, [[ to link notes…"
          className="w-full resize-none rounded-none bg-transparent font-mono text-sm leading-[1.8] placeholder:text-[color:var(--stone)]"
        />

        <div className="prose-note">
          {blocks
            .filter((b) => b.text || b.type === "divider")
            .map((b) => {
              if (b.type === "todo") {
                return (
                  <button
                    key={b.id}
                    onClick={() => toggleTodo(b.id)}
                    className="flex items-start gap-2.5 py-1 text-left text-sm"
                  >
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                        b.checked
                          ? "border-[color:var(--sage)] bg-[color:var(--sage)] text-[#FAF8F3] dark:text-[#121210]"
                          : "border-[color:var(--hairline)]"
                      }`}
                    >
                      {b.checked && <Check size={10} strokeWidth={3} />}
                    </span>
                    <span className={b.checked ? "text-[color:var(--stone)] line-through" : ""}>
                      <WikiText text={b.text} onOpenNote={openNote} />
                    </span>
                  </button>
                );
              }
              switch (b.type) {
                case "h1": return <h1 key={b.id}><WikiText text={b.text} onOpenNote={openNote} /></h1>;
                case "h2": return <h2 key={b.id}><WikiText text={b.text} onOpenNote={openNote} /></h2>;
                case "h3": return <h3 key={b.id}><WikiText text={b.text} onOpenNote={openNote} /></h3>;
                case "quote": return <blockquote key={b.id}><WikiText text={b.text} onOpenNote={openNote} /></blockquote>;
                case "callout":
                  return (
                    <div key={b.id} className="my-4 rounded-squircle bg-[color:var(--ambient)] px-4 py-3 text-sm">
                      <WikiText text={b.text} onOpenNote={openNote} />
                    </div>
                  );
                case "divider": return <hr key={b.id} />;
                case "date":
                  return <p key={b.id} className="my-2 font-mono text-xs text-[color:var(--stone)]">{b.text}</p>;
                case "tldr":
                  return (
                    <div key={b.id} className="my-3 rounded-lg border-l-2 border-[color:var(--sage)] bg-[color:var(--ambient)] px-3 py-2 text-sm text-[color:var(--stone)]">
                      {b.text}
                    </div>
                  );
                default:
                  return <p key={b.id} className="my-2 text-[15px] leading-relaxed"><WikiText text={b.text} onOpenNote={openNote} /></p>;
              }
            })}
        </div>

        {backlinks.length > 0 && (
          <footer className="mt-14 border-t pt-6">
            <p className="mb-3 font-mono text-[10px] uppercase tracking-widest text-[color:var(--stone)]">
              Linked from
            </p>
            <div className="flex flex-wrap gap-2">
              {backlinks.map((b) => (
                <button
                  key={b.id}
                  onClick={() => openNote(b.id)}
                  className="rounded-full hairline px-3.5 py-1.5 text-xs text-[color:var(--stone)] hover:bg-[color:var(--ambient)]"
                >
                  {b.icon || "📄"} {b.title}
                </button>
              ))}
            </div>
          </footer>
        )}

        <div className="h-24" />
      </motion.div>

      <AnimatePresence>
        {slashQuery !== null && filteredSlash.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={m.transition}
            className="glass fixed z-50 w-64 rounded-squircle hairline p-2 shadow-lift dark:shadow-lift-dark"
            style={{ left: "50%", transform: "translateX(-50%)", bottom: "160px" }}
          >
            {filteredSlash.map((c) => (
              <button
                key={c.label}
                onClick={() => {
                  const el = contentRef.current;
                  if (el) {
                    const before = el.value.slice(0, slashAt);
                    const after = el.value.slice(el.selectionStart);
                    const next = `${before}${c.snippet}${after}`;
                    setContent(next);
                    setSlashQuery(null);
                  }
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-[color:var(--ambient)]"
              >
                <span className="font-mono text-[color:var(--sage)]">{c.label}</span>
                <span className="text-xs text-[color:var(--stone)]">{c.type}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {wikiQuery !== null && notes.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={m.transition}
            className="glass fixed bottom-40 left-1/2 z-50 w-72 -translate-x-1/2 rounded-squircle hairline p-2 shadow-lift dark:shadow-lift-dark"
          >
            <p className="px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-[color:var(--stone)]">
              Link to note
            </p>
            {notes
              .filter((n) => n.id !== note.id)
              .filter((n) => (wikiQuery ? n.title.toLowerCase().startsWith(wikiQuery.toLowerCase()) : true))
              .slice(0, 5)
              .map((n) => (
                <button
                  key={n.id}
                  onClick={() => {
                    const el = contentRef.current;
                    if (el) {
                      const before = el.value.slice(0, wikiAt);
                      const after = el.value.slice(el.selectionStart);
                      const insert = `[[${n.title}]]`;
                      setContent(`${before}${insert} ${after}`);
                      setWikiQuery(null);
                    }
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-[color:var(--ambient)]"
                >
                  <span>{n.icon || "📄"}</span> {n.title}
                </button>
              ))}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selection && (
          <motion.button
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={m.transition}
            onClick={sendToToday}
            className="glass fixed z-50 flex items-center gap-2 rounded-full hairline px-4 py-2 text-xs shadow-lift dark:shadow-lift-dark"
            style={{ left: selection.x, top: selection.y, transform: "translateX(-50%)" }}
          >
            <Plus size={12} /> Send to Today
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
