import { AnimatePresence, motion } from "framer-motion";
import { BatteryFull, BatteryLow, BatteryMedium, Check, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { batteryMeta } from "../components/ui/BatterySwitcher";
import { db, todayISO, uid } from "../lib/db";
import { motionFor } from "../lib/motion";
import type { EnergyLevel, Task } from "../lib/types";
import { useTheme } from "../theme";

const energyMeta: Record<EnergyLevel, { label: string; icon: React.ComponentType<{ size?: number; className?: string }> }> = {
  light: { label: "Light", icon: BatteryLow },
  medium: { label: "Medium", icon: BatteryMedium },
  deep: { label: "Deep", icon: BatteryFull },
};

export function TaskInput(): JSX.Element {
  const { battery } = useTheme();
  const m = motionFor(battery);
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);
  const [energy, setEnergy] = useState<EnergyLevel>("medium");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handler = () => inputRef.current?.focus();
    window.addEventListener("epact-focus-task-input", handler);
    return () => window.removeEventListener("epact-focus-task-input", handler);
  }, []);

  const submit = () => {
    const title = value.trim();
    if (!title) return;
    void db.tasks.add({
      id: uid(),
      title,
      done: false,
      energy,
      topThree: false,
      createdAt: new Date().toISOString(),
      completedAt: null,
      dueDate: todayISO(),
    });
    setValue("");
  };

  const showPills = focused || value.length > 0;

  return (
    <div className="relative">
      <motion.div
        layout
        className="glass flex items-center gap-3 rounded-squircle hairline px-5 py-4 shadow-lift dark:shadow-lift-dark"
      >
        <Plus size={16} className="text-[color:var(--stone)]" />
        <input
          ref={inputRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
          placeholder="What matters right now?"
          className="w-full bg-transparent text-[15px] placeholder:text-[color:var(--stone)]"
        />
        <AnimatePresence>
          {showPills && (
            <motion.div
              initial={{ opacity: 0, width: 0 }}
              animate={{ opacity: 1, width: "auto" }}
              exit={{ opacity: 0, width: 0 }}
              transition={m.transition}
              className="flex shrink-0 items-center gap-1.5"
            >
              {(Object.keys(energyMeta) as EnergyLevel[]).map((level) => {
                const active = energy === level;
                const Icon = energyMeta[level].icon;
                return (
                  <button
                    key={level}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setEnergy(level)}
                    title={`${energyMeta[level].label} energy`}
                    className={`rounded-full p-2 transition-colors ${
                      active
                        ? "bg-[color:var(--ambient)] text-[color:var(--sage)]"
                        : "text-[color:var(--stone)] hover:text-[color:var(--ink)]"
                    }`}
                  >
                    <Icon size={14} />
                  </button>
                );
              })}
              <button
                onMouseDown={(e) => e.preventDefault()}
                onClick={submit}
                className="rounded-full bg-[color:var(--sage)] px-3.5 py-1.5 text-xs font-medium text-[#FAF8F3] dark:text-[#121210]"
              >
                Add
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

export function TaskRow({ task }: { task: Task }): JSX.Element {
  const { battery } = useTheme();
  const m = motionFor(battery);
  const Icon = energyMeta[task.energy].icon;

  const toggle = () => {
    void db.tasks.update(task.id, {
      done: !task.done,
      completedAt: !task.done ? new Date().toISOString() : null,
    });
    if (!task.done) {
      void (async () => {
        const p = (await db.userProgress.get("local")) ?? { id: "local", xp: 0, streak: 0, updatedAt: "" };
        await db.userProgress.put({ ...p, xp: p.xp + 5, updatedAt: new Date().toISOString() });
      })();
    }
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0, marginBottom: 0 }}
      transition={m.transition}
      className="group flex items-center gap-3 rounded-squircle px-3 py-2.5 hover:bg-[color:var(--ambient)]"
    >
      <button
        onClick={toggle}
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
          task.done
            ? "border-[color:var(--sage)] bg-[color:var(--sage)] text-[#FAF8F3] dark:text-[#121210]"
            : "border-[color:var(--hairline)]"
        }`}
        aria-label={task.done ? "Mark undone" : "Mark done"}
      >
        {task.done && <Check size={11} strokeWidth={3} />}
      </button>
      <span
        className={`flex-1 text-sm transition-all ${
          task.done ? "text-[color:var(--stone)] line-through" : ""
        }`}
      >
        {task.title}
      </span>
      {task.topThree && (
        <span className="rounded-full bg-[color:var(--ambient)] px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-[color:var(--sage)]">
          Top 3
        </span>
      )}
      <span className="flex items-center gap-1 font-mono text-[10px] text-[color:var(--stone)]" title={`${energyMeta[task.energy].label} energy`}>
        <Icon size={12} />
        {energyMeta[task.energy].label}
      </span>
    </motion.div>
  );
}

export function TodayView(): JSX.Element {
  const { battery } = useTheme();
  const tasks = useLiveQuery(() => db.tasks.orderBy("createdAt").toArray(), []) ?? [];
  const open = tasks.filter((t) => !t.done);
  const topThree = open.filter((t) => t.topThree);
  const rest = open.filter((t) => !t.topThree);
  const done = tasks.filter((t) => t.done);

  return (
    <div className="mx-auto max-w-2xl px-6 pt-16">
      <header className="mb-10">
        <p className="font-mono text-[11px] uppercase tracking-widest text-[color:var(--stone)]">
          {new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
        </p>
        <h1 className="mt-2 font-serif text-4xl">Today</h1>
        <p className="mt-2 text-sm text-[color:var(--stone)]">
          {batteryMeta[battery].label} — {batteryMeta[battery].sub}
        </p>
      </header>

      <TaskInput />

      {topThree.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 font-mono text-[11px] uppercase tracking-widest text-[color:var(--sage)]">
            Calm focus — top 3
          </h2>
          <div className="space-y-1">
            <AnimatePresence>
              {topThree.map((t) => (
                <TaskRow key={t.id} task={t} />
              ))}
            </AnimatePresence>
          </div>
        </section>
      )}

      <section className="mt-10">
        <h2 className="mb-3 font-mono text-[11px] uppercase tracking-widest text-[color:var(--stone)]">
          Everything else
        </h2>
        {rest.length === 0 && topThree.length === 0 ? (
          <p className="rounded-squircle hairline px-5 py-6 text-sm text-[color:var(--stone)]">
            Nothing on the list. Enjoy the quiet — or add one small thing above.
          </p>
        ) : (
          <div className="space-y-1">
            <AnimatePresence>
              {rest.map((t) => (
                <TaskRow key={t.id} task={t} />
              ))}
            </AnimatePresence>
          </div>
        )}
      </section>

      {done.length > 0 && (
        <section className="mt-10 mb-16">
          <h2 className="mb-3 font-mono text-[11px] uppercase tracking-widest text-[color:var(--stone)]">
            Done ({done.length})
          </h2>
          <div className="space-y-1 opacity-60">
            <AnimatePresence>
              {done.map((t) => (
                <TaskRow key={t.id} task={t} />
              ))}
            </AnimatePresence>
          </div>
        </section>
      )}
    </div>
  );
}
