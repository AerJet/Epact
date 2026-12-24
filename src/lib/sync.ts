import type { RealtimeChannel } from "@supabase/supabase-js";
import type { AuthContextValue } from "./auth-context";
import { db, uid } from "./db";
import type {
  CalendarItem,
  JournalEntry,
  Note,
  SyncStatus,
  Task,
  UserProgress,
} from "./types";
import { hasSupabase, supabase } from "./supabase";

let syncTimer: ReturnType<typeof setTimeout> | null = null;
let channel: RealtimeChannel | null = null;

export function scheduleSync(status: (s: SyncStatus) => void, ctx: AuthContextValue): void {
  if (!hasSupabase() || !ctx.user) return;
  if (syncTimer) clearTimeout(syncTimer);
  status("syncing");
  syncTimer = setTimeout(() => {
    void pushAll(ctx).then((ok) => status(ok ? "synced" : "error"));
  }, 1200);
}

async function pushAll(ctx: AuthContextValue): Promise<boolean> {
  if (!supabase || !ctx.user) return false;
  const uidv = ctx.user.id;
  try {
    const [tasks, notes, entries, items, progress] = await Promise.all([
      db.tasks.toArray(),
      db.notes.toArray(),
      db.journalEntries.toArray(),
      db.calendarItems.toArray(),
      db.userProgress.toArray(),
    ]);

    const mapTask = (t: Task) => ({
      id: t.id, user_id: uidv, title: t.title, done: t.done,
      energy: t.energy, top_three: t.topThree, due_date: t.dueDate,
      created_at: t.createdAt, completed_at: t.completedAt,
    });
    const mapNote = (n: Note) => ({
      id: n.id, user_id: uidv, title: n.title, content: n.content,
      icon: n.icon, cover_tint: n.coverTint, pinned: n.pinned,
      tldr: n.tldr, created_at: n.createdAt, updated_at: n.updatedAt,
    });
    const mapEntry = (j: JournalEntry) => ({
      id: j.id, user_id: uidv, date: j.date, prompt: j.prompt,
      content: j.content, mood: j.mood, created_at: j.createdAt,
    });
    const mapItem = (c: CalendarItem) => ({
      id: c.id, user_id: uidv, date: c.date, text: c.text, kind: c.kind,
      stamp: c.stamp, color: c.color, x: c.x, y: c.y, created_at: c.createdAt,
    });
    const mapProgress = (p: UserProgress) => ({
      id: p.id, user_id: uidv, xp: p.xp, streak: p.streak, updated_at: p.updatedAt,
    });

    const ops = [
      supabase.from("tasks").upsert(tasks.map(mapTask), { onConflict: "id" }),
      supabase.from("notes").upsert(notes.map(mapNote), { onConflict: "id" }),
      supabase.from("journal_entries").upsert(entries.map(mapEntry), { onConflict: "id" }),
      supabase.from("calendar_items").upsert(items.map(mapItem), { onConflict: "id" }),
      supabase.from("user_progress").upsert(progress.map(mapProgress), { onConflict: "id" }),
    ];
    const results = await Promise.all(ops);
    return results.every((r) => !r.error);
  } catch {
    return false;
  }
}

async function pullAll(ctx: AuthContextValue): Promise<void> {
  if (!supabase || !ctx.user) return;
  const uidv = ctx.user.id;
  const [tasks, notes, entries, items, progress] = await Promise.all([
    supabase.from("tasks").select("*").eq("user_id", uidv),
    supabase.from("notes").select("*").eq("user_id", uidv),
    supabase.from("journal_entries").select("*").eq("user_id", uidv),
    supabase.from("calendar_items").select("*").eq("user_id", uidv),
    supabase.from("user_progress").select("*").eq("user_id", uidv),
  ]);
  if (tasks.error || notes.error || entries.error || items.error || progress.error) return;

  const localTaskIds = new Set((await db.tasks.toArray()).map((t) => t.id));
  const cloudTasks: Task[] = (tasks.data ?? []).map((r: Record<string, unknown>) => ({
    id: r.id as string,
    title: r.title as string,
    done: r.done as boolean,
    energy: (r.energy as Task["energy"]) ?? "medium",
    topThree: (r.top_three as boolean) ?? false,
    createdAt: r.created_at as string,
    completedAt: (r.completed_at as string | null) ?? null,
    dueDate: (r.due_date as string | null) ?? null,
  }));
  const newTasks = cloudTasks.filter((t) => !localTaskIds.has(t.id));
  if (newTasks.length) await db.tasks.bulkPut(newTasks);

  const localNoteIds = new Set((await db.notes.toArray()).map((n) => n.id));
  const cloudNotes: Note[] = (notes.data ?? []).map((r: Record<string, unknown>) => ({
    id: r.id as string,
    title: r.title as string,
    content: (r.content as string) ?? "",
    icon: (r.icon as string) ?? "",
    coverTint: (r.cover_tint as string) ?? "",
    pinned: (r.pinned as boolean) ?? false,
    tldr: (r.tldr as string) ?? "",
    createdAt: r.created_at as string,
    updatedAt: r.updated_at as string,
  }));
  const newNotes = cloudNotes.filter((n) => !localNoteIds.has(n.id));
  if (newNotes.length) await db.notes.bulkPut(newNotes);

  const localEntryIds = new Set((await db.journalEntries.toArray()).map((j) => j.id));
  const cloudEntries: JournalEntry[] = (entries.data ?? []).map((r: Record<string, unknown>) => ({
    id: r.id as string,
    date: r.date as string,
    prompt: (r.prompt as string) ?? "",
    content: (r.content as string) ?? "",
    mood: (r.mood as string) ?? "",
    createdAt: r.created_at as string,
  }));
  const newEntries = cloudEntries.filter((j) => !localEntryIds.has(j.id));
  if (newEntries.length) await db.journalEntries.bulkPut(newEntries);

  const localItemIds = new Set((await db.calendarItems.toArray()).map((c) => c.id));
  const cloudItems: CalendarItem[] = (items.data ?? []).map((r: Record<string, unknown>) => ({
    id: r.id as string,
    date: r.date as string,
    text: (r.text as string) ?? "",
    kind: (r.kind as CalendarItem["kind"]) ?? "sticky",
    stamp: (r.stamp as CalendarItem["stamp"]) ?? null,
    color: (r.color as string) ?? "#e8e4d8",
    x: (r.x as number) ?? 0,
    y: (r.y as number) ?? 0,
    createdAt: r.created_at as string,
  }));
  const newItems = cloudItems.filter((c) => !localItemIds.has(c.id));
  if (newItems.length) await db.calendarItems.bulkPut(newItems);

  const cloudProgress: UserProgress[] = (progress.data ?? []).map((r: Record<string, unknown>) => ({
    id: r.id as string,
    xp: (r.xp as number) ?? 0,
    streak: (r.streak as number) ?? 0,
    updatedAt: r.updated_at as string,
  }));
  const localProgressIds = new Set((await db.userProgress.toArray()).map((p) => p.id));
  const newProgress = cloudProgress.filter((p) => !localProgressIds.has(p.id));
  if (newProgress.length) await db.userProgress.bulkPut(newProgress);
}

export async function mergeGuestDataIntoUser(ctx: AuthContextValue): Promise<void> {
  if (!supabase || !ctx.user) return;
  const uidv = ctx.user.id;
  const [tasks, notes, entries, items, progress] = await Promise.all([
    db.tasks.toArray(),
    db.notes.toArray(),
    db.journalEntries.toArray(),
    db.calendarItems.toArray(),
    db.userProgress.toArray(),
  ]);
  await Promise.all([
    tasks.length &&
      supabase.from("tasks").upsert(
        tasks.map((t) => ({
          id: t.id, user_id: uidv, title: t.title, done: t.done,
          energy: t.energy, top_three: t.topThree, due_date: t.dueDate,
          created_at: t.createdAt, completed_at: t.completedAt,
        })),
        { onConflict: "id" },
      ),
    notes.length &&
      supabase.from("notes").upsert(
        notes.map((n) => ({
          id: n.id, user_id: uidv, title: n.title, content: n.content,
          icon: n.icon, cover_tint: n.coverTint, pinned: n.pinned,
          tldr: n.tldr, created_at: n.createdAt, updated_at: n.updatedAt,
        })),
        { onConflict: "id" },
      ),
    entries.length &&
      supabase.from("journal_entries").upsert(
        entries.map((j) => ({
          id: j.id, user_id: uidv, date: j.date, prompt: j.prompt,
          content: j.content, mood: j.mood, created_at: j.createdAt,
        })),
        { onConflict: "id" },
      ),
    items.length &&
      supabase.from("calendar_items").upsert(
        items.map((c) => ({
          id: c.id, user_id: uidv, date: c.date, text: c.text, kind: c.kind,
          stamp: c.stamp, color: c.color, x: c.x, y: c.y, created_at: c.createdAt,
        })),
        { onConflict: "id" },
      ),
    progress.length &&
      supabase.from("user_progress").upsert(
        progress.map((p) => ({
          id: p.id, user_id: uidv, xp: p.xp, streak: p.streak, updated_at: p.updatedAt,
        })),
        { onConflict: "id" },
      ),
  ].map((p) => Promise.resolve(p)));
}

export function subscribeRealtime(
  ctx: AuthContextValue,
  status: (s: SyncStatus) => void,
): void {
  if (!supabase || !ctx.user) return;
  if (channel) {
    void channel.unsubscribe();
    channel = null;
  }
  channel = supabase
    .channel(`epact-${ctx.user.id}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "tasks", filter: `user_id=eq.${ctx.user.id}` },
      () => {
        void pullAll(ctx).then(() => status("synced"));
      },
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "notes", filter: `user_id=eq.${ctx.user.id}` },
      () => {
        void pullAll(ctx).then(() => status("synced"));
      },
    )
    .subscribe();
}

export function teardownRealtime(): void {
  if (channel) {
    void channel.unsubscribe();
    channel = null;
  }
}

export function makeGuestSeed(): void {
  void (async () => {
    const count = await db.tasks.count();
    if (count > 0) return;
    const now = new Date().toISOString();
    await db.tasks.bulkAdd([
      { id: uid(), title: "Drink a glass of water", done: false, energy: "light", topThree: true, createdAt: now, completedAt: null, dueDate: null },
      { id: uid(), title: "Sketch the week ahead", done: false, energy: "medium", topThree: true, createdAt: now, completedAt: null, dueDate: null },
      { id: uid(), title: "Read one chapter", done: false, energy: "deep", topThree: false, createdAt: now, completedAt: null, dueDate: null },
    ]);
    const welcomeId = uid();
    await db.notes.add({
      id: welcomeId,
      title: "Welcome to Epact",
      icon: "🌿",
      coverTint: "sage",
      pinned: true,
      tldr: "A calm, local-first workspace. Press [[ to link notes, / for commands, and select text to send it to Today.",
      content: "Epact is built around your battery, not a ticking clock.\n\n## Quick start\n- Press `/` in the editor for slash commands\n- Type `[[` to link to another note\n- Select any sentence and send it to Today\n- Press `M` for the lo-fi soundscape\n- Press `Cmd/Ctrl + K` to search everything\n\nYour data lives in your browser first. Sign in when you're ready to sync it to the cloud.\n\nRelated: [[Your second note]]",
      createdAt: now,
      updatedAt: now,
    });
    await db.notes.add({
      id: uid(),
      title: "Your second note",
      icon: "🌾",
      coverTint: "warm",
      pinned: false,
      tldr: "Wikilinks make the garden grow.",
      content: "This note is linked from Welcome to Epact.\n\nTry the backlinks footer below the page.",
      createdAt: now,
      updatedAt: now,
    });
    const existing = await db.userProgress.get("local");
    if (!existing) {
      await db.userProgress.add({ id: "local", xp: 40, streak: 1, updatedAt: now });
    }
  })();
}
