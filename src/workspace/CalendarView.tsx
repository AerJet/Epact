import { motion } from "framer-motion";
import { Stamp } from "lucide-react";
import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Modal } from "../components/ui/Modal";
import { db, todayISO, uid } from "../lib/db";
import { motionFor } from "../lib/motion";
import type { CalendarItem } from "../lib/types";
import { useTheme } from "../theme";

const stickyColors = ["#f3e7d3", "#e8e4d8", "#dde8dd", "#e3e0ee", "#f0ddd8"];
const stamps = ["DONE", "FLOW", "REST"] as const;

export function CalendarView(): JSX.Element {
  const { battery } = useTheme();
  const m = motionFor(battery);
  const items = useLiveQuery(() => db.calendarItems.toArray(), []) ?? [];
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [newText, setNewText] = useState("");
  const [newColor, setNewColor] = useState(stickyColors[0]);

  const grid = useMemo(() => {
    const base = new Date();
    base.setMonth(base.getMonth() + monthOffset);
    const year = base.getFullYear();
    const month = base.getMonth();
    const first = new Date(year, month, 1);
    const startDow = first.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (string | null)[] = Array(startDow).fill(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(`${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
    }
    return { label: base.toLocaleDateString(undefined, { month: "long", year: "numeric" }), cells };
  }, [monthOffset]);

  const addSticky = () => {
    if (!selectedDay || !newText.trim()) return;
    void db.calendarItems.add({
      id: uid(),
      date: selectedDay,
      text: newText.trim(),
      kind: "sticky",
      stamp: null,
      color: newColor,
      x: 12 + Math.random() * 24,
      y: 12 + Math.random() * 20,
      createdAt: new Date().toISOString(),
    });
    setNewText("");
  };

  const stamp = (item: CalendarItem, s: (typeof stamps)[number]) => {
    void db.calendarItems.update(item.id, { stamp: item.stamp === s ? null : s });
  };

  const dayItems = (day: string) => items.filter((i) => i.date === day);
  const selected = selectedDay ? dayItems(selectedDay) : [];

  return (
    <div className="mx-auto max-w-4xl px-6 pt-16">
      <header className="mb-8 flex items-end justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest text-[color:var(--stone)]">Paper calendar</p>
          <h1 className="mt-2 font-serif text-4xl">{grid.label}</h1>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setMonthOffset((o) => o - 1)}
            className="rounded-full hairline px-4 py-2 text-sm text-[color:var(--stone)] hover:bg-[color:var(--ambient)]"
          >
            ←
          </button>
          <button
            onClick={() => setMonthOffset(0)}
            className="rounded-full hairline px-4 py-2 text-sm text-[color:var(--stone)] hover:bg-[color:var(--ambient)]"
          >
            Today
          </button>
          <button
            onClick={() => setMonthOffset((o) => o + 1)}
            className="rounded-full hairline px-4 py-2 text-sm text-[color:var(--stone)] hover:bg-[color:var(--ambient)]"
          >
            →
          </button>
        </div>
      </header>

      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl2 hairline bg-[color:var(--hairline)]">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d} className="bg-[color:var(--paper)] px-2 py-2 text-center font-mono text-[10px] uppercase tracking-wider text-[color:var(--stone)]">
            {d}
          </div>
        ))}
        {grid.cells.map((day, i) => (
          <div
            key={day ?? `empty-${i}`}
            onClick={() => day && setSelectedDay(day)}
            className={`relative min-h-[92px] bg-[color:var(--linen)] p-1.5 ${
              day ? "cursor-pointer" : ""
            } ${day === todayISO() ? "ring-1 ring-inset ring-[color:var(--sage)]/40" : ""}`}
          >
            {day && (
              <>
                <span className={`font-mono text-[10px] ${day === todayISO() ? "text-[color:var(--sage)]" : "text-[color:var(--stone)]"}`}>
                  {Number(day.slice(-2))}
                </span>
                <div className="mt-1 space-y-1">
                  {dayItems(day).slice(0, 3).map((item) => (
                    <motion.div
                      key={item.id}
                      layout
                      initial={{ opacity: 0, scale: 0.9, rotate: item.stamp ? -6 : 0 }}
                      animate={{ opacity: 1, scale: 1, rotate: item.stamp ? -4 : 0 }}
                      transition={m.transition}
                      whileHover={{ rotate: item.stamp ? -6 : -2, scale: 1.03 }}
                      style={{ backgroundColor: item.color, color: "#1C1B18" }}
                      className="relative truncate rounded px-1.5 py-1 text-[10px] shadow-sm"
                    >
                      {item.text}
                      {item.stamp && (
                        <span className="absolute -top-1.5 -right-1 rounded-sm border border-[#8a3a2e] px-1 font-mono text-[7px] font-bold uppercase text-[#8a3a2e] opacity-80" style={{ transform: "rotate(-8deg)" }}>
                          {item.stamp}
                        </span>
                      )}
                    </motion.div>
                  ))}
                  {dayItems(day).length > 3 && (
                    <span className="block px-1.5 font-mono text-[9px] text-[color:var(--stone)]">
                      +{dayItems(day).length - 3} more
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        ))}
      </div>

      <Modal open={selectedDay !== null} onClose={() => setSelectedDay(null)}>
        <p className="font-mono text-[11px] uppercase tracking-widest text-[color:var(--stone)]">
          {selectedDay ? new Date(`${selectedDay}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }) : ""}
        </p>
        <h2 className="mt-2 mb-6 font-serif text-2xl">Paper & stickies</h2>

        <div className="space-y-2">
          {selected.map((item) => (
            <motion.div
              key={item.id}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={m.transition}
              style={{ backgroundColor: item.color, color: "#1C1B18" }}
              className="relative rounded-lg px-4 py-3"
            >
              <p className="pr-16 text-sm">{item.text}</p>
              <div className="absolute right-2 top-1/2 flex -translate-y-1/2 gap-1">
                {stamps.map((s) => (
                  <button
                    key={s}
                    onClick={() => stamp(item, s)}
                    className={`rounded-sm border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase transition-all ${
                      item.stamp === s
                        ? "border-[#8a3a2e] bg-[#8a3a2e] text-[#FAF8F3]"
                        : "border-[#8a3a2e]/50 text-[#8a3a2e] hover:bg-[#8a3a2e]/10"
                    }`}
                  >
                    {s}
                  </button>
                ))}
                <button
                  onClick={() => void db.calendarItems.delete(item.id)}
                  className="rounded-sm border border-[#1C1B18]/30 px-1.5 py-0.5 font-mono text-[9px] text-[#1C1B18]/60 hover:bg-[#1C1B18]/10"
                >
                  ×
                </button>
              </div>
            </motion.div>
          ))}
        </div>

        <div className="mt-6">
          <div className="flex gap-2">
            <input
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addSticky()}
              placeholder="New sticky note…"
              className="flex-1 rounded-full hairline bg-transparent px-4 py-2.5 text-sm placeholder:text-[color:var(--stone)]"
            />
            <button
              onClick={addSticky}
              className="flex items-center gap-1.5 rounded-full bg-[color:var(--sage)] px-4 py-2.5 text-xs font-medium text-[#FAF8F3] dark:text-[#121210]"
            >
              <Stamp size={12} /> Add
            </button>
          </div>
          <div className="mt-3 flex gap-2">
            {stickyColors.map((c) => (
              <button
                key={c}
                onClick={() => setNewColor(c)}
                className={`h-6 w-6 rounded-full transition-transform ${newColor === c ? "scale-110 ring-2 ring-[color:var(--sage)] ring-offset-2 ring-offset-[color:var(--linen)]" : ""}`}
                style={{ backgroundColor: c }}
                aria-label={`Choose ${c}`}
              />
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
}
