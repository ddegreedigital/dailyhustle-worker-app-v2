import { ReactNode, useLayoutEffect, useRef } from "react";
import SearchBox from "./SearchBox";
import type { ListState, ViewMode } from "../../utils/listView";
import "./listtools.css";

interface ListToolsProps<T> {
  list: ListState<T>;
  placeholder?: string;
  children?: ReactNode;
}

/** Search, filters, sort and the Table / Grid switch for a list (see utils/listView). */
export function ListTools<T>({ list, placeholder = "Search", children }: ListToolsProps<T>) {
  const id = `lt-${list.page.replace(/[^a-z0-9]/gi, "-")}`;
  return (
    <div className="dh-lt" role="search" aria-label={placeholder}>
      {list.search && (
        <SearchBox
          value={list.q}
          onChange={list.setQ}
          placeholder={placeholder}
          style={{ flex: "1 1 220px", margin: 0 }}
        />
      )}
      {list.defs
        .filter((d) => d.kind === "date" || d.options.length > 2 || list.f[d.key])
        .map((d) => (
          <label key={d.key} className="dh-lt-field" htmlFor={`${id}-${d.key}`}>
            <span>{d.label}</span>
            <select
              id={`${id}-${d.key}`}
              className="form-select form-select-sm"
              value={list.f[d.key] || ""}
              onChange={(e) => list.setF(d.key, e.target.value)}
            >
              {d.options.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        ))}
      {list.sorts.length > 1 && (
        <label className="dh-lt-field" htmlFor={`${id}-sort`}>
          <span>Sort</span>
          <select
            id={`${id}-sort`}
            className="form-select form-select-sm"
            value={list.sort}
            onChange={(e) => list.setSort(e.target.value)}
          >
            {list.sorts.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {children}
      {list.views && (
        <div className="dh-lt-views" role="group" aria-label="Show as">
          <button
            type="button"
            aria-pressed={list.view === "table"}
            onClick={() => list.setView("table")}
            title="Show as a table"
          >
            <span aria-hidden="true">☰</span> Table
          </button>
          <button
            type="button"
            aria-pressed={list.view === "grid"}
            onClick={() => list.setView("grid")}
            title="Show as cards"
          >
            <span aria-hidden="true">▦</span> Grid
          </button>
        </div>
      )}
      <div className="dh-lt-count" aria-live="polite">
        {list.active ? (
          <>
            {list.shown.length} of {list.total}
            {list.pageOnly ? " on this page" : ""}{" "}
            <button type="button" className="btn btn-link btn-sm p-0 ms-1" onClick={list.clear}>
              Clear
            </button>
          </>
        ) : list.total ? (
          list.pageOnly ? (
            `${list.total} on this page`
          ) : (
            `${list.total} in all`
          )
        ) : (
          ""
        )}
      </div>
    </div>
  );
}

interface ListViewProps {
  view?: ViewMode;
  children?: ReactNode;
  empty?: ReactNode;
}

/**
 * Wraps a table (or a list) so it can show as cards. In Grid view each table
 * row becomes a card, labelled with its column headings.
 */
export function ListView({ view = "table", children, empty }: ListViewProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.querySelectorAll("table").forEach((t) => {
      const heads = Array.from(t.querySelectorAll("thead th")).map((th) =>
        (th.textContent || "").trim()
      );
      t.querySelectorAll("tbody tr").forEach((tr) => {
        Array.from(tr.children).forEach((td, i) => {
          if (!td.hasAttribute("colspan")) td.setAttribute("data-label", heads[i] || "");
        });
      });
    });
  });
  return (
    <div ref={ref} className={view === "grid" ? "dh-lv dh-lv-grid" : "dh-lv"}>
      {children}
      {empty}
    </div>
  );
}

interface ViewSwitchProps {
  view: ViewMode;
  setView: (v: ViewMode) => void;
}

/** Just the Table / Grid switch, for list pages that already have their own search and filters. */
export function ViewSwitch({ view, setView }: ViewSwitchProps) {
  return (
    <div className="dh-lt-views" role="group" aria-label="Show as">
      <button
        type="button"
        aria-pressed={view === "table"}
        onClick={() => setView("table")}
        title="Show as a table"
      >
        <span aria-hidden="true">☰</span> Table
      </button>
      <button
        type="button"
        aria-pressed={view === "grid"}
        onClick={() => setView("grid")}
        title="Show as cards"
      >
        <span aria-hidden="true">▦</span> Grid
      </button>
    </div>
  );
}

export default ListTools;
