/**
 * Drafts: "continue where you stopped". Unfinished forms are saved as the
 * person works, on the server (so they follow the person to any device) and
 * in this browser as a fallback for when the connection drops. Local copies
 * are tied to the signed-in account and are removed at sign-out. Never put
 * passwords, codes, card or bank numbers, BVN or NIN in a draft: the server
 * drops them too.
 *
 * Worker v2 uses HttpOnly cookie auth (no JWT in localStorage), so the
 * signed-in account id is stored in memory by AppDataProvider via
 * setDraftAccountId().
 */
import api from "../services/api";

const ROLE = "users"; // users | advertisers | admins
const PREFIX = "dh-draft:";

let currentAccountId: string | null = null;

/** Set (or clear on sign-out) the signed-in account id for scoping local drafts. */
export function setDraftAccountId(id: string | null | undefined): void {
  currentAccountId = id ? String(id) : null;
}

/** The signed-in account's id (null if none). */
export function accountId(): string | null {
  return currentAccountId;
}

export interface DraftRecord<T = Record<string, unknown>> {
  kind: string;
  key: string;
  title: string;
  step: number;
  route: string;
  data: T;
  updatedAt: string;
}

export interface SaveDraftInput<T = Record<string, unknown>> {
  kind: string;
  key?: string;
  title?: string;
  step?: number;
  route?: string;
  data?: T;
}

// Never kept in a draft, in this browser or on the server (NDPA data
// minimisation): passwords, codes, card and bank numbers, BVN, NIN, ID numbers.
const BLOCKED =
  /password|passcode|^pass$|otp|one.?time|^pin$|_pin$|^pin_|cvv|cvc|card.?(no|num)|account.?(no|num)|routing|bvn|^nin$|_nin$|^nin_|token|secret|api.?key|identification|id.?number|passport|driv(er|ing).?licen|kyc/i;
const SKIP = Symbol("skip");

function clean(value: unknown, depth = 0): unknown {
  if (depth > 8) return SKIP;
  if (
    value === null ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    typeof value === "string"
  ) {
    return value;
  }
  if (Array.isArray(value)) {
    return value
      .slice(0, 5000)
      .map((v) => clean(v, depth + 1))
      .filter((v) => v !== SKIP);
  }
  if (typeof value === "object") {
    if (typeof File !== "undefined" && (value instanceof File || value instanceof Blob)) {
      return SKIP;
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (BLOCKED.test(k)) continue;
      const c = clean(v, depth + 1);
      if (c !== SKIP) out[k] = c;
    }
    return out;
  }
  return SKIP;
}

const localKey = (kind: string, key?: string): string | null => {
  const id = accountId();
  return id ? `${PREFIX}${id}:${kind}:${key || "default"}` : null;
};

function readLocal<T = Record<string, unknown>>(
  kind: string,
  key?: string
): DraftRecord<T> | null {
  const k = localKey(kind, key);
  if (!k) return null;
  try {
    return JSON.parse(localStorage.getItem(k) || "null") as DraftRecord<T> | null;
  } catch {
    return null;
  }
}

function writeLocal<T>(kind: string, key: string, draft: DraftRecord<T>): void {
  const k = localKey(kind, key);
  if (!k) return;
  try {
    localStorage.setItem(k, JSON.stringify(draft));
  } catch {
    /* storage full or blocked */
  }
}

function dropLocal(kind: string, key?: string): void {
  const k = localKey(kind, key);
  if (!k) return;
  try {
    localStorage.removeItem(k);
  } catch {
    /* blocked */
  }
}

/** All local drafts for this account. */
function localAll(): DraftRecord[] {
  const id = accountId();
  if (!id) return [];
  const out: DraftRecord[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(`${PREFIX}${id}:`)) {
        try {
          const raw = localStorage.getItem(k);
          if (raw) {
            const d = JSON.parse(raw) as DraftRecord | null;
            if (d) out.push(d);
          }
        } catch {
          /* skip */
        }
      }
    }
  } catch {
    /* blocked */
  }
  return out;
}

/** This browser's copy of a draft, read straight away (no network). */
export function peekDraft<T = Record<string, unknown>>(
  kind: string,
  key = "default"
): DraftRecord<T> | null {
  return readLocal<T>(kind, key);
}

const newest = <T>(
  a: DraftRecord<T> | null | undefined,
  b: DraftRecord<T> | null | undefined
): DraftRecord<T> | null => {
  if (!a) return b || null;
  if (!b) return a;
  return new Date(a.updatedAt) >= new Date(b.updatedAt) ? a : b;
};

/** One draft (server or local, whichever is newer), or null. */
export async function loadDraft<T = Record<string, unknown>>(
  kind: string,
  key = "default"
): Promise<DraftRecord<T> | null> {
  try {
    const r = await api.get<{ data?: DraftRecord<T>[] }>(`/drafts/${ROLE}`, { params: { kind } });
    const server: DraftRecord<T> | null =
      (r.data?.data || []).find((d) => d.kind === kind && (d.key || "default") === key) || null;
    const local = readLocal<T>(kind, key);
    if (local && newest(server, local) === local && local !== server) {
      api.put(`/drafts/${ROLE}`, local).catch(() => {});
    }
    return newest(server, local);
  } catch {
    /* offline: use the local copy */
  }
  return readLocal<T>(kind, key);
}

/** Every unfinished draft for this account, newest first (server merged with local). */
export async function listDrafts(): Promise<DraftRecord[]> {
  let server: DraftRecord[] = [];
  try {
    const r = await api.get<{ data?: DraftRecord[] }>(`/drafts/${ROLE}`);
    server = r.data?.data || [];
  } catch {
    /* offline */
  }
  const map = new Map<string, DraftRecord>();
  for (const d of [...server, ...localAll()]) {
    const k = `${d.kind}:${d.key || "default"}`;
    const winner = newest(map.get(k), d);
    if (winner) map.set(k, winner);
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function saveDraft<T = Record<string, unknown>>({
  kind,
  key = "default",
  title = "",
  step = 0,
  route = "",
  data = {} as T,
}: SaveDraftInput<T>): Promise<boolean> {
  const c = clean(data || {});
  const draft: DraftRecord<T> = {
    kind,
    key,
    title,
    step,
    route,
    data: (c === SKIP ? {} : c) as T,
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
  } catch {
    /* removed locally; server copy expires */
  }
}

/** At sign-out: remove every draft kept in this browser (the server copy stays for the account). */
export function clearLocalDrafts(): void {
  try {
    const ks: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX)) ks.push(k);
    }
    ks.forEach((k) => localStorage.removeItem(k));
  } catch {
    /* blocked */
  }
}

/** "5 minutes ago" style label. */
export function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 90) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} minutes ago`;
  if (s < 86400) return `${Math.round(s / 3600)} hours ago`;
  const d = Math.round(s / 86400);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

/**
 * When a session runs out, the app wipes this browser's storage. Run that
 * wipe through here so unfinished work survives: drafts are tied to the
 * account id, so only the same person sees them after signing in again.
 */
export function keepDraftsThrough(wipe: () => void): void {
  const kept: Array<[string, string | null]> = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX)) kept.push([k, localStorage.getItem(k)]);
    }
  } catch {
    /* blocked */
  }
  wipe();
  kept.forEach(([k, v]) => {
    if (v === null) return;
    try {
      localStorage.setItem(k, v);
    } catch {
      /* full */
    }
  });
}
