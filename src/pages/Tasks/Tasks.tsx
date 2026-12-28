import React, { useState, useMemo, useEffect } from "react";
import { Pagination, Modal, Button } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import { useAppData } from "../../hooks/AppDataContext";
import { useTheme } from "../../hooks/useThemeContext";
import api from "../../services/api";
import ModalTask from "../../components/Modal/ModalTask";
import EditProofModal from "../../components/Modal/EditProofModal";
import AppealButton from "../../components/Appeal/AppealButton";
import StarRating from "../../components/StarRating";
import { rateEmployer } from "../../services/services";
import { toast } from "react-toastify";
import { ListTools } from "../../components/common/ListTools";
import { useList } from "../../utils/listView";
import StartedTasks from "../../components/StartedTasks";
import { reviewLabel } from "../../utils/reviewLabel";

export default function Tasks() {
  const { theme } = useTheme();
  const { userData, tasks } = useAppData();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState(
    () => localStorage.getItem("tasksActiveTab") || "available",
  );
  const [filteredTasks, setFilteredTasks] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [pendingApplyId, setPendingApplyId] = useState(null);
  const perPage = 6;

  const isDark = theme === "dark";

  const palette = useMemo(
    () => ({
      bg: "var(--dh-bg-gradient)",
      cardBg: "var(--dh-card-bg)",
      text: "var(--dh-text)",
      label: "var(--dh-muted)",
      red: "var(--dh-primary)",
    }),
    [isDark],
  );

  useEffect(() => {
    const fetchTasks = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/tasks/users?type=${activeTab}`);
        setFilteredTasks(res.data?.data?.data || []);
        console.log(res.data?.data?.data);
      } catch (error) {
        console.error("Failed to fetch tasks", error);
        setFilteredTasks([]);
      } finally {
        setLoading(false);
      }
    };
    fetchTasks();
    setPage(1);
  }, [activeTab]);

  // The task itself: available tasks come bare, my tasks come wrapped in my proof.
  const tk = (t: Record<string, unknown>) =>
    ((activeTab === "available" ? t : (t.task as Record<string, unknown>) || t) as Record<string, unknown>);
  const pay = (t: Record<string, unknown>) =>
    Number((tk(t)?.reward as { amount_per_worker?: number } | undefined)?.amount_per_worker ?? 0);
  const left = (t: Record<string, unknown>) => {
    const slots = tk(t)?.slots as { max?: number; used?: number } | undefined;
    return (slots?.max ?? 0) - (slots?.used ?? 0);
  };
  const list = useList<Record<string, unknown>>(`worker.tasks.${activeTab}`, filteredTasks as Record<string, unknown>[], {
    filters: [
      { key: "cat", label: "Category", get: (t) => tk(t)?.category },
      {
        key: "pay",
        label: "You earn",
        all: "Any amount",
        options: [
          ["50", "₦50 or more"],
          ["100", "₦100 or more"],
          ["200", "₦200 or more"],
          ["500", "₦500 or more"],
          ["1000", "₦1,000 or more"],
        ],
        get: pay,
        match: (t, v) => pay(t) >= Number(v),
      },
      ...(activeTab === "available"
        ? []
        : [{ key: "st", label: "Status", get: (t: Record<string, unknown>) => String(t.approval_status || "").toLowerCase() }]),
    ],
    sorts: [
      { key: "def", label: activeTab === "available" ? "Recommended" : "Most recent", cmp: () => 0 },
      { key: "pay", label: "Highest pay", cmp: (a, b) => pay(b) - pay(a) },
      ...(activeTab === "available" ? [{ key: "left", label: "Most places left", cmp: (a: Record<string, unknown>, b: Record<string, unknown>) => left(b) - left(a) }] : []),
      {
        key: "az",
        label: "Title A–Z",
        cmp: (a, b) => String(tk(a)?.title || "").localeCompare(String(tk(b)?.title || "")),
      },
    ],
    views: true,
    defaultView: "grid",
  });
  const matched = list.shown;
  useEffect(() => { setPage(1); }, [list.q, list.f, list.sort]);
  const openTask = (task: Record<string, unknown>) => {
    const isSpecial = String(task.category || "").toLowerCase().includes("special");
    if (activeTab === "available" && isSpecial) setPendingApplyId(String(task._id || ""));
    else navigate(`/dashboard/tasks/${String(task._id || "")}`);
  };
  const totalPages = Math.ceil(matched.length / perPage);
  const visible = useMemo(() => {
    return matched.slice((page - 1) * perPage, page * perPage);
  }, [matched, page, perPage]);

  return (
    <div
      className="container-fluid py-4 px-3 min-vh-100"
      style={{ background: palette.bg, color: palette.text }}
    >
      <h1 className="h2 text-center fw-bold mb-4" style={{ color: palette.red }}>
        Tasks
      </h1>
      <StartedTasks />
      {/* Tabs */}
      <div className="d-flex justify-content-center flex-wrap gap-2 mb-4" style={{ flexDirection: "row" }}>
        {["available", "ongoing", "completed"].map((tab) => (
          <button
            key={tab}
            onClick={() => {
              setActiveTab(tab);
              localStorage.setItem("tasksActiveTab", tab);
            }}
            className={`btn rounded-pill ${activeTab === tab ? "text-white" : ""
              }`}
            style={{
              backgroundColor: activeTab === tab ? palette.red : "transparent",
              color: activeTab === tab ? "#fff" : palette.label,
              border: `1px solid ${palette.red}`,
              transition: "all 0.3s ease",
            }}
          >
            {tab === "available"
              ? "Available Tasks"
              : tab === "ongoing"
                ? "Ongoing Tasks"
                : "Completed Tasks"}
          </button>
        ))}
      </div>
      <div className="mx-auto" style={{ maxWidth: 1100 }}>
        <ListTools list={list} placeholder="Search tasks" />
      </div>
      {/* Task List */}
      {loading ? (
        <div className="text-center py-5">
          <div
            className="spinner-border"
            style={{ color: palette.red }}
            role="status"
          >
            <span className="visually-hidden">Loading...</span>
          </div>
        </div>
      ) : visible.length > 0 && list.view === "table" ? (
        <div className="card mx-auto p-0" style={{ maxWidth: 1100 }}>
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <caption className="visually-hidden">{activeTab} tasks</caption>
              <thead>
                <tr>
                  <th scope="col">Task</th>
                  <th scope="col">You earn</th>
                  <th scope="col">Places</th>
                  {activeTab !== "available" && <th scope="col">Status</th>}
                  <th scope="col"><span className="visually-hidden">Open</span></th>
                </tr>
              </thead>
              <tbody>
                {visible.map((t, index) => {
                  const task = tk(t);
                  if (!task) return null;
                  const slots = task.slots as { used?: number; max?: number } | undefined;
                  return (
                    <tr key={String(task._id || index)}>
                      <td>
                        <div className="fw-semibold">{String(task.title || "")}</div>
                        <div className="small text-uppercase" style={{ color: palette.label }}>
                          {String(task.category || "")}
                          {reviewLabel(task) ? ` · ${reviewLabel(task)}` : ""}
                        </div>
                      </td>
                      <td className="text-nowrap fw-semibold">₦{pay(t).toLocaleString()}</td>
                      <td className="text-nowrap small">{slots?.used ?? 0}/{slots?.max ?? 0}</td>
                      {activeTab !== "available" && (
                        <td className="small">
                          {String(t.approval_status || "").replace(/^./, (c) => c.toUpperCase())}
                        </td>
                      )}
                      <td className="text-end">
                        {activeTab !== "completed" ? (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm rounded-pill"
                            style={{ minHeight: 40, minWidth: 90 }}
                            onClick={() => openTask(task)}
                          >
                            {activeTab === "available" ? "Apply" : "View proof"}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm rounded-pill"
                            style={{ minHeight: 40 }}
                            onClick={() => navigate(`/dashboard/tasks/${String(task._id || "")}`)}
                          >
                            Open
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : visible.length > 0 ? (
        <div
          className="dh-task-grid mx-auto"
          style={{
            maxWidth: 1100,
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
            gap: 16,
            alignItems: "start",
          }}
        >
        {visible.map((t, index) => {
          const task = tk(t) as {
            _id?: string;
            title?: string;
            category?: string;
            review_type?: string;
            review_info?: { left?: number; reviews?: number };
            reward?: { amount_per_worker?: number; amount?: number; currency?: string };
            slots?: { used?: number; max?: number };
          };
          const userStatus =
            activeTab === "ongoing" || activeTab === "completed"
              ? String(t.approval_status || "").toUpperCase()
              : null;
          if (!task) return null;

          return (
            <div key={index} className="card">
              <div className="d-flex justify-content-between align-items-start align-items-md-center flex-wrap gap-3">
                <div className="flex-grow-1" style={{ minWidth: "250px" }}>
                  <h2 className="h6 fw-bold mb-1">{task.title}</h2>
                  <p
                    className="small text-uppercase mb-1"
                    style={{ color: palette.label }}
                  >
                    {task.category}
                  </p>
                  {/* <p className="small mb-2">{task.description}</p> */}
                  <div className="d-flex flex-wrap align-items-center gap-3 small">
                    <div>
                      <div className="mb-1">
                        {/* What one worker earns, not the campaign's whole budget. */}
                        <b>You earn:</b> ₦
                        {(task.reward?.amount_per_worker ?? 0).toLocaleString()}
                      </div>
                      {reviewLabel(task) && (
                        <div className="small">
                          <b>Review:</b> {reviewLabel(task)}
                        </div>
                      )}
                    </div>
                    <div style={{ minWidth: "150px" }}>
                      <div className="d-flex justify-content-between small mb-1">
                        <span>Slots</span>
                        <span>
                          {task.slots?.used ?? 0}/{task.slots?.max ?? 0}
                        </span>
                      </div>
                      <div className="progress" style={{ height: "6px" }}>
                        <div
                          className="progress-bar"
                          style={{
                            width: `${((task.slots?.used ?? 0) / (task.slots?.max || 1)) * 100}%`,
                            backgroundColor: palette.red,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
                {userStatus && (
                  <div className="text-center mt-2">
                    <span
                      className={`badge fs-6 ${userStatus === "PENDING"
                        ? "badge-warning"
                        : userStatus === "REJECTED"
                          ? "badge-danger"
                          : userStatus === "APPROVED"
                            ? "badge-success"
                            : userStatus === "RESUBMIT"
                              ? "badge-warning"
                              : ""
                        }`}
                      style={{
                        background:
                          userStatus === "RESUBMIT" ? "#ff6b35" : undefined,
                        padding: "0.5rem 1rem",
                      }}
                    >
                      {userStatus}
                    </span>
                    {/* Once a submission is settled, say what it was worth. */}
                    {(userStatus === "APPROVED" ||
                      userStatus === "REJECTED") && (
                      <div className="small mt-2" style={{ minWidth: "130px" }}>
                        {userStatus === "APPROVED" ? (
                          <span style={{ color: "#146c43", fontWeight: 600 }}>
                            +{task.reward?.currency || "₦"}
                            {(
                              task.reward?.amount_per_worker ??
                              task.reward?.amount ??
                              0
                            ).toLocaleString()}{" "}
                            earned
                          </span>
                        ) : (
                          <span
                            style={{ color: palette.label }}
                            title="Not paid — this submission was rejected"
                          >
                            <s>
                              {task.reward?.currency || "₦"}
                              {(
                                task.reward?.amount_per_worker ??
                                task.reward?.amount ??
                                0
                              ).toLocaleString()}
                            </s>{" "}
                            not paid
                          </span>
                        )}
                        {userStatus === "APPROVED" && Number(t.bonus_total || 0) > 0 && (
                          <div className="text-success small">+₦{Number(t.bonus_total).toLocaleString()} bonus</div>
                        )}
                        {userStatus === "APPROVED" && Boolean(t.auto_approved_overdue) && (
                          <div className="text-muted small">Paid automatically (employer didn&apos;t review in time)</div>
                        )}
                        {userStatus === "REJECTED" && (
                          <AppealButton proofId={String(t.proof_id || "")} reason={String(t.advertiser_rejection_reason || "")} status={String(t.appeal_status || "")} />
                        )}
                        {(userStatus === "APPROVED" || userStatus === "REJECTED") && Boolean(t.proof_id) && (
                          <div className="mt-2 text-start"><div className="small text-muted">Rate this employer</div>
                            <StarRating label="Rate this employer" tags={["Clear instructions", "Fair review", "Fast review", "Unclear instructions", "Unfair rejection", "Slow review"]} onRate={async (st: number, tg: string[]) => { try { await rateEmployer(String(t.proof_id), st, tg); toast.success("Thanks for rating."); } catch (e: unknown) { const err = e as { response?: { data?: { message?: string } } }; toast.error(err?.response?.data?.message || "Couldn't save the rating."); throw e; } }} />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
                <div className="d-flex gap-2 flex-wrap mt-2"></div>
                <div className="d-flex gap-2 flex-wrap">
                  {activeTab !== "completed" && (
                    <button
                      className="btn btn-primary rounded-pill"
                      style={{ minWidth: "100px", flex: "1" }}
                      onClick={() => openTask(task as Record<string, unknown>)}
                    >
                      {activeTab === "available" ? "Apply" : "View Proof"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        </div>
      ) : (
        <div className="text-center py-5" style={{ color: palette.label }}>
          {list.active && filteredTasks.length ? (
            <>No tasks match. <button type="button" className="btn btn-link p-0 align-baseline" onClick={list.clear}>Clear search and filters</button></>
          ) : activeTab === "available" ? (
            "No available tasks right now. Check back soon!"
          ) : activeTab === "ongoing" ? (
            "You have no ongoing tasks."
          ) : (
            "You have no completed tasks yet."
          )}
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
      {/* Modal */}
      {selectedTask && (
        <ModalTask
          task={selectedTask}
          show={showModal}
          onClose={() => setShowModal(false)}
          isAvailableTask={activeTab === "available"}
        />
      )}
      {/* Edit Proof Modal */}
      {selectedTask && (
        <EditProofModal
          taskProof={selectedTask}
          show={showEditModal}
          onClose={() => setShowEditModal(false)}
        />
      )}
      {/* Multiple-submissions notice for special tasks */}
      <Modal
        show={!!pendingApplyId}
        onHide={() => setPendingApplyId(null)}
        centered
      >
        <Modal.Header
          closeButton
          style={{
            background: palette.cardBg,
            color: palette.text,
            borderColor: "var(--dh-border)",
          }}
        >
          <Modal.Title>Special Task</Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ background: palette.cardBg, color: palette.text }}>
          You can submit this job multiple times to earn more — each valid
          submission is rewarded separately.
        </Modal.Body>
        <Modal.Footer
          style={{ background: palette.cardBg, borderColor: "var(--dh-border)" }}
        >
          <Button
            variant="secondary"
            onClick={() => setPendingApplyId(null)}
          >
            Cancel
          </Button>
          <Button
            style={{ background: palette.red, border: "none" }}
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
