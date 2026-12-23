import React, { useState, useMemo, useEffect } from "react";
import { Pagination, Modal, Button } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import ModalTask from "../../components/Modal/ModalTask";
import EditProofModal from "../../components/Modal/EditProofModal";
import AppealButton from "../../components/Appeal/AppealButton";
import StarRating from "../../components/StarRating";
import { rateEmployer } from "../../services/services";
import { toast } from "react-toastify";
import { searchList } from "../../utils/search";
import { reviewLabel as getReviewLabel } from "../../utils/reviewLabel";
import StartedTasks from "../../components/StartedTasks";

function statusBadgeClass(status: string | null) {
  if (status === "APPROVED") return "bd ok";
  if (status === "REJECTED") return "bd no";
  if (status === "PENDING" || status === "RESUBMIT") return "bd wa";
  return "bd";
}

export default function Tasks() {
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState(
    () => localStorage.getItem("tasksActiveTab") || "available"
  );
  const [filteredTasks, setFilteredTasks] = useState<any[]>([]);
  const [selectedCat, setSelectedCat] = useState("All");
  const [showModal, setShowModal] = useState(false);
  const [selectedTask, setSelectedTask] = useState<any>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [pendingApplyId, setPendingApplyId] = useState<string | null>(null);
  const perPage = 9;

  useEffect(() => {
    const fetchTasks = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/tasks/users?type=${activeTab}`);
        setFilteredTasks(res.data?.data?.data || []);
      } catch (error) {
        console.error("Failed to fetch tasks", error);
        setFilteredTasks([]);
      } finally {
        setLoading(false);
      }
    };
    fetchTasks();
    setPage(1);
    setSelectedCat("All");
  }, [activeTab]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    filteredTasks.forEach((t) => {
      const task = activeTab === "available" ? t : t.task || t;
      if (task?.category) set.add(String(task.category));
    });
    return ["All", ...Array.from(set)];
  }, [filteredTasks, activeTab]);

  const matched = useMemo(() => {
    const bySearch = searchList(filteredTasks, query);
    if (selectedCat === "All") return bySearch;
    return bySearch.filter((t: any) => {
      const task = activeTab === "available" ? t : t.task || t;
      return String(task?.category || "") === selectedCat;
    });
  }, [filteredTasks, query, selectedCat, activeTab]);

  const totalPages = Math.ceil(matched.length / perPage);
  const visible = useMemo(() => {
    return matched.slice((page - 1) * perPage, page * perPage);
  }, [matched, page, perPage]);

  const isAvailable = activeTab === "available";

  return (
    <div>
      {/* Exact prototype .ph header with search input inside */}
      <div className="ph">
        <div>
          <h1>Tasks</h1>
          <p>
            Pick a task, follow the steps, upload your proof and get paid when it
            is approved.
          </p>
        </div>
        <input
          type="search"
          className="dh-inp"
          style={{ maxWidth: 280 }}
          placeholder="Search tasks"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
          aria-label="Search tasks"
        />
      </div>

      {/* Tabs */}
      <StartedTasks />
      <div className="dh-tabs" role="tablist" aria-label="Task status">
        {[
          ["available", "Available tasks"],
          ["ongoing", "Ongoing tasks"],
          ["completed", "Completed tasks"],
        ].map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            aria-pressed={activeTab === tab}
            onClick={() => {
              setActiveTab(tab);
              localStorage.setItem("tasksActiveTab", tab);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Category filter pills */}
      {categories.length > 1 && (
        <div className="pills" style={{ marginBottom: 14 }}>
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={selectedCat === c}
              onClick={() => {
                setSelectedCat(c);
                setPage(1);
              }}
            >
              {c.toLowerCase().includes("special") ? "Special tasks" : c}
            </button>
          ))}
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="dh-card dh-empty">
          <div className="spinner-border" style={{ color: "var(--act)" }} role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
        </div>
      ) : visible.length === 0 ? (
        <div className="dh-card dh-empty">
          {query && filteredTasks.length
            ? `No tasks match “${query}”.`
            : activeTab === "available"
              ? "No tasks match. Try another category."
              : activeTab === "ongoing"
                ? "You have no ongoing tasks."
                : "You have no completed tasks yet."}
        </div>
      ) : isAvailable ? (
        /* 3-column task card grid matching prototype taskCard() */
        <div className="dh-grid tasks-grid">
          {visible.map((task, index) => {
            if (!task) return null;
            const rewardAmt =
              task.reward?.amount_per_worker ?? task.reward?.amount ?? 0;
            const rawCur = task.reward?.currency;
            const currency = !rawCur || rawCur === "NGN" ? "₦" : rawCur;
            const used = task.slots?.used ?? 0;
            const max = task.slots?.max ?? 0;
            const left = Math.max(0, max - used);
            const slotPct = Math.min(100, Math.round((used / (max || 1)) * 100));
            const isSpecial = String(task.category || "")
              .toLowerCase()
              .includes("special");
            const reviewBadge = getReviewLabel(task);
            const reviewLabel =
              reviewBadge ||
              (String(task.review_type || "").toLowerCase().includes("self") ||
              String(task.review_type || "").toLowerCase().includes("employer")
                ? "Reviewed by employer"
                : task.review_type
                  ? `Reviewed: ${task.review_type}`
                  : "Reviewed by DailyHustle");
            const subLine = [
              task.subcategory && task.subcategory !== task.category
                ? task.subcategory
                : null,
              reviewBadge ? null : task.review_type || null,
            ]
              .filter(Boolean)
              .join(" · ");

            return (
              <div key={task._id || index} className="dh-card tcard">
                <div className="top">
                  <div>
                    <span className={isSpecial ? "bd no" : "bd"}>
                      {isSpecial ? "Special task" : task.category || "Task"}
                    </span>
                  </div>
                  <span className="price">
                    {currency}
                    {Number(rewardAmt).toLocaleString()}
                  </span>
                </div>

                <h3>{task.title}</h3>
                {subLine && <div className="dh-sm dh-mute">{subLine}</div>}

                <div className="dh-bar" title={`${used} of ${max} slots taken`}>
                  <i style={{ width: `${slotPct}%` }} />
                </div>

                <div
                  className="dh-row dh-sm dh-mute"
                  style={{ justifyContent: "space-between" }}
                >
                  <span>
                    {left} of {max} slots left
                  </span>
                  <span>{reviewLabel}</span>
                </div>

                <div className="dh-row" style={{ gap: 6 }}>
                  {isSpecial && <span className="bd ok">Repeatable</span>}
                  <button
                    type="button"
                    className="dh-btn p s"
                    style={{ marginInlineStart: "auto" }}
                    onClick={() => {
                      if (isSpecial) {
                        setPendingApplyId(task._id);
                      } else {
                        navigate(`/dashboard/tasks/${task._id}`);
                      }
                    }}
                  >
                    View task
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Table layout for Ongoing / Completed ("My submissions") matching prototype */
        <div className="dh-card flat">
          <div className="tw">
            <table className="dh-table">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Reward</th>
                  <th>Status</th>
                  <th>When</th>
                  <th className="r" />
                </tr>
              </thead>
              <tbody>
                {visible.map((t, index) => {
                  const task = t.task || t;
                  if (!task) return null;
                  const userStatus = String(t.approval_status || "PENDING").toUpperCase();
                  const rewardAmt =
                    task.reward?.amount_per_worker ?? task.reward?.amount ?? 0;
                  const rawCur = task.reward?.currency;
                  const currency = !rawCur || rawCur === "NGN" ? "₦" : rawCur;
                  const when = t.updatedAt || t.createdAt || task.createdAt;

                  return (
                    <tr key={t.proof_id || task._id || index}>
                      <td>
                        <b>{task.title}</b>
                        <div className="dh-sm dh-mute">{task.category}</div>
                        {(userStatus === "APPROVED" || userStatus === "REJECTED") &&
                          t.proof_id && (
                            <div style={{ marginTop: 6 }}>
                              <div className="dh-sm dh-mute" style={{ marginBottom: 2 }}>
                                Rate this employer
                              </div>
                              <StarRating
                                label="Rate this employer"
                                tags={[
                                  "Clear instructions",
                                  "Fair review",
                                  "Fast review",
                                  "Unclear instructions",
                                  "Unfair rejection",
                                  "Slow review",
                                ]}
                                onRate={async (st: number, tg: string[]) => {
                                  try {
                                    await rateEmployer(t.proof_id, st, tg);
                                    toast.success("Thanks for rating.");
                                  } catch (e: any) {
                                    toast.error(
                                      e?.response?.data?.message ||
                                        "Couldn't save the rating."
                                    );
                                    throw e;
                                  }
                                }}
                              />
                            </div>
                          )}
                      </td>
                      <td style={{ whiteSpace: "nowrap", fontWeight: 600 }}>
                        {userStatus === "REJECTED" ? (
                          <span className="dh-mute">
                            <s>
                              {currency}
                              {Number(rewardAmt).toLocaleString()}
                            </s>
                          </span>
                        ) : (
                          <>
                            {currency}
                            {Number(rewardAmt).toLocaleString()}
                          </>
                        )}
                        {userStatus === "APPROVED" && t.bonus_total > 0 && (
                          <div className="dh-sm" style={{ color: "var(--ok)" }}>
                            +₦{Number(t.bonus_total).toLocaleString()} bonus
                          </div>
                        )}
                      </td>
                      <td>
                        <span className={statusBadgeClass(userStatus)}>
                          {userStatus}
                        </span>
                        {userStatus === "REJECTED" && (
                          <div className="dh-sm dh-mute" style={{ marginTop: 4 }}>
                            Not paid.
                            {t.appeal_status ? ` Appeal ${t.appeal_status}.` : ""}
                          </div>
                        )}
                        {userStatus === "APPROVED" && t.auto_approved_overdue && (
                          <div className="dh-sm dh-mute" style={{ marginTop: 4 }}>
                            Paid automatically
                          </div>
                        )}
                      </td>
                      <td className="dh-sm dh-mute" style={{ whiteSpace: "nowrap" }}>
                        {when ? new Date(when).toLocaleDateString() : "—"}
                      </td>
                      <td className="r">
                        <div className="dh-row" style={{ justifyContent: "flex-end" }}>
                          {userStatus === "REJECTED" && (
                            <AppealButton
                              proofId={t.proof_id}
                              reason={t.advertiser_rejection_reason}
                              status={t.appeal_status}
                            />
                          )}
                          {activeTab !== "completed" && (
                            <button
                              type="button"
                              className={`dh-btn s ${userStatus === "RESUBMIT" ? "p" : ""}`}
                              onClick={() => navigate(`/dashboard/tasks/${task._id}`)}
                            >
                              {userStatus === "RESUBMIT" ? "Resubmit" : "Open"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="d-flex justify-content-center mt-4">
          <Pagination>
            <Pagination.Prev
              onClick={() => setPage(page - 1)}
              disabled={page === 1}
            />
            {[...Array(totalPages)].map((_, i) => (
              <Pagination.Item
                key={i}
                active={i + 1 === page}
                onClick={() => setPage(i + 1)}
              >
                {i + 1}
              </Pagination.Item>
            ))}
            <Pagination.Next
              onClick={() => setPage(page + 1)}
              disabled={page === totalPages}
            />
          </Pagination>
        </div>
      )}

      {/* Modals */}
      {selectedTask && (
        <ModalTask
          task={selectedTask}
          show={showModal}
          onClose={() => setShowModal(false)}
          isAvailableTask={activeTab === "available"}
        />
      )}

      {selectedTask && (
        <EditProofModal
          taskProof={selectedTask}
          show={showEditModal}
          onClose={() => setShowEditModal(false)}
        />
      )}

      <Modal
        show={!!pendingApplyId}
        onHide={() => setPendingApplyId(null)}
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title>Special Task</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          You can submit this job multiple times to earn more — each valid
          submission is rewarded separately.
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setPendingApplyId(null)}>
            Cancel
          </Button>
          <Button
            style={{ background: "var(--act)", border: "none" }}
            onClick={() => {
              const id = pendingApplyId;
              setPendingApplyId(null);
              navigate(`/dashboard/tasks/${id}`);
            }}
          >
            Continue
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}
