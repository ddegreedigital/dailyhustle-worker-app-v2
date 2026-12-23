import { useEffect, useMemo, useState } from "react";
import { searchList } from "./search";

export const DATE_PRESETS: Array<[string, string]> = [
  ["", "Any time"],
  ["today", "Today"],
  ["7d", "Last 7 days"],
  ["30d", "Last 30 days"],
  ["month", "This month"],
  ["year", "This year"],
];

export function inDateRange(value: any, preset: string, now = new Date()): boolean {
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

const read = (store: Storage, k: string, d: any) => {
  try {
    const v = JSON.parse(store.getItem(k) || "null");
    return v === null ? d : v;
  } catch {
    return d;
  }
};
const write = (store: Storage, k: string, v: any) => {
  try {
    store.setItem(k, JSON.stringify(v));
  } catch { /* storage blocked */ }
};
const pretty = (v: any) => String(v).replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());
const phone = () => typeof window !== "undefined" && window.innerWidth < 768;

export interface ListFilterDef<T = any> {
  key: string;
  label: string;
  kind?: string;
  all?: string;
  options?: Array<string | [string, string]>;
  get: (row: T) => any;
  match?: (row: T, want: string) => boolean;
}

export interface ListSortDef<T = any> {
  key: string;
  label: string;
  cmp: (a: T, b: T) => number;
}

export interface UseListOptions<T = any> {
  filters?: ListFilterDef<T>[];
  sorts?: ListSortDef<T>[];
  views?: boolean;
  defaultView?: "table" | "grid";
  search?: boolean;
  pageOnly?: boolean;
}

export function useList<T = any>(
  page: string,
  rows: T[],
  { filters = [], sorts = [], views = false, defaultView, search = true, pageOnly = false }: UseListOptions<T> = {},
) {
  const sk = `dh-list:${page}`;
  const saved = typeof sessionStorage !== "undefined" ? read(sessionStorage, sk, {}) : {};
  const [q, setQ] = useState<string>(saved.q || "");
  const [f, setFState] = useState<Record<string, string>>(saved.f || {});
  const [sort, setSort] = useState<string>(
    saved.sort && sorts.some((s) => s.key === saved.sort) ? saved.sort : (sorts[0] && sorts[0].key) || "",
  );
  const [view, setViewState] = useState<"table" | "grid">(() =>
    views ? read(localStorage, `dh-view:${page}`, defaultView || (phone() ? "grid" : "table")) : "table",
  );
  useEffect(() => {
    write(sessionStorage, sk, { q, f, sort });
  }, [sk, q, f, sort]);
  const setView = (v: "table" | "grid") => {
    setViewState(v);
    write(localStorage, `dh-view:${page}`, v);
  };
  const setF = (key: string, val: string) => setFState((p) => ({ ...p, [key]: val }));
  const list = Array.isArray(rows) ? rows : [];

  const defs = useMemo(
    () =>
      filters.map((d) => {
        if (d.kind === "date") return { ...d, options: (d.options as Array<[string, string]>) || DATE_PRESETS };
        if (d.options) {
          return {
            ...d,
            options: [
              ["", d.all || "All"] as [string, string],
              ...d.options.map((o) => (Array.isArray(o) ? o : [o, pretty(o)] as [string, string])),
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
            ["", d.all || "All"] as [string, string],
            ...[...seen.keys()].sort((a, b) => a.localeCompare(b)).map((x) => [x, pretty(x)] as [string, string]),
          ],
        };
      }),
    [filters, list], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const shown = useMemo(() => {
    let out = search ? (searchList(list as any, q) as T[]) : list.slice();
    defs.forEach((d) => {
      const want = f[d.key];
      if (!want) return;
      out = out.filter((r) => {
        const v = d.get(r);
        if (d.kind === "date") return inDateRange(v, want);
        if (d.match) return d.match(r, want);
        return Array.isArray(v) ? v.map(String).includes(want) : String(v) === want;
      });
    });
    const s = sorts.find((x) => x.key === sort);
    if (s) out = out.slice().sort(s.cmp);
    return out;
  }, [list, q, f, sort, defs]); // eslint-disable-line react-hooks/exhaustive-deps

  const active = Boolean(q) || defs.some((d) => f[d.key]);
  const clear = () => {
    setQ("");
    setFState({});
  };
  return { pageOnly, page, q, setQ, f, setF, sort, setSort, sorts, view, setView, views, defs, shown, total: list.length, active, clear, search };
}
