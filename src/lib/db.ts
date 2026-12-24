import Dexie, { type Table } from "dexie";
import type {
  CalendarItem,
  JournalEntry,
  Note,
  Task,
  UserProgress,
} from "./types";

export class EpactDB extends Dexie {
  tasks!: Table<Task, string>;
  notes!: Table<Note, string>;
  journalEntries!: Table<JournalEntry, string>;
  calendarItems!: Table<CalendarItem, string>;
  userProgress!: Table<UserProgress, string>;

  constructor() {
    super("epact");
    this.version(1).stores({
      tasks: "id, done, dueDate, createdAt",
      notes: "id, title, pinned, updatedAt",
      journalEntries: "id, date, createdAt",
      calendarItems: "id, date, kind",
      userProgress: "id, updatedAt",
    });
  }
}

export const db = new EpactDB();

export function uid(): string {
  return crypto.randomUUID();
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}
