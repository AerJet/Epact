import { motion } from "framer-motion";
import { Moon, Pause, Play, Radio as RadioIcon, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { motionFor } from "../lib/motion";
import { useTheme } from "../theme";

type Scene = "brown" | "rain" | "pads" | "chiptune";

const scenes: { id: Scene; label: string; desc: string }[] = [
  { id: "brown", label: "Warm brown noise", desc: "Deep, soft rumble" },
  { id: "rain", label: "Gentle rain", desc: "Filtered droplets on glass" },
  { id: "pads", label: "Ambient pads", desc: "Slow, warm chords" },
  { id: "chiptune", label: "8-bit chiptune", desc: "Tiny, kind melodies" },
];

export function LoFiRadio({ open }: { open: boolean }): JSX.Element {
  const { battery } = useTheme();
  const m = motionFor(battery);
  const [playing, setPlaying] = useState<Scene | null>(null);
  const [volume, setVolume] = useState(0.4);
  const ctxRef = useRef<AudioContext | null>(null);
  const nodesRef = useRef<{ gain: GainNode; stop: () => void } | null>(null);

  const stopAll = () => {
    if (nodesRef.current) {
      nodesRef.current.stop();
      nodesRef.current = null;
    }
  };

  const start = (scene: Scene) => {
    stopAll();
    if (!ctxRef.current) {
      ctxRef.current = new AudioContext();
    }
    const ctx = ctxRef.current;
    void ctx.resume();

    const gain = ctx.createGain();
    gain.gain.value = volume;
    gain.connect(ctx.destination);

    const nodes: AudioNode[] = [];
    const stopFns: (() => void)[] = [];

    if (scene === "brown") {
      const bufferSize = ctx.sampleRate * 4;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut * 3.5;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.connect(gain);
      src.start();
      nodes.push(src);
      stopFns.push(() => src.stop());
    } else if (scene === "rain") {
      const bufferSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1400;
      filter.Q.value = 0.6;
      src.connect(filter);
      filter.connect(gain);
      src.start();
      nodes.push(src, filter);
      stopFns.push(() => src.stop());
    } else if (scene === "pads") {
      const freqs = [174.6, 220, 261.6, 329.6];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.value = f;
        osc.detune.value = idx * 3;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 0.05 + idx * 0.017;
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = 2;
        lfo.connect(lfoGain);
        lfoGain.connect(osc.detune);
        const g = ctx.createGain();
        g.gain.value = 0.12;
        osc.connect(g);
        g.connect(gain);
        osc.start();
        lfo.start();
        nodes.push(osc, lfo, g, lfoGain);
        stopFns.push(() => {
          osc.stop();
          lfo.stop();
        });
      });
    } else {
      const scale = [523.25, 587.33, 659.25, 783.99, 880];
      let step = 0;
      const interval = setInterval(() => {
        if (!ctxRef.current || ctxRef.current.state !== "running") return;
        const note = scale[step % scale.length];
        const osc = ctxRef.current.createOscillator();
        osc.type = "square";
        osc.frequency.value = note;
        const g = ctxRef.current.createGain();
        g.gain.setValueAtTime(0.06, ctxRef.current.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctxRef.current.currentTime + 0.3);
        osc.connect(g);
        g.connect(gain);
        osc.start();
        osc.stop(ctxRef.current.currentTime + 0.32);
        step += Math.random() > 0.7 ? 2 : 1;
      }, 420);
      stopFns.push(() => clearInterval(interval));
    }

    nodesRef.current = {
      gain,
      stop: () => {
        stopFns.forEach((f) => f());
        nodes.forEach((n) => n.disconnect());
        gain.disconnect();
      },
    };
  };

  useEffect(() => {
    if (nodesRef.current) nodesRef.current.gain.gain.value = volume;
  }, [volume]);

  useEffect(() => () => stopAll(), []);

  const toggle = (scene: Scene) => {
    if (playing === scene) {
      stopAll();
      setPlaying(null);
    } else {
      start(scene);
      setPlaying(scene);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={open ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
      transition={m.transition}
      className={`glass fixed bottom-24 right-6 z-50 w-80 rounded-xl2 hairline p-6 shadow-lift dark:shadow-lift-dark ${
        open ? "pointer-events-auto" : "pointer-events-none"
      }`}
    >
      <div className="mb-5 flex items-center gap-2">
        <RadioIcon size={16} className="text-[color:var(--sage)]" />
        <h2 className="font-serif text-xl">Lo-Fi Radio</h2>
        <span className="ml-auto font-mono text-[10px] uppercase tracking-widest text-[color:var(--stone)]">
          Offline
        </span>
      </div>

      <div className="space-y-1">
        {scenes.map((s) => (
          <button
            key={s.id}
            onClick={() => toggle(s.id)}
            className={`flex w-full items-center gap-3 rounded-squircle px-4 py-2.5 text-left transition-colors ${
              playing === s.id ? "bg-[color:var(--ambient)]" : "hover:bg-[color:var(--ambient)]"
            }`}
          >
            {playing === s.id ? (
              <Pause size={15} className="text-[color:var(--sage)]" />
            ) : (
              <Play size={15} className="text-[color:var(--stone)]" />
            )}
            <span className="flex-1">
              <span className="block text-sm">{s.label}</span>
              <span className="block text-[11px] text-[color:var(--stone)]">{s.desc}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="mt-5 flex items-center gap-3">
        <Volume2 size={14} className="text-[color:var(--stone)]" />
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          className="flex-1 accent-[color:var(--sage)]"
        />
        <Moon size={14} className="text-[color:var(--stone)]" />
      </div>
    </motion.div>
  );
}
