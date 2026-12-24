import { motion } from "framer-motion";
import { Feather } from "lucide-react";
import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, todayISO, uid } from "../lib/db";
import { motionFor } from "../lib/motion";
import { useTheme } from "../theme";

const prompts = [
  "What gave you energy today?",
  "What drained you, and is it worth it?",
  "One thing you're proud of from today.",
  "What would make tomorrow 5% softer?",
  "What did you notice when you weren't working?",
];

const moods = ["☀️ Bright", "🌤 Steady", "🌧 Heavy", "🌙 Quiet", "⛈ Storm"];

export function JournalView(): JSX.Element {
  const { battery } = useTheme();
  const m = motionFor(battery);
  const entries = useLiveQuery(() => db.journalEntries.orderBy("date").reverse().toArray(), []) ?? [];
  const todayEntry = useMemo(() => entries.find((e) => e.date === todayISO()), [entries]);

  const [prompt] = useState(() => prompts[Math.floor(Math.random() * prompts.length)]);
  const [content, setContent] = useState("");
  const [mood, setMood] = useState(moods[1]);

  const save = () => {
    if (!content.trim()) return;
    if (todayEntry) {
      void db.journalEntries.update(todayEntry.id, { content, mood, prompt });
    } else {
      void db.journalEntries.add({
        id: uid(),
        date: todayISO(),
        prompt,
        content,
        mood,
        createdAt: new Date().toISOString(),
      });
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-6 pt-16">
      <header className="mb-10">
        <p className="font-mono text-[11px] uppercase tracking-widest text-[color:var(--stone)]">
          {new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
        </p>
        <h1 className="mt-2 font-serif text-4xl">Journal</h1>
      </header>

      <motion.section
        layout
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={m.transition}
        className="glass rounded-xl2 hairline p-6 shadow-lift dark:shadow-lift-dark"
      >
        <div className="mb-4 flex items-center gap-2">
          <Feather size={16} className="text-[color:var(--sage)]" />
          <span className="font-serif text-lg italic">{prompt}</span>
        </div>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={6}
          placeholder="Write gently. Nobody else reads this."
          className="w-full resize-none bg-transparent text-[15px] leading-relaxed placeholder:text-[color:var(--stone)]"
        />
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {moods.map((mo) => (
            <button
              key={mo}
              onClick={() => setMood(mo)}
              className={`rounded-full px-3 py-1.5 text-xs transition-colors ${
                mood === mo
                  ? "bg-[color:var(--ambient)] text-[color:var(--sage)]"
                  : "text-[color:var(--stone)] hover:bg-[color:var(--ambient)]"
              }`}
            >
              {mo}
            </button>
          ))}
          <button
            onClick={save}
            className="ml-auto rounded-full bg-[color:var(--sage)] px-5 py-2 text-xs font-medium text-[#FAF8F3] dark:text-[#121210]"
          >
            {todayEntry ? "Update entry" : "Save entry"}
          </button>
        </div>
      </motion.section>

      <section className="mt-12 space-y-6 pb-24">
        <h2 className="font-mono text-[11px] uppercase tracking-widest text-[color:var(--stone)]">
          Past entries
        </h2>
        {entries
          .filter((e) => e.date !== todayISO())
          .map((e) => (
            <motion.article
              key={e.id}
              layout
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={m.transition}
              className="rounded-squircle hairline p-5"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[11px] text-[color:var(--stone)]">{e.date}</span>
                <span className="text-xs text-[color:var(--stone)]">{e.mood}</span>
              </div>
              {e.prompt && <p className="mb-1 font-serif italic text-[color:var(--sage)]">{e.prompt}</p>}
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-[color:var(--stone)]">{e.content}</p>
            </motion.article>
          ))}
        {entries.length <= 1 && (
          <p className="text-sm text-[color:var(--stone)]">
            Your journal is young. One honest paragraph a day is plenty.
          </p>
        )}
      </section>
    </div>
  );
}
