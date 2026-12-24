import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect } from "react";
import { useTheme } from "../../theme";
import { motionFor } from "../../lib/motion";

export function Modal({
  open,
  onClose,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}): JSX.Element {
  const { battery } = useTheme();
  const m = motionFor(battery);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 sm:p-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={m.transition}
        >
          <div
            className="absolute inset-0 bg-black/25 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden
          />
          <motion.div
            className={`glass relative w-full ${wide ? "max-w-3xl" : "max-w-lg"} rounded-xl2 hairline shadow-lift dark:shadow-lift-dark max-h-[85vh] overflow-y-auto`}
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={m.transition}
          >
            <button
              onClick={onClose}
              className="absolute top-4 right-4 rounded-full p-2 text-[color:var(--stone)] hover:bg-[color:var(--ambient)] transition-colors"
              aria-label="Close"
            >
              <X size={16} />
            </button>
            <div className="p-8 sm:p-10">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
