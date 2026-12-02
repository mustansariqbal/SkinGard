import { useSyncExternalStore } from "react";
import type { AnalysisResult } from "./analysis";
import type { QualityReport } from "./quality";

export interface StoredScan {
  id: string;
  createdAt: string;
  thumbnail: string;
  result: AnalysisResult;
  quality: QualityReport;
}

const KEY = "skingrad.scans.v1";
const SAVED_KEY = "skingrad.saved.v1";
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    return JSON.parse(localStorage.getItem(key) ?? "") as T;
  } catch {
    return fallback;
  }
}

let scansCache: StoredScan[] | null = null;
let savedCache: string[] | null = null;
const EMPTY: never[] = [];

export const scanStore = {
  list(): StoredScan[] {
    if (typeof window === "undefined") return EMPTY;
    if (!scansCache) scansCache = read<StoredScan[]>(KEY, []);
    return scansCache;
  },
  get(id: string) {
    return scanStore.list().find((s) => s.id === id) ?? null;
  },
  add(scan: StoredScan) {
    const next = [scan, ...scanStore.list().filter((entry) => entry.id !== scan.id)].slice(0, 30);
    localStorage.setItem(KEY, JSON.stringify(next));
    scansCache = next;
    emit();
  },
  remove(id: string) {
    const next = scanStore.list().filter((scan) => scan.id !== id);
    localStorage.setItem(KEY, JSON.stringify(next));
    scansCache = next;
    emit();
  },
  saved(): string[] {
    if (typeof window === "undefined") return EMPTY;
    if (!savedCache) savedCache = read<string[]>(SAVED_KEY, []);
    return savedCache;
  },
  toggleSaved(id: string) {
    const cur = scanStore.saved();
    savedCache = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    localStorage.setItem(SAVED_KEY, JSON.stringify(savedCache));
    emit();
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export function useScans() {
  return useSyncExternalStore(scanStore.subscribe, scanStore.list, () => EMPTY as StoredScan[]);
}
export function useSaved() {
  return useSyncExternalStore(scanStore.subscribe, scanStore.saved, () => EMPTY as string[]);
}

export async function makeThumbnail(dataUrl: string, size = 240) {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const c = document.createElement("canvas");
  const s = Math.min(img.width, img.height);
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Image unavailable");
  ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
  return c.toDataURL("image/jpeg", 0.75);
}
