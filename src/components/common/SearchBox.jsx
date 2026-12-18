/** Search field used on list pages. Filters as you type; Esc clears it. */
export default function SearchBox({ value, onChange, placeholder = "Search", count, total, style }) {
  return (
    <div className="dh-search" style={style}>
      <span className="dh-search-icon" aria-hidden="true">🔍</span>
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Escape") onChange(""); }}
      />
      {value && typeof count === "number" && (
        <span className="dh-search-count" aria-live="polite">{count} of {total}</span>
      )}
    </div>
  );
}
