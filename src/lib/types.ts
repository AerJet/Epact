export type BatteryMode = "low" | "steady" | "deep";

export type EnergyLevel = "light" | "medium" | "deep";

export interface Task {
  id: string;
  title: string;
  done: boolean;
  energy: EnergyLevel;
  topThree: boolean;
  createdAt: string;
  completedAt: string | null;
  dueDate: string | null;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  icon: string;
  coverTint: string;
  pinned: boolean;
  tldr: string;
  createdAt: string;
  updatedAt: string;
}

export interface JournalEntry {
  id: string;
  date: string;
  prompt: string;
  content: string;
  mood: string;
  createdAt: string;
}

export interface CalendarItem {
  id: string;
  date: string;
  text: string;
  kind: "sticky" | "stamp";
  stamp: "DONE" | "FLOW" | "REST" | null;
  color: string;
  x: number;
  y: number;
  createdAt: string;
}

export interface UserProgress {
  id: string;
  xp: number;
  streak: number;
  updatedAt: string;
}

export interface WaitlistEntry {
  email: string;
  createdAt: string;
}

export type SyncStatus = "local" | "synced" | "syncing" | "error";
