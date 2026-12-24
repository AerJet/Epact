import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { useState } from "react";
import { Modal } from "../components/ui/Modal";
import { motionFor } from "../lib/motion";
import { useTheme } from "../theme";

const reflections = [
  "Name one thing that went gently today.",
  "What would 'enough' look like right now?",
  "If your battery were a weather report, what would it say?",
  "What can safely wait until tomorrow?",
  "Who or what restored a little energy today?",
];

export function GentleBoost({ open, onClose }: { open: boolean; onClose: () => void }): JSX.Element {
  const { battery } = useTheme();
  const m = motionFor(battery);
  const [prompt] = useState(() => reflections[Math.floor(Math.random() * reflections.length)]);
  const [answer, setAnswer] = useState("");
  const [saved, setSaved] = useState(false);

  const save = () => {
    if (!answer.trim()) return;
    setSaved(true);
    setTimeout(onClose, 1400);
  };

  return (
    <Modal open={open} onClose={onClose}>
      <div className="flex items-center gap-2 mb-6">
        <Sparkles size={17} className="text-[color:var(--sage)]" />
        <h2 className="font-serif text-2xl">Gentle Boost</h2>
      </div>
      <p className="font-serif text-xl italic leading-snug">{prompt}</p>
      {saved ? (
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={m.transition}
          className="mt-6 rounded-squircle bg-[color:var(--ambient)] px-4 py-3 text-sm text-[color:var(--sage)]"
        >
          Noted, gently. Your garden grew a little.
        </motion.p>
      ) : (
        <>
          <textarea
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            rows={3}
            placeholder="A sentence is plenty…"
            className="mt-6 w-full resize-none rounded-squircle hairline px-4 py-3 text-sm placeholder:text-[color:var(--stone)]"
          />
          <button
            onClick={save}
            className="mt-4 w-full rounded-full bg-[color:var(--sage)] py-3 text-sm font-medium text-[#FAF8F3] dark:text-[#121210]"
          >
            Save reflection
          </button>
        </>
      )}
    </Modal>
  );
}
