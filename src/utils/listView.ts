/**
 * List pages: search, filters, date range, sort and a Table / Grid switch.
 * The chosen view is remembered per page on this device; search and filters
 * are kept for the visit, so coming Back returns to the same filtered list.
 */
import { useEffect, useMemo, useState } from "react";
import { searchList } from "./search";

export type ViewMode = "table" | "grid";

export const DATE_PRESETS: Array<[string, string]> = [
  ["", "Any time"],
  ["today", "Today"],
  ["7d", "Last 7 days"],
  ["30d", "Last 30 days"],
  ["month", "This month"],
  ["year", "This year"],
];

export function inDateRange(
  value: string | number | Date | null | undefined,
  preset: string,
  now: Date = new Date()
): boolean {
  if (!preset) return true;
  const t = value ? new Date(value) : null;
  if (!t || Number.isNaN(t.getTime())) return false;
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (preset === "today") return t >= day;
  if (preset === "7d") return t >= new Date(day.getTime() - 6 * 864e5);
  if (preset === "30d") return t >= new Date(day.getTime() - 29 * 864e5);
  if (preset === "month") return t >= new Date(now.getFullYear(), now.getMonth(), 1);
  if (preset === "year") return t >= new Date(now.getFullYear(), 0, 1);
  return true;
}

function read<T>(store: Storage, k: string, d: T): T {
  try {
    const raw = store.getItem(k);
    if (raw === null) return d;
    const v = JSON.parse(raw) as T | null;
    return v === null ? d : v;
  } catch {
    return d;
  }
}

function write(store: Storage, k: string, v: unknown): void {
  try {
    store.setItem(k, JSON.stringify(v));
  } catch {
    /* storage blocked */
  }
}

const pretty = (v: unknown): string =>
  String(v)
    .replace(/[_-]+/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase());

const phone = (): boolean => typeof window !== "undefined" && window.innerWidth < 768;

/** The remembered Table / Grid choice for one page (cards by default on phones). */
export function useViewMode(page: string, defaultView?: ViewMode): [ViewMode, (v: ViewMode) => void] {
  const [view, setViewState] = useState<ViewMode>(() =>
    read<ViewMode>(localStorage, `dh-view:${page}`, defaultView || (phone() ? "grid" : "table"))
  );
  const setView = (v: ViewMode) => {
    setViewState(v);
    write(localStorage, `dh-view:${page}`, v);
  };
  return [view, setView];
}

export interface ListFilterDef<T> {
  key: string;
  label: string;
  kind?: "date";
  all?: string;
  options?: Array<[string, string] | string>;
  get: (row: T) => unknown;
  match?: (row: T, value: string) => boolean;
}

export interface ResolvedListFilterDef<T> extends Omit<ListFilterDef<T>, "options"> {
  options: Array<[string, string]>;
}

export interface ListSortDef<T> {
  key: string;
  label: string;
  cmp: (a: T, b: T) => number;
}

export interface UseListOptions<T> {
  filters?: ListFilterDef<T>[];
  sorts?: ListSortDef<T>[];
  views?: boolean;
  defaultView?: ViewMode;
  search?: boolean;
  pageOnly?: boolean;
}

export interface ListState<T> {
  pageOnly: boolean;
  page: string;
  q: string;
  setQ: (q: string) => void;
  f: Record<string, string>;
  setF: (key: string, val: string) => void;
  sort: string;
  setSort: (sort: string) => void;
  sorts: ListSortDef<T>[];
  view: ViewMode;
  setView: (v: ViewMode) => void;
  views: boolean;
  defs: ResolvedListFilterDef<T>[];
  shown: T[];
  total: number;
  active: boolean;
  clear: () => void;
  search: boolean;
}

interface SavedListState {
  q?: string;
  f?: Record<string, string>;
  sort?: string;
}

export function useList<T>(
  page: string,
  rows: T[] | null | undefined,
  {
    filters = [],
    sorts = [],
    views = false,
    defaultView,
    search = true,
    pageOnly = false,
  }: UseListOptions<T> = {}
): ListState<T> {
  const sk = `dh-list:${page}`;
  const saved = typeof sessionStorage !== "undefined" ? read<SavedListState>(sessionStorage, sk, {}) : {};
  const [q, setQ] = useState<string>(saved.q || "");
  const [f, setFState] = useState<Record<string, string>>(saved.f || {});
  const [sort, setSort] = useState<string>(
    saved.sort && sorts.some((s) => s.key === saved.sort) ? saved.sort : (sorts[0] && sorts[0].key) || ""
  );
  const [view, setViewState] = useState<ViewMode>(() =>
    views ? read<ViewMode>(localStorage, `dh-view:${page}`, defaultView || (phone() ? "grid" : "table")) : "table"
  );

  useEffect(() => {
    write(sessionStorage, sk, { q, f, sort });
  }, [sk, q, f, sort]);

  const setView = (v: ViewMode) => {
    setViewState(v);
    write(localStorage, `dh-view:${page}`, v);
  };
  const setF = (key: string, val: string) => setFState((p) => ({ ...p, [key]: val }));
  const list = Array.isArray(rows) ? rows : [];

  const defs = useMemo<ResolvedListFilterDef<T>[]>(
    () =>
      filters.map((d) => {
        if (d.kind === "date") {
          const opts: Array<[string, string]> = d.options
            ? d.options.map((o) => (Array.isArray(o) ? o : [o, pretty(o)]))
            : DATE_PRESETS;
          return { ...d, options: opts };
        }
        if (d.options) {
          return {
            ...d,
            options: [
              ["", d.all || "All"],
              ...d.options.map((o): [string, string] => (Array.isArray(o) ? o : [o, pretty(o)])),
            ],
          };
        }
        const seen = new Map<string, boolean>();
        list.forEach((r) => {
          const v = d.get(r);
          (Array.isArray(v) ? v : [v]).forEach((x) => {
            if (x !== null && x !== undefined && x !== "") seen.set(String(x), true);
          });
        });
        return {
          ...d,
          options: [
            ["", d.all || "All"],
            ...Array.from(seen.keys())
              .sort((a, b) => a.localeCompare(b))
              .map((x): [string, string] => [x, pretty(x)]),
          ],
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filters, list]
  );

  const shown = useMemo<T[]>(() => {
    let out = search ? searchList(list, q) : list.slice();
    defs.forEach((d) => {
      const want = f[d.key];
      if (!want) return;
      out = out.filter((r) => {
        const v = d.get(r);
        if (d.kind === "date") return inDateRange(v as string | number | Date | null | undefined, want);
        if (d.match) return d.match(r, want);
        return Array.isArray(v) ? v.map(String).includes(want) : String(v) === want;
      });
    });
    const s = sorts.find((x) => x.key === sort);
    if (s) out = out.slice().sort(s.cmp);
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, q, f, sort, defs]);

  const active = Boolean(q) || defs.some((d) => Boolean(f[d.key]));
  const clear = () => {
    setQ("");
    setFState({});
  };
  return {
    pageOnly,
    page,
    q,
    setQ,
    f,
    setF,
    sort,
    setSort,
    sorts,
    view,
    setView,
    views,
    defs,
    shown,
    total: list.length,
    active,
    clear,
    search,
  };
}
