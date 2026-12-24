import { useState } from "react";
import { Modal } from "../components/ui/Modal";
import { PortabilityModal } from "../workspace/PortabilityModal";

const tiers = [
  {
    name: "Epact Free",
    price: "$0",
    tagline: "The whole calm core, forever",
    features: [
      "Full-page markdown notes",
      "Today, calendar & journal",
      "Offline lo-fi soundscape",
      "Local-first storage",
      "One-click export",
    ],
    cta: "Start free",
    highlight: false,
  },
  {
    name: "Epact Air",
    price: "$4",
    per: "/mo",
    tagline: "Sync and flow, everywhere",
    features: [
      "Everything in Free",
      "Encrypted cloud sync",
      "Realtime across devices",
      "Notion & markdown import",
      "Gentle Boost reflections",
    ],
    cta: "Join waitlist",
    highlight: true,
  },
  {
    name: "Epact Ultimus",
    price: "$9",
    per: "/mo",
    tagline: "For teams that breathe",
    features: [
      "Everything in Air",
      "Shared gardens & spaces",
      "Priority support, human",
      "Early access to new rituals",
    ],
    cta: "Join waitlist",
    highlight: false,
  },
];

export function PricingContent(): JSX.Element {
  return (
    <div>
      <h2 className="font-serif text-3xl">Simple, calm pricing</h2>
      <p className="mt-2 text-sm text-[color:var(--stone)]">
        No seats-per-feature gymnastics. Pick the pace that fits.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {tiers.map((t) => (
          <div
            key={t.name}
            className={`rounded-squircle p-6 ${
              t.highlight
                ? "bg-[color:var(--ambient)] hairline ring-1 ring-[color:var(--sage)]/30"
                : "hairline"
            }`}
          >
            <p className="font-mono text-[11px] uppercase tracking-widest text-[color:var(--stone)]">
              {t.name}
            </p>
            <p className="mt-3 font-serif text-4xl">
              {t.price}
              {t.per && <span className="text-sm text-[color:var(--stone)]">{t.per}</span>}
            </p>
            <p className="mt-2 text-sm text-[color:var(--stone)]">{t.tagline}</p>
            <ul className="mt-5 space-y-2.5 text-sm">
              {t.features.map((f) => (
                <li key={f} className="flex gap-2">
                  <span className="text-[color:var(--sage)]">·</span> {f}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ManifestoContent(): JSX.Element {
  return (
    <div className="max-w-prose">
      <h2 className="font-serif text-3xl">The Epact Manifesto</h2>
      <div className="mt-6 space-y-5 text-[15px] leading-relaxed text-[color:var(--stone)]">
        <p className="font-serif text-xl italic text-[color:var(--ink)]">
          Software should meet you at the energy you have, not the energy it wishes you had.
        </p>
        <p>
          Productivity tools have become slot machines of obligation: red badges, overdue
          counts, streak shaming. They treat your day as a debt you keep failing to repay.
        </p>
        <p>
          Epact is built on a different contract. Your work lives on your device first.
          The interface moves at the pace of your battery. Progress is a garden that
          never withers. Nothing here will ever guilt you into opening it.
        </p>
        <p>
          We believe in fewer inputs, softer feedback, honest storage, and the quiet
          luxury of software that ends its workday when you do.
        </p>
      </div>
    </div>
  );
}

export function LandingModals({
  modal,
  onClose,
}: {
  modal: null | "manifesto" | "pricing" | "portability";
  onClose: () => void;
}): JSX.Element {
  const [confirmed, setConfirmed] = useState(false);
  return (
    <>
      <Modal open={modal === "manifesto"} onClose={onClose}>
        <ManifestoContent />
      </Modal>
      <Modal open={modal === "pricing"} onClose={onClose} wide>
        <PricingContent />
      </Modal>
      <PortabilityModal
        open={modal === "portability"}
        onClose={() => {
          setConfirmed(false);
          onClose();
        }}
      />
      {confirmed && null}
    </>
  );
}
