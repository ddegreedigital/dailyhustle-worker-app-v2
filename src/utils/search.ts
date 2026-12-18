/**
 * Text search for list pages: an item matches when every word typed appears
 * somewhere in its text (names, titles, emails, statuses, amounts, IDs, dates).
 */
const SKIP = new Set(["__v", "password", "token", "src_raw"]);
const textOf = (v: unknown, depth = 0): string => {
  if (v === null || typeof v === "undefined" || depth > 3) return "";
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return v.map((x) => textOf(x, depth + 1)).join(" ");
  if (typeof v === "object") return Object.entries(v).filter(([k]) => !SKIP.has(k)).map(([, x]) => textOf(x, depth + 1)).join(" ");
  return "";
};
export const matches = (item: unknown, q: string | null | undefined): boolean => {
  const words = String(q || "").toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const t = textOf(item).toLowerCase();
  return words.every((w) => t.includes(w));
};
export const searchList = <T>(list: T[] | null | undefined, q: string | null | undefined): T[] => (Array.isArray(list) ? list.filter((x) => matches(x, q)) : []);
