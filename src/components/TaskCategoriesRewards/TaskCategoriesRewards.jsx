import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { rewardCategories } from "../../data/pricingData";

const money = (n) => `₦${Number(n || 0).toLocaleString()}`;

/**
 * Reference table of every task category and what each task inside it pays.
 * Workers use this to decide what to go after before they open a campaign.
 */
export default function TaskCategoriesRewards() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [openCategory, setOpenCategory] = useState(null);

  const results = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return rewardCategories;

    // A search matches either the category name (keep all its tasks) or
    // individual task names inside it (keep just those).
    return rewardCategories
      .map((cat) => {
        if (cat.category.toLowerCase().includes(term)) return cat;

        const tasks = cat.tasks.filter((t) =>
          t.name.toLowerCase().includes(term),
        );
        if (!tasks.length) return null;

        const amounts = tasks.map((t) => t.reward);
        return {
          ...cat,
          tasks,
          count: tasks.length,
          minReward: Math.min(...amounts),
          maxReward: Math.max(...amounts),
        };
      })
      .filter(Boolean);
  }, [search]);

  const isOpen = (name) => openCategory === name || search.trim().length > 0;

  return (
    <div className="dh-cat">
      <style>{`
        .dh-cat {
          background: var(--card);
          border: 1px solid var(--border);
          border-radius: 1rem;
          padding: 1.2rem;
          box-shadow: var(--shadow);
        }
        .dh-cat-search {
          width: 100%;
          background: var(--bg);
          color: var(--text);
          border: 1px solid var(--border);
          border-radius: 0.7rem;
          padding: 0.65rem 0.9rem;
          margin-bottom: 1rem;
          font-size: 0.9rem;
        }
        .dh-cat-search:focus {
          outline: none;
          border-color: var(--dh-red);
        }
        .dh-cat-row {
          border: 1px solid var(--border);
          border-radius: 0.8rem;
          margin-bottom: 0.6rem;
          overflow: hidden;
        }
        .dh-cat-head {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          background: transparent;
          border: none;
          color: var(--text);
          padding: 0.8rem 1rem;
          cursor: pointer;
          text-align: left;
          font-size: 0.95rem;
          font-weight: 600;
        }
        .dh-cat-head:hover {
          background: rgba(229, 62, 62, 0.06);
        }
        .dh-cat-range {
          color: var(--dh-red);
          font-weight: 700;
          font-size: 0.9rem;
          white-space: nowrap;
        }
        .dh-cat-count {
          color: var(--muted);
          font-weight: 400;
          font-size: 0.8rem;
        }
        .dh-cat-tasks {
          border-top: 1px solid var(--border);
          padding: 0.35rem 0;
        }
        .dh-cat-task {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
          padding: 0.5rem 1rem;
          font-size: 0.87rem;
        }
        .dh-cat-task + .dh-cat-task {
          border-top: 1px dashed var(--border);
        }
        .dh-cat-task-name {
          color: var(--muted);
        }
        .dh-cat-task-reward {
          font-weight: 700;
          white-space: nowrap;
        }
        .dh-cat-empty {
          text-align: center;
          color: var(--muted);
          padding: 1.5rem 0;
          font-size: 0.9rem;
        }
        .dh-cat-foot {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
          flex-wrap: wrap;
          margin-top: 0.9rem;
          font-size: 0.8rem;
          color: var(--muted);
        }
        .dh-cat-link {
          background: none;
          border: none;
          color: var(--dh-red);
          font-weight: 600;
          cursor: pointer;
          padding: 0;
          font-size: 0.85rem;
        }
      `}</style>

      <input
        className="dh-cat-search"
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search a category or task — e.g. Youtube, Survey, Follow"
        aria-label="Search task categories and rewards"
      />

      {results.length === 0 ? (
        <div className="dh-cat-empty">
          No category or task matches “{search}”.
        </div>
      ) : (
        results.map((cat) => (
          <div className="dh-cat-row" key={cat.category}>
            <button
              className="dh-cat-head"
              onClick={() =>
                setOpenCategory(
                  openCategory === cat.category ? null : cat.category,
                )
              }
              aria-expanded={isOpen(cat.category)}
            >
              <span>
                <i
                  className={`bi ${
                    isOpen(cat.category) ? "bi-chevron-down" : "bi-chevron-right"
                  }`}
                  style={{ marginRight: "0.5rem", fontSize: "0.8rem" }}
                />
                {cat.category}{" "}
                <span className="dh-cat-count">
                  ({cat.count} task{cat.count === 1 ? "" : "s"})
                </span>
              </span>
              <span className="dh-cat-range">
                {cat.minReward === cat.maxReward
                  ? money(cat.minReward)
                  : `${money(cat.minReward)} – ${money(cat.maxReward)}`}
              </span>
            </button>

            {isOpen(cat.category) && (
              <div className="dh-cat-tasks">
                {cat.tasks.map((task) => (
                  <div className="dh-cat-task" key={task.name}>
                    <span className="dh-cat-task-name">{task.name}</span>
                    <span className="dh-cat-task-reward">
                      {money(task.reward)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))
      )}

      <div className="dh-cat-foot">
        <span>
          Rewards are what you earn per approved task. Live campaigns may pay
          more — check the task before you apply.
        </span>
        <button
          className="dh-cat-link"
          onClick={() => {
            localStorage.setItem("tasksActiveTab", "available");
            navigate("/dashboard/tasks");
          }}
        >
          Browse available tasks <i className="bi bi-arrow-right" />
        </button>
      </div>
    </div>
  );
}
