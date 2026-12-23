import api from "../services/api";

export interface DraftRecord<T = any> {
  kind: string;
  key?: string;
  title?: string;
  step?: number;
  route?: string;
  data: T;
  updatedAt: string;
}

const ROLE = "users";
const TOKEN_KEY = "userToken";
const PREFIX = "dh-draft:";

const BLOCKED = /password|passcode|^pass$|otp|one.?time|^pin$|_pin$|^pin_|cvv|cvc|card.?(no|num)|account.?(no|num)|routing|bvn|^nin$|_nin$|^nin_|token|secret|api.?key|identification|id.?number|passport|driv(er|ing).?licen|kyc/i;
const SKIP = Symbol("skip");

function clean(value: any, depth = 0): any {
  if (depth > 8) return SKIP;
  if (value === null || typeof value === "number" || typeof value === "boolean" || typeof value === "string") return value;
  if (Array.isArray(value)) return value.slice(0, 5000).map((v) => clean(v, depth + 1)).filter((v) => v !== SKIP);
  if (typeof value === "object") {
    if (typeof File !== "undefined" && (value instanceof File || value instanceof Blob)) return SKIP;
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      if (BLOCKED.test(k)) continue;
      const c = clean(v, depth + 1);
      if (c !== SKIP) out[k] = c;
    }
    return out;
  }
  return SKIP;
}

export function accountId(): string | null {
  try {
    const t = localStorage.getItem(TOKEN_KEY);
    if (!t) return null;
    const p = JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return (p.currentUser && p.currentUser._id) || p._id || p.id || null;
  } catch {
    return null;
  }
}

const localKey = (kind: string, key?: string) => {
  const id = accountId();
  return id ? `${PREFIX}${id}:${kind}:${key || "default"}` : null;
};

function readLocal<T = any>(kind: string, key?: string): DraftRecord<T> | null {
  const k = localKey(kind, key);
  if (!k) return null;
  try {
    return JSON.parse(localStorage.getItem(k) || "null");
  } catch {
    return null;
  }
}

function writeLocal(kind: string, key: string | undefined, draft: DraftRecord) {
  const k = localKey(kind, key);
  if (!k) return;
  try {
    localStorage.setItem(k, JSON.stringify(draft));
  } catch { /* storage full or blocked */ }
}

function dropLocal(kind: string, key?: string) {
  const k = localKey(kind, key);
  if (k) {
    try {
      localStorage.removeItem(k);
    } catch { /* blocked */ }
  }
}

function localAll(): DraftRecord[] {
  const id = accountId();
  if (!id) return [];
  const out: DraftRecord[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(`${PREFIX}${id}:`)) {
        try {
          const d = JSON.parse(localStorage.getItem(k) || "null");
          if (d) out.push(d);
        } catch { /* skip */ }
      }
    }
  } catch { /* blocked */ }
  return out;
}

export function peekDraft<T = any>(kind: string, key = "default"): DraftRecord<T> | null {
  return readLocal<T>(kind, key);
}

const newest = <T,>(a: DraftRecord<T> | null, b: DraftRecord<T> | null): DraftRecord<T> | null =>
  !a ? b : !b ? a : new Date(a.updatedAt) >= new Date(b.updatedAt) ? a : b;

export async function loadDraft<T = any>(kind: string, key = "default"): Promise<DraftRecord<T> | null> {
  let server: DraftRecord<T> | null = null;
  try {
    const r = await api.get(`/drafts/${ROLE}`, { params: { kind } });
    server = (r.data?.data || []).find((d: DraftRecord<T>) => d.kind === kind && (d.key || "default") === key) || null;
    const local = readLocal<T>(kind, key);
    if (local && newest(server, local) === local && local !== server) {
      api.put(`/drafts/${ROLE}`, local).catch(() => {});
    }
    return newest(server, local);
  } catch { /* offline */ }
  return readLocal<T>(kind, key);
}

export async function listDrafts(): Promise<DraftRecord[]> {
  let server: DraftRecord[] = [];
  try {
    const r = await api.get(`/drafts/${ROLE}`);
    server = r.data?.data || [];
  } catch { /* offline */ }
  const map = new Map<string, DraftRecord>();
  for (const d of [...server, ...localAll()]) {
    const k = `${d.kind}:${d.key || "default"}`;
    const best = newest(map.get(k) || null, d);
    if (best) map.set(k, best);
  }
  return [...map.values()].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export async function saveDraft({
  kind,
  key = "default",
  title = "",
  step = 0,
  route = "",
  data = {},
}: Partial<DraftRecord> & { kind: string }): Promise<boolean> {
  const c = clean(data || {});
  const draft: DraftRecord = {
    kind,
    key,
    title,
    step,
    route,
    data: c === SKIP ? {} : c,
    updatedAt: new Date().toISOString(),
  };
  writeLocal(kind, key, draft);
  try {
    await api.put(`/drafts/${ROLE}`, draft);
    return true;
  } catch {
    return false;
  }
}

export async function discardDraft(kind: string, key = "default"): Promise<void> {
  dropLocal(kind, key);
  try {
    await api.delete(`/drafts/${ROLE}/${encodeURIComponent(kind)}`, { params: { key } });
  } catch { /* removed locally */ }
}

export function clearLocalDrafts(): void {
  try {
    const ks: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX)) ks.push(k);
    }
    ks.forEach((k) => localStorage.removeItem(k));
  } catch { /* blocked */ }
}

export function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 90) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} minutes ago`;
  if (s < 86400) return `${Math.round(s / 3600)} hours ago`;
  const d = Math.round(s / 86400);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

export function keepDraftsThrough(wipe: () => void): void {
  const kept: Array<[string, string | null]> = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX)) kept.push([k, localStorage.getItem(k)]);
    }
  } catch { /* blocked */ }
  wipe();
  kept.forEach(([k, v]) => {
    if (v !== null) {
      try {
        localStorage.setItem(k, v);
      } catch { /* full */ }
    }
  });
}
