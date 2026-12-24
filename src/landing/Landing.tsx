import { motion } from "framer-motion";
import {
  ArrowRight,
  BatteryCharging,
  BookOpen,
  Calendar,
  Check,
  Cloud,
  Command,
  FileText,
  Feather,
  ListTodo,
  Radio,
  ShieldCheck,
  Sparkles,
  Timer,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BatterySwitcher, batteryMeta } from "../components/ui/BatterySwitcher";
import { LandingModals } from "./LandingModals";
import { WaitlistForm } from "./WaitlistForm";
import { motionFor } from "../lib/motion";
import type { BatteryMode } from "../lib/types";
import { ambientGlow } from "../lib/motion";
import { useTheme } from "../theme";

const sampleTasks: Record<BatteryMode, { title: string; energy: string }[]> = {
  low: [
    { title: "Drink a glass of water", energy: "Light" },
    { title: "Tidy one small corner", energy: "Light" },
    { title: "Reply to a kind message", energy: "Light" },
  ],
  steady: [
    { title: "Sketch the week ahead", energy: "Medium" },
    { title: "Write today's journal entry", energy: "Medium" },
    { title: "Clear the inbox to zero", energy: "Light" },
  ],
  deep: [
    { title: "Draft the quarterly essay", energy: "Deep" },
    { title: "Design review, uninterrupted", energy: "Deep" },
    { title: "Read one full chapter", energy: "Deep" },
  ],
};

const bento = [
  {
    icon: FileText,
    title: "Full-page markdown notes",
    body: "A centered, editorial writing canvas with slash commands, [[wikilinks]] and backlinks. Craft-grade writing, zero clutter.",
    span: "md:col-span-2 md:row-span-2",
    tall: true,
  },
  {
    icon: Calendar,
    title: "Paper calendar, ink stamps",
    body: "Drag pastel stickies across a soft paper grid. Press DONE, FLOW or REST like a real ink stamp.",
    span: "",
    tall: false,
  },
  {
    icon: Radio,
    title: "Offline lo-fi soundscape",
    body: "Warm brown noise, gentle rain, ambient pads and 8-bit chiptune, generated on your device. No stream, no tracking.",
    span: "",
    tall: false,
  },
  {
    icon: Sparkles,
    title: "Zero-decay XP garden",
    body: "Your progress is a garden, not a streak to lose. Nothing withers when life gets loud.",
    span: "md:col-span-2",
    tall: false,
  },
];

export default function Landing(): JSX.Element {
  const { battery, theme, toggleTheme } = useTheme();
  const m = motionFor(battery);
  const [modal, setModal] = useState<null | "manifesto" | "pricing" | "portability">(null);
  const tasks = useMemo(() => sampleTasks[battery], [battery]);

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <motion.div
        aria-hidden
        className="pointer-events-none fixed inset-0 ambient-glow"
        animate={{ backgroundColor: "transparent" }}
      >
        <motion.div
          className="absolute inset-0"
          animate={{ background: `radial-gradient(60rem 40rem at 50% -12rem, ${ambientGlow[battery]}, transparent 65%), radial-gradient(48rem 34rem at 82% 8rem, ${ambientGlow[battery]}, transparent 60%)` }}
          transition={m.transition}
        />
      </motion.div>

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <a href="#/" className="flex items-center gap-2">
          <EpactMark />
          <span className="font-serif text-xl tracking-wide">Epact</span>
        </a>
        <nav className="flex items-center gap-1 sm:gap-2">
          <LandingNavButton onClick={() => setModal("manifesto")}>Manifesto</LandingNavButton>
          <LandingNavButton onClick={() => setModal("pricing")}>Pricing</LandingNavButton>
          <button
            onClick={toggleTheme}
            className="rounded-full px-3 py-2 text-sm text-[color:var(--stone)] hover:bg-[color:var(--ambient)] transition-colors"
            aria-label="Toggle theme"
          >
            {theme === "alabaster" ? "Obsidian" : "Alabaster"}
          </button>
          <Link
            to="/app"
            className="ml-1 flex items-center gap-2 rounded-full bg-[color:var(--sage)] px-4 py-2 text-sm font-medium text-[#FAF8F3] transition-transform hover:scale-[1.03] dark:text-[#121210]"
          >
            Open your workspace <ArrowRight size={14} />
          </Link>
        </nav>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-6">
        <section className="flex flex-col items-center pt-16 pb-24 text-center sm:pt-24">
          <motion.div
            initial={{ opacity: 0, y: 24, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ ...m.transition, delay: 0 }}
            className="mb-6 flex items-center gap-2 rounded-full hairline px-4 py-1.5 text-xs font-medium text-[color:var(--stone)]"
          >
            <Feather size={13} className="text-[color:var(--sage)]" />
            Early access — calm productivity, local-first
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 24, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ ...m.transition, delay: 0.08 * 1 }}
            className="max-w-3xl font-serif text-5xl leading-[1.08] sm:text-7xl"
          >
            Built around your battery,
            <br />
            <span className="italic text-[color:var(--sage)]">not a ticking clock.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 24, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ ...m.transition, delay: 0.08 * 2 }}
            className="mt-6 max-w-xl text-lg text-[color:var(--stone)]"
          >
            Epact is a notes, calendar, journal and tasks suite that adapts its pace to
            the energy you actually have today.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 24, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ ...m.transition, delay: 0.08 * 3 }}
            className="mt-10 flex flex-col items-center gap-4 sm:flex-row"
          >
            <Link
              to="/app"
              className="group flex items-center gap-2 rounded-full bg-[color:var(--sage)] px-7 py-3.5 text-base font-medium text-[#FAF8F3] transition-all hover:shadow-lift dark:text-[#121210]"
            >
              Open your workspace
              <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
            </Link>
            <button
              onClick={() => setModal("manifesto")}
              className="rounded-full hairline px-7 py-3.5 text-base text-[color:var(--stone)] hover:bg-[color:var(--ambient)] transition-colors"
            >
              Read the manifesto
            </button>
          </motion.div>

          <HeroShowcase tasks={tasks} battery={battery} />
        </section>

        <Bento />

        <Comparison />

        <section className="mx-auto max-w-2xl py-24 text-center">
          <h2 className="font-serif text-4xl">Join the early access list</h2>
          <p className="mt-3 text-[color:var(--stone)]">
            Epact is inviting a small group of calm builders. Leave your email and we'll
            save you a seat.
          </p>
          <WaitlistForm />
        </section>
      </main>

      <footer className="relative z-10 mx-auto max-w-6xl px-6 pb-12">
        <div className="flex flex-col items-center justify-between gap-4 border-t pt-8 text-sm text-[color:var(--stone)] sm:flex-row">
          <span className="flex items-center gap-2">
            <EpactMark size={18} /> Epact — built around your battery
          </span>
          <div className="flex gap-6">
            <button onClick={() => setModal("manifesto")} className="hover:text-[color:var(--ink)]">Manifesto</button>
            <button onClick={() => setModal("pricing")} className="hover:text-[color:var(--ink)]">Pricing</button>
            <button onClick={() => setModal("portability")} className="hover:text-[color:var(--ink)]">Import & portability</button>
          </div>
        </div>
      </footer>

      <LandingModals modal={modal} onClose={() => setModal(null)} />
    </div>
  );
}

function LandingNavButton({
  children,
  onClick,
}: {
  children: React.ReactNode;
  onClick: () => void;
}): JSX.Element {
  return (
    <button
      onClick={onClick}
      className="rounded-full px-3 py-2 text-sm text-[color:var(--stone)] hover:bg-[color:var(--ambient)] hover:text-[color:var(--ink)] transition-colors"
    >
      {children}
    </button>
  );
}

function EpactMark({ size = 26 }: { size?: number }): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="16" fill="#FAF8F3" />
      <rect x="14" y="22" width="28" height="22" rx="6" fill="none" stroke="#3D6B4C" strokeWidth="3.2" />
      <rect x="20" y="16" width="10" height="5" rx="2" fill="#3D6B4C" />
      <path d="M31 46c0-9 4-15 12-18-1 9-4 15-12 18z" fill="#3D6B4C" />
      <path d="M31 46c-5-3-8-7-9-12 6 1 9 4 9 12z" fill="#3D6B4C" opacity="0.75" />
    </svg>
  );
}

function HeroShowcase({
  tasks,
  battery,
}: {
  tasks: { title: string; energy: string }[];
  battery: BatteryMode;
}): JSX.Element {
  const m = motionFor(battery);
  return (
    <motion.div
      initial={{ opacity: 0, y: 24, filter: "blur(6px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ ...m.transition, delay: 0.08 * 4 }}
      className="mt-20 w-full max-w-3xl"
    >
      <div className="glass rounded-xl2 hairline shadow-lift dark:shadow-lift-dark p-6 sm:p-8 text-left">
        <div className="flex flex-col gap-6 sm:flex-row">
          <div className="sm:w-52 shrink-0">
            <p className="mb-3 font-mono text-[11px] uppercase tracking-widest text-[color:var(--stone)]">
              Try the pace
            </p>
            <BatterySwitcher compact />
          </div>
          <div className="flex-1">
            <div className="mb-4 flex items-center justify-between">
              <p className="font-mono text-[11px] uppercase tracking-widest text-[color:var(--stone)]">
                What matters right now?
              </p>
              <span className="font-mono text-[11px] text-[color:var(--stone)]">
                {batteryMeta[battery].label}
              </span>
            </div>
            <div className="space-y-2">
              {tasks.map((t) => (
                <motion.div
                  key={t.title}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={m.transition}
                  className="flex items-center gap-3 rounded-squircle bg-[color:var(--ambient)] px-4 py-3"
                >
                  <Check size={14} className="text-[color:var(--sage)]" />
                  <span className="flex-1 text-sm">{t.title}</span>
                  <span className="rounded-full hairline px-2.5 py-0.5 font-mono text-[10px] text-[color:var(--stone)]">
                    {t.energy}
                  </span>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function Bento(): JSX.Element {
  const { battery } = useTheme();
  const m = motionFor(battery);
  return (
    <section className="py-16">
      <motion.h2
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={m.transition}
        className="mb-10 text-center font-serif text-4xl"
      >
        Everything you need. Nothing you don't.
      </motion.h2>
      <div className="grid auto-rows-[minmax(180px,auto)] grid-cols-1 gap-4 md:grid-cols-3">
        {bento.map((card) => (
          <motion.div
            key={card.title}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={m.transition}
            whileHover={{ y: -4 }}
            className={`glass rounded-xl2 hairline p-6 ${card.span}`}
          >
            <card.icon size={20} className="mb-4 text-[color:var(--sage)]" />
            <h3 className="font-serif text-2xl">{card.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[color:var(--stone)]">{card.body}</p>
            {card.tall && (
              <div className="mt-6 rounded-squircle bg-[color:var(--ambient)] p-4 font-mono text-xs text-[color:var(--stone)]">
                <p className="mb-2 text-[color:var(--ink)]">/ SLASH COMMANDS</p>
                <p>/todo · /heading · /quote · /callout</p>
                <p>/divider · /date · /tldr</p>
                <p className="mt-2 text-[color:var(--ink)]">[[Wikilinks]] → backlinks</p>
              </div>
            )}
          </motion.div>
        ))}
      </div>
    </section>
  );
}

const traditional = [
  "Slow cloud spinners before anything loads",
  "Database setup fatigue before day one",
  "Overdue red badges and anxiety by design",
  "Your attention sold back to you as analytics",
];

const epact = [
  "Instant local-first launch — your data is already there",
  "Zero setup — open it and start writing",
  "Energy-aware flow instead of overdue shaming",
  "Your notes exportable in one click, forever",
];

function Comparison(): JSX.Element {
  const { battery } = useTheme();
  const m = motionFor(battery);
  return (
    <section className="py-16">
      <motion.h2
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={m.transition}
        className="mb-10 text-center font-serif text-4xl"
      >
        Why switch from heavy workspaces
      </motion.h2>
      <div className="grid gap-4 md:grid-cols-2">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={m.transition}
          className="rounded-xl2 hairline p-8"
        >
          <p className="mb-6 font-mono text-[11px] uppercase tracking-widest text-[color:var(--stone)]">
            Traditional all-in-one tools
          </p>
          <ul className="space-y-4">
            {traditional.map((t) => (
              <li key={t} className="flex gap-3 text-[color:var(--stone)]">
                <Timer size={16} className="mt-0.5 shrink-0 opacity-60" /> {t}
              </li>
            ))}
          </ul>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={m.transition}
          className="glass rounded-xl2 hairline shadow-lift dark:shadow-lift-dark p-8"
        >
          <p className="mb-6 font-mono text-[11px] uppercase tracking-widest text-[color:var(--sage)]">
            Epact v2
          </p>
          <ul className="space-y-4">
            {epact.map((t) => (
              <li key={t} className="flex gap-3">
                <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[color:var(--sage)]" /> {t}
              </li>
            ))}
          </ul>
        </motion.div>
      </div>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-mono text-[color:var(--stone)]">
        <span className="flex items-center gap-1.5"><ListTodo size={12} /> Tasks</span>
        <span className="flex items-center gap-1.5"><FileText size={12} /> Notes</span>
        <span className="flex items-center gap-1.5"><Calendar size={12} /> Calendar</span>
        <span className="flex items-center gap-1.5"><BookOpen size={12} /> Journal</span>
        <span className="flex items-center gap-1.5"><BatteryCharging size={12} /> Energy-aware</span>
        <span className="flex items-center gap-1.5"><Cloud size={12} /> Local-first sync</span>
        <span className="flex items-center gap-1.5"><Command size={12} /> Cmd+K everything</span>
      </div>
    </section>
  );
}
