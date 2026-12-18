import DOMPurify from "dompurify";

/**
 * Campaign text written by employers may contain simple formatting (bold,
 * lists, links). Anything that could run code is removed before it is shown,
 * so a campaign can't steal a worker's or staff member's login.
 */
const ALLOWED_TAGS = ["b", "strong", "i", "em", "u", "p", "br", "ul", "ol", "li", "a", "h3", "h4", "h5", "blockquote", "span", "div"];
export default function safeHtml(html: string | null | undefined): string {
  const clean = DOMPurify.sanitize(String(html || ""), { ALLOWED_TAGS, ALLOWED_ATTR: ["href", "target", "rel"], ALLOWED_URI_REGEXP: /^(https?:|mailto:|tel:)/i });
  // Links open in a new tab without giving the page access to ours.
  return clean.replace(/<a /g, '<a target="_blank" rel="noopener noreferrer" ');
}
