import { useState } from "react";
import { supabase } from "../lib/supabase";
import { Check, Loader2 } from "lucide-react";

export function WaitlistForm(): JSX.Element {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      setState("error");
      setMessage("Please enter a valid email address.");
      return;
    }
    if (!supabase) {
      setState("error");
      setMessage("The waitlist is warming up — please try again soon.");
      return;
    }
    setState("loading");
    const { error } = await supabase.from("waitlist").insert({ email });
    if (error) {
      setState("error");
      setMessage("Something went wrong. Please try again.");
      return;
    }
    setState("done");
  };

  if (state === "done") {
    return (
      <div className="mx-auto mt-8 flex max-w-md items-center justify-center gap-2 rounded-squircle bg-[color:var(--ambient)] px-6 py-4 text-[color:var(--sage)]">
        <Check size={18} />
        You're on the list. We saved a seat for you.
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mx-auto mt-8 flex max-w-md gap-2">
      <input
        type="email"
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          if (state === "error") setState("idle");
        }}
        placeholder="you@example.com"
        className="flex-1 rounded-full hairline bg-transparent px-5 py-3 text-sm placeholder:text-[color:var(--stone)] focus:ring-1 focus:ring-[color:var(--sage)]/40"
      />
      <button
        type="submit"
        disabled={state === "loading"}
        className="flex items-center gap-2 rounded-full bg-[color:var(--sage)] px-6 py-3 text-sm font-medium text-[#FAF8F3] transition-transform hover:scale-[1.03] disabled:opacity-60 dark:text-[#121210]"
      >
        {state === "loading" ? <Loader2 size={14} className="animate-spin" /> : null}
        Request invite
      </button>
      {state === "error" && (
        <p className="absolute">{message}</p>
      )}
    </form>
  );
}
