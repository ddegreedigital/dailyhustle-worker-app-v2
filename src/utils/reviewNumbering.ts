/**
 * Review texts never carry numbering or bullets, however they arrive
 * (typed, pasted, Word, Excel, CSV, text): "1.", "1)", "(1)", "[1]", "1:",
 * "1.Great" (no space), "#1", "No. 3", "Review 2:", "S/N 4", "i.", bullets.
 */
const BULLET = /^[\s\u00a0]*(?:[-*•●◦▪▫■□○➢➤►▶✓✔→·–—]+[\s\u00a0]*)+/;
const LABEL =
  /^\s*(?:reviews?|comments?|text|no\.?|number|s\s*\/\s*n|sn|item)\s*#?\s*\d{1,4}\s*(?:[.):\-–—]+|of\s+\d+)\s*/i;
const HASH = /^\s*#\s*\d{1,4}(?!\d)[\s.:)\-–—]*/;
const NUM = /^\s*[([]?\s*\d{1,4}\s*[.)\]:]+(?![\d/])\s*/;
const DASHED = /^\s*\d{1,3}\s+[-–—]\s+(?=\S)/;
const ROMAN = /^\s*\(?(?:i{1,3}|iv|vi{0,3}|ix|xi{0,3})[.)]\s+/i;
const ONLY =
  /^\s*(?:[([#]?\s*\d{1,4}\s*[.)\]:]?|s\s*\/\s*n|sn|no\.?|#|serial(?:\s*no\.?)?|numbers?|reviews?|review texts?)\s*$/i;

export function stripNumbering(text: unknown): string {
  let s = String(text === null || typeof text === "undefined" ? "" : text)
    .replace(/\s+/g, " ")
    .trim();
  for (let k = 0; k < 3; k++) {
    const before = s;
    s = s
      .replace(BULLET, "")
      .replace(LABEL, "")
      .replace(HASH, "")
      .replace(NUM, "")
      .replace(DASHED, "")
      .replace(ROMAN, "")
      .trim();
    if (s === before) break;
  }
  return s;
}

/** Cleans a whole list: numbering off every line, number-only cells dropped. */
export function stripListNumbering(list: unknown): string[] {
  const rows = (Array.isArray(list) ? list : [])
    .map((x) =>
      String(x === null || typeof x === "undefined" ? "" : x)
        .replace(/\s+/g, " ")
        .trim()
    )
    .filter((x) => x && !ONLY.test(x));
  const lead = rows.map((x) => {
    const m = x.match(/^\s*(\d{1,4})\s*[-–—]?\s+(?=\S)/);
    return m ? Number(m[1]) : null;
  });
  const nums = lead.filter((n): n is number => n !== null);
  let ascending = 0;
  for (let i = 1; i < lead.length; i++) {
    const curr = lead[i];
    const prev = lead[i - 1];
    if (curr !== null && prev !== null && curr === prev + 1) ascending++;
  }
  const bareNumbers =
    rows.length >= 2 && nums.length >= rows.length * 0.6 && ascending >= (nums.length - 1) * 0.6;
  const letters = rows
    .map((x) => (x.match(/^\s*\(?([a-z])[.)]\s+/i) || [])[1])
    .filter((c): c is string => Boolean(c))
    .map((c) => c.toLowerCase());
  const lettered =
    rows.length >= 2 &&
    letters.length >= rows.length * 0.6 &&
    letters[0] === "a" &&
    letters[1] === "b";
  return rows
    .map((x) => {
      let s = x;
      if (bareNumbers) s = s.replace(/^\s*\d{1,4}\s*[-–—]?\s+/, "");
      if (lettered) s = s.replace(/^\s*\(?[a-z][.)]\s+/i, "");
      return stripNumbering(s);
    })
    .filter(Boolean);
}
