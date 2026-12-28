import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useTheme } from "../../hooks/useThemeContext";
import { useAppData } from "../../hooks/AppDataContext";
import { uploadFile } from "../../services/services";
import ScreeningGate from "../../components/Screening/ScreeningGate";
import safeHtml from "../../utils/safeHtml";
import WorkPlayer from "./WorkPlayer";
import BriefPage from "./BriefPage";
import UgcJob from "./UgcJob";
import api from "../../services/api";
import { reviewLabel } from "../../utils/reviewLabel";
import { stripNumbering } from "../../utils/reviewNumbering";
import SpecialEntries from "../../components/SpecialEntries";
import useDraft from "../../hooks/useDraft";
import ResumePrompt, { SavedNote } from "../../components/ResumePrompt";

export default function TaskDetails() {
  const { theme } = useTheme();
  const { taskId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { tasks, userData, onApplyFunc, showNotification, submitTaskProof } =
    useAppData();
  const [task, setTask] = useState(null);
  const [proofFiles, setProofFiles] = useState<File[]>([]);
  // Tasks with several links: one screenshot for each link, in order.
  const [linkFiles, setLinkFiles] = useState<Array<{ file: File; url: string } | undefined>>([]);
  // Extra proof the campaign's workflow asks for (username, email used, code…).
  const [proofValues, setProofValues] = useState<Record<string, unknown>>({});
  const [previewURLs, setPreviewURLs] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [taskProofId, setTaskProofId] = useState<string | boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [reviewText, setReviewText] = useState("");
  const [reviewTextNote, setReviewTextNote] = useState("");
  const [hasStarted, setHasStarted] = useState(false);
  const [startingBiz, setStartingBiz] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Bank App Download extra fields
  const [accountName, setAccountName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [amountDeposited, setAmountDeposited] = useState("");

  // Bank account opening template: workers bring customers, one entry each.
  const isBank = task?.bank?.template === "bank_account";
  const isAppDownload = !isBank &&
    task?.category?.trim().toLowerCase() ===
    "bank account opening & app download (special)";
  // Any "(Special)" category can be submitted more than once by the same worker.
  const isSpecialTask = task?.category?.trim().toLowerCase().includes("special");
  // Special Tasks (not account opening): several entries at once, and more any time after.
  const entriesMode = Boolean(isSpecialTask && !isBank);
  const isPolitical = task?.category === "Political Campaign";
  // Polls and other workflows without a screenshot field don't ask for one.
  const needsShot = !task?.workflow?.proof?.length || task.workflow.proof.some((f) => f.type === "shot");
  const taskLinks: Array<{ url: string; label?: string }> =
    Array.isArray(task?.links) && task.links.length > 1 ? task.links : [];
  const multiLink = taskLinks.length > 1;
  const linksReady = !multiLink || taskLinks.every((_, i) => Boolean(linkFiles[i]));
  const pickLinkFile = (i: number, file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { showNotification?.("Only image files are allowed", "error"); return; }
    if (file.size > 5 * 1024 * 1024) { showNotification?.("That file is over the 5MB limit", "error"); return; }
    setLinkFiles((prev) => {
      const next = [...prev];
      if (next[i]?.url) URL.revokeObjectURL(next[i]!.url);
      next[i] = { file, url: URL.createObjectURL(file) };
      return next;
    });
  };
  const gpsKeys: string[] = (task?.workflow?.proof || [])
    .filter((f: { type?: string; key?: string }) => f.type === "gps")
    .map((f: { key: string }) => f.key);
  const keptValues = Object.fromEntries(
    Object.entries(proofValues || {}).filter(([k]) => !gpsKeys.includes(k))
  );
  const proofDraft = useDraft<{ values: Record<string, unknown> }>({
    kind: "proof",
    key: String(taskId || ""),
    enabled: Boolean(taskId),
    data: { values: keptValues },
    apply: (d) => {
      if (d.values && typeof d.values === "object") {
        setProofValues((v) => ({ ...d.values, ...v }));
      }
    },
    isEmpty: !Object.values(keptValues).some((v) =>
      typeof v === "string"
        ? Boolean(v.trim())
        : v && typeof v === "object"
          ? Object.keys(v).length > 0
          : false
    ),
    title: task?.title || "Task proof",
    route: `/dashboard/tasks/${taskId}`,
  });
  const startBusiness = async () => {
    if (!task?._id) return;
    setStartingBiz(true);
    try {
      const res = await api.post("/tasks/start", { task_id: task._id });
      const d = (res.data?.data || {}) as { _id?: string; business?: Record<string, unknown> };
      if (d._id) { setHasStarted(true); setTaskProofId(d._id); }
      if (d.business) setTask((t: Record<string, unknown> | null) => (t ? { ...t, business: d.business } : t));
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } };
      showNotification?.(err?.response?.data?.message || "Couldn't start this task. Try again.", "error");
    } finally {
      setStartingBiz(false);
    }
  };
  const [locating, setLocating] = useState("");
  // Location proof: read the phone's GPS now; the server checks it is inside a target area.
  const checkLocation = (key) => {
    if (!navigator.geolocation) return showNotification?.("This phone or browser can't share a location. Try another browser.", "error");
    setLocating(key);
    navigator.geolocation.getCurrentPosition(
      (p) => { setLocating(""); setProofValues((v) => ({ ...v, [key]: `${p.coords.latitude},${p.coords.longitude},${p.coords.accuracy},${Date.now()}` })); },
      (err) => { setLocating(""); showNotification?.(err.code === 1 ? "Allow location for DailyHustle in your browser settings, then try again." : "Couldn't get your location. Turn on GPS or step outside and try again.", "error"); },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
    return undefined;
  };

  const isDark = theme === "dark";
  const bg = "var(--dh-bg-gradient)";
  const cardBg = "var(--dh-card-bg)";
  const text = "var(--dh-text)";
  const primary = "var(--dh-primary)";

  useEffect(() => {
    const fetchTask = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/tasks/${taskId}`);
        const taskData = res.data?.data || null;
        setTask(taskData);

        // Check if user has already started this task
        const userTask = userData?.tasks?.find(
          (t) => t.task?._id === taskId || t.task_id === taskId,
        );
        if (userTask) {
          setHasStarted(true);
          setTaskProofId(userTask._id);
        }
      } catch (error) {
        console.error("Failed to fetch task", error);
        showNotification?.("Failed to load task details", "error");
      } finally {
        setLoading(false);
      }
    };
    fetchTask();
  }, [taskId, showNotification]);

  useEffect(() => {
    if (task?.review_type?.toUpperCase() === "CLOSED") {
      const fetchReviewText = async () => {
        try {
          const baseURL =
            import.meta.env.VITE_API_BASE_URL ||
            "https://daily-hustle-backend-05mi.onrender.com/api/v1";
          const res = await fetch(
            `${baseURL}/tasks/${taskId}/closed-review-option`,
            {
              credentials: "include",
              headers: { "x-dh-app": "user" },
            },
          );
          const data = await res.json();
          setReviewText(stripNumbering(data?.data?.closed_review_option || ""));
          setReviewTextNote(res.ok ? "" : data?.message || "Your review text isn't available right now.");
        } catch (error) {
          console.error("Failed to fetch review text", error);
          setReviewTextNote("Couldn't load your review text. Check your connection and refresh.");
        }
      };
      fetchReviewText();
    }
    // Fetch again once the worker starts: the text is then fixed to them.
  }, [task, taskId, hasStarted]);

  const handleStartJob = () => {
    if (multiLink) {
      // Several links: the worker opens each from the list below.
    } else if (task.task_site) {
      window.open(task.task_site, "_blank");
    }
    if (!hasStarted) {
      setTaskProofId(true);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (!selected.length) return;

    const invalid = selected.filter(f => !f.type.startsWith("image/"));
    if (invalid.length) {
      showNotification?.("Only image files are allowed", "error");
      return;
    }
    const tooBig = selected.filter(f => f.size > 5 * 1024 * 1024);
    if (tooBig.length) {
      showNotification?.(`${tooBig.length} file(s) exceed the 5MB limit`, "error");
      return;
    }

    // Append to existing selections instead of replacing
    setProofFiles(prev => [...prev, ...selected]);
    setPreviewURLs(prev => [...prev, ...selected.map(f => URL.createObjectURL(f))]);
    // Reset input so same file can be re-selected if removed
    e.target.value = "";
  };

  const handleRemoveFile = (index) => {
    setProofFiles(prev => prev.filter((_, i) => i !== index));
    setPreviewURLs(prev => {
      URL.revokeObjectURL(prev[index]);
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (multiLink && !linksReady) {
      showNotification?.(`Add one screenshot for each of the ${taskLinks.length} links`, "error");
      return;
    }
    if (!multiLink && proofFiles.length === 0 && needsShot) {
      showNotification?.("Please upload at least one proof image", "error");
      return;
    }

    // Validate Bank App Download extra fields
    if (isAppDownload) {
      if (!accountName.trim()) {
        showNotification?.("Please enter your account name", "error");
        return;
      }
      if (!accountNumber.trim()) {
        showNotification?.("Please enter your account number", "error");
        return;
      }
      if (!amountDeposited.trim()) {
        showNotification?.("Please enter the amount deposited", "error");
        return;
      }
    }

    setIsSubmitting(true);
    try {
      // Upload all files in parallel
      let linkShots: string[] | null = null;
      if (multiLink) {
        const ups = await Promise.all(taskLinks.map((_, i) => uploadFile(linkFiles[i]!.file)));
        linkShots = ups.map((r) => r.data?.data?.[0]?.src as string);
        if (linkShots.some((x) => !x)) throw new Error("A screenshot didn't upload. Please try again.");
      }
      const uploadResults = multiLink ? [] : await Promise.all(proofFiles.map(f => uploadFile(f)));
      const srcs = multiLink && linkShots ? [linkShots[0]] : uploadResults.map(r => r.data?.data?.[0]?.src as string).filter(Boolean);
      if (!srcs.length && needsShot) throw new Error("Upload failed — no URLs returned");

      const baseURL = import.meta.env.VITE_API_BASE_URL || "https://daily-hustle-backend-05mi.onrender.com/api/v1";

      // Campaigns with a workflow get one value per proof field; older ones just the screenshots.
      const wfFields = (task.workflow?.proof || []).filter((f) => f.type !== "shot");
      const shotField = (task.workflow?.proof || []).find((f) => f.type === "shot");
      let src: unknown = srcs.length > 1 ? srcs : srcs[0];
      if (wfFields.length) {
        const missing = wfFields.filter((f) => f.required && !String(proofValues[f.key] ?? "").trim());
        if (missing.length) throw new Error("Please add: " + missing.map((f) => f.label).join(", "));
        src = { ...(shotField ? { [shotField.key]: srcs.join(" ") } : {}), ...Object.fromEntries(wfFields.map((f) => [f.key, f.type === "check" ? (proofValues[f.key] ? "yes" : "") : String(proofValues[f.key] ?? "").trim()])) };
      }
      const payload: Record<string, unknown> = { task_id: task._id, src, ...(linkShots && { link_proofs: linkShots }) };
      if (isSpecialTask) {
        // Credit whoever shared this special task's link (server re-validates).
        const referrer =
          searchParams.get("ref") || localStorage.getItem(`dh_task_ref_${taskId}`);
        if (referrer) payload.referred_by = referrer;
      }
      if (isAppDownload) {
        payload.account_name = accountName.trim();
        payload.account_number = accountNumber.trim();
        payload.amount_deposited = Number(amountDeposited.trim());
      }

      const response = await fetch(`${baseURL}/tasks/start`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "x-dh-app": "user",
        },
        body: JSON.stringify(payload)
      });

      const result = await response.json();

      if (response.ok) {
        await proofDraft.clear();
        if (isBank) {
          // Stay here so the worker can add the next customer straight away.
          showNotification?.("Entry sent. It's paid once the bank confirms the account. You can add your next customer now.", "success");
          setProofValues({}); setProofFiles([]);
          if (fileInputRef.current) fileInputRef.current.value = "";
          return;
        }
        const message = result?.message || "Proof submitted successfully!";
        showNotification?.(message, "success");
        navigate("/dashboard/tasks");
      } else {
        throw new Error(result?.message || "Submission failed");
      }
    } catch (err) {
      showNotification?.(err.message || "Submission failed", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div
        className="container-fluid py-4 min-vh-100"
        style={{ background: bg, color: text }}
      >
        <div className="text-center py-5">
          <div
            className="spinner-border"
            style={{ color: primary }}
            role="status"
          >
            <span className="visually-hidden">Loading...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!task) {
    return (
      <div
        className="container-fluid py-4 min-vh-100"
        style={{ background: bg, color: text }}
      >
        <div className="text-center py-5">Task not found</div>
      </div>
    );
  }

  // UGC Creation: creators apply, are hired and deliver step by step.
  if (task?.ugc?.template === "ugc") {
    return (
      <div className="container-fluid py-4 px-3 min-vh-100" style={{ background: bg, color: text }}>
        <button type="button" className="btn btn-link text-decoration-none mb-3 px-0" onClick={() => navigate("/dashboard/tasks")} style={{ color: primary }}>← Back to Tasks</button>
        <div className="card p-4 mb-3" style={{ background: cardBg, border: "none", borderRadius: "12px" }}>
          <div className="small text-muted mb-1">UGC job · {task.sub_category}</div>
          <h1 className="h4 fw-bold mb-0">{task.title}</h1>
        </div>
        <ScreeningGate taskId={taskId}>
          <UgcJob task={task} notify={showNotification} />
        </ScreeningGate>
      </div>
    );
  }

  // Creative briefs: one entry per worker, paid only if chosen.
  if (task?.creative?.template === "creative") {
    return (
      <div className="container-fluid py-4 px-3 min-vh-100" style={{ background: bg, color: text }}>
        <button type="button" className="btn btn-link text-decoration-none mb-3 px-0" onClick={() => navigate("/dashboard/tasks")} style={{ color: primary }}>← Back to Tasks</button>
        <div className="card p-4 mb-3" style={{ background: cardBg, border: "none", borderRadius: "12px" }}>
          <div className="small text-muted mb-1">Creative brief · {task.sub_category}</div>
          <h1 className="h4 fw-bold mb-0">{task.title}</h1>
        </div>
        <ScreeningGate taskId={taskId}>
          <BriefPage task={task} notify={showNotification} />
        </ScreeningGate>
      </div>
    );
  }

  // AI data work: done item by item in the work player, not with proof.
  if (task?.data?.template === "data_work") {
    return (
      <div className="container-fluid py-4 px-3 min-vh-100" style={{ background: bg, color: text }}>
        <button type="button" className="btn btn-link text-decoration-none mb-3 px-0" onClick={() => navigate("/dashboard/tasks")} style={{ color: primary }}>← Back to Tasks</button>
        <div className="card p-4 mb-3" style={{ background: cardBg, border: "none", borderRadius: "12px" }}>
          <div className="d-flex justify-content-between align-items-start gap-3 mb-2">
            <h1 className="h4 fw-bold mb-0">{task.title}</h1>
            <div className="text-end">
              <div className="fw-bold fs-3" style={{ color: primary, lineHeight: 1 }}>₦{Number(task.reward?.amount_per_worker || 0).toLocaleString()}</div>
              <div className="small text-muted">per accepted answer</div>
            </div>
          </div>
          {task.description && <div className="small" dangerouslySetInnerHTML={{ __html: safeHtml(task.description) }} />}
        </div>
        <ScreeningGate taskId={taskId}>
          <WorkPlayer task={task} notify={showNotification} />
        </ScreeningGate>
      </div>
    );
  }

  return (
    <div
      className="container-fluid py-4 px-3 min-vh-100"
      style={{ background: bg, color: text }}
    >
      <div className="mb-4">
        <button
          className="btn btn-link text-decoration-none"
          onClick={() => navigate("/dashboard/tasks")}
          style={{ color: primary }}
        >
          ← Back to Tasks
        </button>
      </div>

      <div className="row">
        <div className="col-12">
          <div
            className="card p-4 mb-4"
            style={{ background: cardBg, border: "none", borderRadius: "12px" }}
          >
            {/* The task's own title and what this worker earns (was a fixed "Sign Up Job" label). */}
            <div className="d-flex justify-content-between align-items-start gap-3 mb-2">
              <h1 className="h4 fw-bold mb-0">{task.title}</h1>
              <div className="text-end">
                <div className="fw-bold fs-3" style={{ color: primary, lineHeight: 1 }}>₦{Number(task.reward?.amount_per_worker || 0).toLocaleString()}</div>
                <div className="small text-muted">{isBank ? "up to, per customer" : "you earn"}</div>
              </div>
            </div>
            <p className="small mb-4" style={{ color: primary }}>Read the steps carefully and send proof only after you've finished.</p>

            <div
              className="row text-center mb-4 p-3"
              style={{
                background: isDark ? "#2a2a2d" : "#f8f9fa",
                borderRadius: "8px",
              }}
            >
              <div className="col-4">
                <div
                  className="small text-uppercase mb-1"
                  style={{ color: "var(--dh-muted)" }}
                >
                  Workers Needed
                </div>
                <div className="fw-bold fs-5">{task.slots?.max ?? 0}</div>
              </div>
              <div className="col-4">
                <div
                  className="small text-uppercase mb-1"
                  style={{ color: "var(--dh-muted)" }}
                >
                  Workers Applied
                </div>
                <div className="fw-bold fs-5">{task.slots?.used ?? 0}</div>
              </div>
              <div className="col-4">
                <div
                  className="small text-uppercase mb-1"
                  style={{ color: "var(--dh-muted)" }}
                >
                  Job ID
                </div>
                <div className="fw-bold fs-5">
                  {task._id?.slice(-6) || "N/A"}
                </div>
              </div>
            </div>

            <div className="mb-4">
              <h2 className="h6 fw-bold mb-2">Instructions</h2>
              <div
                className="p-3"
                style={{
                  background: isDark ? "#2a2a2d" : "#fff9e6",
                  borderRadius: "8px",
                  border: "1px solid #ffc107",
                  boxShadow: isDark
                    ? "0 4px 12px rgba(0,0,0,0.35)"
                    : "0 4px 12px rgba(0,0,0,0.1)",
                }}
              >
                <div
                  dangerouslySetInnerHTML={{
                    __html: safeHtml(task.instructions || "No instructions provided") }}
                />
              </div>
            </div>

            {task.description && (
              <div className="mb-2">
                <h2 className="h6 fw-bold mb-2">Description</h2>
                <div dangerouslySetInnerHTML={{ __html: safeHtml(task.description) }} />
              </div>
            )}

            {isBank && (() => {
              const b = task.bank;
              const ng = (n) => `₦${Number(n || 0).toLocaleString("en-NG")}`;
              const steps = (b.milestones && b.milestones.length) ? b.milestones : [{ key: "opened_funded", rule: "opened_funded", label: "Account opened and funded", amount: task.reward?.amount_per_worker }];
              const earn = steps.filter((m) => Number(m.amount) > 0).map((m) => (
                m.rule === "opened" ? `${ng(m.amount)} for each account opened`
                  : m.rule === "opened_funded" ? `${ng(m.amount)} for each account opened and funded${b.min_deposit ? ` with at least ${ng(b.min_deposit)}` : ""}`
                    : m.rule === "funded_later" ? `${ng(m.amount)} when an account opened in an earlier month is funded${b.min_deposit ? ` with at least ${ng(b.min_deposit)}` : ""}`
                      : `${ng(m.amount)} extra for: ${m.label}`));
              const funded = steps.some((m) => m.rule === "opened_funded" || m.rule === "funded_later");
              const when = b.schedule === "monthly"
                ? `Earnings are worked out monthly and paid in the first week of the following month, once ${b.bank_name}'s report confirms them.`
                : `You're paid when ${b.bank_name} confirms the account, usually within ${b.payout_days || 7} days.`;
              const shareText = `Open your ${b.bank_name} account online in a few minutes: ${b.link}${b.referral_code ? `\nUse referral code ${b.referral_code} when you sign up.` : ""}${funded && b.min_deposit ? `\nAdd at least ${ng(b.min_deposit)} to activate it. It stays your money.` : ""}`;
              const copy = async (t, what) => { try { await navigator.clipboard.writeText(t); showNotification?.(`${what} copied.`, "success"); } catch { showNotification?.(`Couldn't copy. Select the ${what.toLowerCase()} and copy it.`, "error"); } };
              return (
                <div className="border border-danger-subtle rounded-3 p-3 mb-3" style={{ background: "rgba(211,42,29,0.04)" }} aria-label="How this task works">
                  <h2 className="h6 fw-bold mb-2">Share with your customers</h2>
                  <div className="d-flex flex-wrap gap-2 align-items-center mb-2">
                    {b.referral_code ? (<>
                      <span className="small">Referral code</span>
                      <code className="fs-6 px-2 py-1 bg-white border rounded">{b.referral_code}</code>
                      <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => copy(b.referral_code, "Referral code")}>Copy code</button>
                    </>) : (
                      <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => copy(b.link, "Link")}>Copy link</button>
                    )}
                    <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => copy(shareText, "Message")}>Copy message</button>
                    <a className="btn btn-sm btn-success" href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer"><i className="bi bi-whatsapp me-1" aria-hidden="true" />Share on WhatsApp</a>
                  </div>
                  {earn.length > 0 && (
                    <div className="small mb-2">
                      <b>You earn, per customer:</b>
                      <ul className="mb-0 ps-3">{earn.map((e) => <li key={e}>{e}</li>)}</ul>
                    </div>
                  )}
                  <ul className="small mb-0 ps-3">
                    <li>Each customer opens the account <b>themselves, on their own phone</b>. Never type their BVN, NIN, PIN or codes, and never take the selfie for them.</li>
                    <li>Send <b>one entry per customer</b>. The same account is accepted once.</li>
                    <li>{when}</li>
                    {b.note ? <li>{b.note}</li> : null}
                  </ul>
                </div>
              );
            })()}
            {task.employer && (
              <div className="border rounded-3 p-2 mb-3 small d-flex flex-wrap gap-3 align-items-center" aria-label="About this employer">
                <strong>About this employer</strong>
                {task.employer.new_employer ? <span className="badge text-bg-light border">New employer</span> : null}
                {task.employer.stars !== null && <span><i className="bi bi-star-fill text-warning me-1" aria-hidden="true" />{task.employer.stars} from {task.employer.ratings} workers</span>}
                {task.employer.approval_rate !== null && <span>Approves {task.employer.approval_rate}% of work</span>}
                {task.employer.avg_review_hours !== null && <span>Reviews in about {task.employer.avg_review_hours < 1 ? "under an hour" : `${Math.round(task.employer.avg_review_hours)} h`}</span>}
                <span className="text-muted">Work not reviewed in time is paid automatically.</span>
              </div>
            )}
            {task.schedule && (task.schedule.ends_at || task.schedule.daily_cap) && (
              <p className="small text-muted mb-2">{task.schedule.ends_at ? `Ends ${new Date(task.schedule.ends_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}. ` : ""}{task.schedule.daily_cap ? `Up to ${task.schedule.daily_cap} workers a day.` : ""}</p>
            )}

            <div className="row mb-2">
              <div className="col-md-6 mb-3">
                <strong>Category:</strong> {task.category}
              </div>
              {task.review_type && (
                <div className="col-md-6 mb-3">
                  <strong>Review type:</strong> {reviewLabel(task) || task.review_type}
                </div>
              )}
              <div className="col-md-6 mb-3">
                <strong>Approval Mode:</strong> {task.approval?.mode || "Self"}
              </div>
              <div className="col-md-6 mb-3">
                <strong>Duration:</strong> {task.min_duration ?? "N/A"}
              </div>
            </div>

            {task.review_type?.toUpperCase() === "CLOSED" && reviewText && (
              <div
                className="mb-4 p-3"
                style={{
                  background: isDark ? "#2a2a2d" : "#f8f9fa",
                  borderRadius: "8px",
                  border: "1px solid #ddd",
                }}
              >
                <h2 className="h6 fw-bold mb-2" style={{ color: primary }}>
                  ⚠️ Review Text
                </h2>
                <p className="small mb-2">
                  Paste the text as it is on the job site.
                </p>
                <div className="d-flex gap-2 align-items-center">
                  <input
                    type="text"
                    className="form-control"
                    value={reviewText}
                    readOnly
                  />
                  <button
                    className="btn btn-sm"
                    style={{ background: primary, color: "#fff", whiteSpace: "nowrap" }}
                    onClick={() => {
                      navigator.clipboard.writeText(reviewText);
                      showNotification?.("Review text copied!", "success");
                    }}
                  >
                    Copy
                  </button>
                </div>
              </div>
            )}

            {task.review_type?.toUpperCase() === "CLOSED" && reviewTextNote && !reviewText && (
              <div className="alert alert-warning small mb-4" role="status">{reviewTextNote}</div>
            )}

            {task.category === "Review" && task.review_type?.toUpperCase() !== "CLOSED" && (
              <div
                className="mb-4 p-3"
                style={{
                  background: isDark ? "#2a2a2d" : "#f8f9fa",
                  borderRadius: "8px",
                  border: "1px solid var(--dh-line, #ddd)",
                }}
              >
                <h2 className="h6 fw-bold mb-2" style={{ color: primary }}>
                  ✍️ Open review: write your own
                </h2>
                <p className="small mb-0">
                  Write the review yourself, in your own words. No review text is given for this job.
                  Follow the instructions above, post it on the job site, then send the link and a screenshot.
                </p>
              </div>
            )}

            {multiLink && (
              <div className="mt-4 p-3 rounded" style={{ border: `1px solid ${primary}33` }}>
                <h2 className="h6 fw-bold mb-2">Do this on all {taskLinks.length} links</h2>
                <ol className="ps-3 mb-1">
                  {taskLinks.map((l) => (
                    <li key={l.url} className="mb-1" style={{ overflowWrap: "anywhere" }}>
                      {l.label ? <b>{l.label}: </b> : null}
                      <a href={l.url} target="_blank" rel="noopener noreferrer">{l.url}</a>
                    </li>
                  ))}
                </ol>
                <p className="small text-muted mb-0">
                  You&apos;re paid once, for the whole task, when all {taskLinks.length} screenshots are approved.
                </p>
              </div>
            )}

            {!entriesMode && (!hasStarted || isSpecialTask) && (
              <div className="mb-4 mt-4">
                <ScreeningGate taskId={taskId}>
                <button
                  className="btn btn-dark fw-bold px-4 py-2"
                  onClick={handleStartJob}
                >
                  START JOB
                </button>
                </ScreeningGate>
                {isSpecialTask && hasStarted && (
                  <p className="small text-muted mt-2 mb-0">
                    This is a special task — you can submit it again to earn more.
                  </p>
                )}
              </div>
            )}

            {entriesMode ? <SpecialEntries task={task} notify={showNotification} /> : (
            <div className="mb-4">
              <h2 className="h4 fw-bold mb-3" style={{ color: primary }}>
                🚨 Read Carefully & Submit
              </h2>
              <p className="small mb-3">{needsShot ? "Send the proof this job asks for: the screenshots and details below." : "Answer below and send. No screenshot is needed."}</p>

              <h2 className="h6 fw-bold mb-3">Submit Details To Proceed</h2>
              <ResumePrompt draft={proofDraft} what="proof (add any screenshots again)" />
              <SavedNote draft={proofDraft} />
              <p className="small text-danger mb-2">⚠️ Incomplete Submission = No Payment</p>

              {isPolitical && task?.political && (
                <div className="alert alert-warning small" role="note">
                  <b>Political job</b> for the {task.political.election?.name} election. Every post must show: <b>{task.political.sponsor}</b>. Closes {new Date(task.political.cutoff_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}, 24 hours before polling day.
                  {task.political.areas?.length > 0 && <> Do it inside: {task.political.areas.map((a) => a.name).join(", ")}.</>}
                  <div className="mt-1">Never accept money for your vote or voter card, never share your PVC, and do nothing at a polling unit. Nobody else sees that you took part.</div>
                </div>
              )}
              {task?.business?.template === "business" && (
                <div className="alert alert-light border small" role="note">
                  <div className="fw-bold mb-1"><i className="bi bi-briefcase me-1" aria-hidden="true" />{task.business.provider} account for {task.business.business_name}</div>
                  <div>The account belongs to the business, for its own use ({task.business.purpose === "Other" ? task.business.purpose_note : String(task.business.purpose || "").toLowerCase()}). Name it <b>{task.business.display_name}</b>, and start the address with <b>{task.business.name_pattern}</b>.</div>
                  {task.business.recovery_hidden ? (
                    <div className="mt-2">
                      <div className="mb-2">Press Start to hold your place and see the business&apos;s recovery email and phone. You&apos;ll need them while you set up the account.</div>
                      <button type="button" className="btn btn-danger btn-sm fw-semibold" disabled={startingBiz} onClick={startBusiness}>{startingBiz ? "Starting…" : "Start and show the recovery details"}</button>
                    </div>
                  ) : (
                    <div className="mt-2 p-2 rounded-3" style={{ background: isDark ? "#3a2523" : "#fff7f6" }}>
                      <div>Recovery email: <b>{task.business.recovery_email}</b></div>
                      <div>Recovery phone: <b>{task.business.recovery_phone}</b></div>
                      {task.business.profile && task.business.logo_url && <div>Logo: <a href={task.business.logo_url} target="_blank" rel="noopener noreferrer">open the logo</a></div>}
                      {task.business.profile && task.business.signature && <div className="mt-1">Signature:<pre className="mb-0 small" style={{ whiteSpace: "pre-wrap", font: "inherit" }}>{task.business.signature}</pre></div>}
                    </div>
                  )}
                  <div className="mt-2"><b>Never send the password</b>, here or anywhere. Remove any phone or email of your own from the account, then sign out on every device. The business takes the account over with its recovery details, and you&apos;re paid when they approve.</div>
                </div>
              )}
              {task?.fmcg?.template === "fmcg" && (
                <div className="alert alert-info small" role="note">
                  <b>{task.fmcg.type}</b> for {task.fmcg.brand}: {(task.fmcg.products || []).join(", ")}.
                  {(task.workflow?.proof || []).some((f) => f.type === "gps") && <> At the shop, press “Check my location” just before you send{task.fmcg.areas?.length ? <>, inside {task.fmcg.areas.map((a) => a.name).join(", ")}</> : null}. The employer sees the shop's area, not your exact position.</>}
                  <div className="mt-1">Ask before taking photos, follow the shop's rules, and keep customers and staff out of your photos.{task.workflow?.repeat === "multi" ? " You can do this at more than one shop." : ""}</div>
                </div>
              )}
              {(task?.workflow?.proof || []).filter((f) => f.type !== "shot").map((f) => (
                <div className="mb-3" key={f.key}>
                  {f.type === "gps" ? (
                    <div>
                      <div className="fw-bold mb-1">{f.label}</div>
                      <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => checkLocation(f.key)} disabled={locating === f.key}>
                        <i className="bi bi-geo-alt me-1" aria-hidden="true" />{locating === f.key ? "Checking…" : proofValues[f.key] ? "Check my location again" : "Check my location"}
                      </button>
                      {proofValues[f.key] && <div className="small text-success mt-1" role="status">Location captured (about {Math.round(Number(String(proofValues[f.key]).split(",")[2]))} m accurate). Send within 15 minutes.</div>}
                      <div className="form-text">Only the area and distance are shown to the employer. Your exact location is deleted 30 days after review.</div>
                    </div>
                  ) : f.type === "choice" ? (
                    <fieldset>
                      <legend className="fs-6 fw-bold mb-1">{f.label}</legend>
                      {(f.options || []).map((o, i) => (
                        <div className="form-check" key={o}>
                          <input id={`pf-${f.key}-${i}`} type="radio" name={`pf-${f.key}`} className="form-check-input" checked={proofValues[f.key] === o} onChange={() => setProofValues({ ...proofValues, [f.key]: o })} />
                          <label className="form-check-label" htmlFor={`pf-${f.key}-${i}`}>{o}</label>
                        </div>
                      ))}
                    </fieldset>
                  ) : f.type === "check" ? (
                    <div className="form-check">
                      <input id={`pf-${f.key}`} type="checkbox" className="form-check-input" checked={!!proofValues[f.key]} onChange={(e) => setProofValues({ ...proofValues, [f.key]: e.target.checked })} />
                      <label className="form-check-label" htmlFor={`pf-${f.key}`}>{f.label}{f.required ? "" : " (optional)"}</label>
                    </div>
                  ) : (<>
                    <label className="form-label fw-bold" htmlFor={`pf-${f.key}`}>{f.label}{f.required ? "" : " (optional)"}</label>
                    {isBank && f.key === "account_last4" ? (
                      <input id={`pf-${f.key}`} className="form-control" inputMode="numeric" pattern="[0-9]{4}" autoComplete="off" placeholder="e.g. 4821" aria-describedby={`pf-${f.key}-hint`} value={String(proofValues[f.key] ?? "")} onChange={(e) => setProofValues({ ...proofValues, [f.key]: e.target.value.replace(/\D/g, "").slice(-4) })} />
                    ) : null}
                    {isBank && f.key === "account_last4" ? (
                      <div id={`pf-${f.key}-hint`} className="form-text">Only the last 4 digits are kept, even if you paste the full number.</div>
                    ) : isBank && f.key === "customer_name" ? (
                      <input id={`pf-${f.key}`} className="form-control" autoComplete="off" placeholder="First and last name, as on the account" value={String(proofValues[f.key] ?? "")} onChange={(e) => setProofValues({ ...proofValues, [f.key]: e.target.value })} />
                    ) : f.type === "text" ? (
                      <textarea id={`pf-${f.key}`} className="form-control" rows={3} value={String(proofValues[f.key] ?? "")} onChange={(e) => setProofValues({ ...proofValues, [f.key]: e.target.value })} />
                    ) : (
                      <input id={`pf-${f.key}`} className="form-control" inputMode={f.type === "phone" ? "tel" : f.type === "email" ? "email" : "text"} value={String(proofValues[f.key] ?? "")} onChange={(e) => setProofValues({ ...proofValues, [f.key]: e.target.value })} placeholder={f.type === "handle" ? "@yourusername" : f.type === "link" ? "https://" : ""} />
                    )}
                  </>)}
                </div>
              ))}

              {multiLink && (
                <div className="mb-3">
                  <label className="form-label fw-bold">One screenshot for each link ({taskLinks.length})</label>
                  <ol className="ps-3 mb-0">
                    {taskLinks.map((l, i) => (
                      <li key={l.url} className="mb-3">
                        <div className="small mb-1" style={{ overflowWrap: "anywhere" }}>
                          {l.label ? <b>{l.label}: </b> : null}
                          <a href={l.url} target="_blank" rel="noopener noreferrer">{l.url}</a>
                        </div>
                        <label className="visually-hidden" htmlFor={`lf${i}`}>Screenshot for link {i + 1}</label>
                        <input
                          id={`lf${i}`}
                          type="file"
                          accept="image/*"
                          className="form-control form-control-sm"
                          onChange={(e) => { pickLinkFile(i, e.target.files?.[0]); e.target.value = ""; }}
                        />
                        {linkFiles[i] && (
                          <img
                            src={linkFiles[i]!.url}
                            alt={`Screenshot for link ${i + 1}`}
                            className="rounded mt-2"
                            style={{ width: 90, height: 90, objectFit: "cover", border: `2px solid ${primary}` }}
                          />
                        )}
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {needsShot && !multiLink && <div className="mb-3">
                <label className="form-label fw-bold">Upload Screenshots</label>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="form-control"
                  accept="image/*"
                  multiple
                  onChange={handleFileChange}
                />
                {previewURLs.length > 0 && (
                  <div className="mt-3 d-flex flex-wrap gap-2">
                    {previewURLs.map((url, i) => (
                      <div key={i} style={{ position: "relative", display: "inline-block" }}>
                        <img
                          src={url}
                          alt={`Preview ${i + 1}`}
                          className="rounded"
                          style={{ width: "100px", height: "100px", objectFit: "cover", border: `2px solid ${primary}` }}
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveFile(i)}
                          style={{
                            position: "absolute",
                            top: "-6px",
                            right: "-6px",
                            width: "20px",
                            height: "20px",
                            borderRadius: "50%",
                            background: "#dc3545",
                            color: "#fff",
                            border: "none",
                            fontSize: "0.7rem",
                            lineHeight: 1,
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            padding: 0
                          }}
                          title="Remove"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {proofFiles.length > 0 && (
                  <small className="text-muted mt-1 d-block">
                    {proofFiles.length} image{proofFiles.length > 1 ? "s" : ""} selected
                  </small>
                )}
              </div>}

              {/* Bank App Download extra fields */}
              {isAppDownload && (
                <div
                  className="p-3 mb-3 rounded-3"
                  style={{
                    background: isDark ? "#1e2a1e" : "#f0fff4",
                    border: "1px solid #146c43"
                  }}
                >
                  <h2 className="h6 fw-bold mb-3" style={{ color: "#146c43" }}>
                    <i className="bi bi-phone-fill me-2" />
                    App Download Details
                  </h2>
                  <p className="small text-muted mb-3">
                    Since this is an Bank App Download (Special) task, please provide the bank account details linked to the app you downloaded.
                  </p>

                  <div className="mb-3">
                    <label className="form-label fw-semibold">
                      Account Name <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. John Doe"
                      value={accountName}
                      onChange={(e) => setAccountName(e.target.value)}
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold">
                      Account Number <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. 0123456789"
                      value={accountNumber}
                      maxLength={20}
                      onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ""))}
                    />
                  </div>

                  <div className="mb-4">
                    <label className="form-label fw-semibold">
                      Amount Deposited <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. 5000"
                      value={amountDeposited}
                      onChange={(e) => setAmountDeposited(e.target.value.replace(/\D/g, ""))}
                    />
                  </div>

                  <div className="alert d-flex align-items-center mb-2" role="alert" style={{ border: "none", backgroundColor: isDark ? "rgba(13, 202, 240, 0.1)" : "#e0f2fe", color: isDark ? "#38bdf8" : "#0369a1", borderRadius: "8px" }}>
                    <i className="bi bi-info-circle-fill me-3 fs-4"></i>
                    <div>
                      <div className="small fw-bold text-uppercase opacity-75 mb-1" style={{ letterSpacing: "0.5px" }}>Bank Code</div>
                      <div className="fw-bold fs-6">044 (Access Bank)</div>
                    </div>
                  </div>


                </div>
              )}

              {isBank ? (
                <div className="small text-muted mb-3">
                  <p>Send one entry for each customer, right after they open and fund their account.</p>
                  <p>Entries aren't approved automatically. You're paid when {task.bank.bank_name}'s report confirms the account{task.bank.referral_code ? ` under code ${task.bank.referral_code}` : ""}{task.bank.schedule === "monthly" ? ", in the first week of the following month" : `, usually within ${task.bank.payout_days || 7} days`}. Each step (such as funding or a card being issued) is paid once, in the report where it first shows. Entries not in a report stay waiting and are checked again against the next one.</p>
                  <p>Entries for accounts that weren't opened by the customer themselves, or that use someone else's details, are rejected and can lead to your account being suspended.</p>
                  <p>For questions, contact support and include the job ID.</p>
                </div>
              ) : (
              <div className="small text-muted mb-3">
                <p>
                  Complete only the job exactly as described. Do not add extra
                  tasks.
                </p>
                <p>
                  After completing the work, submit the required proof
                  immediately. The reviewer has {task?.approval?.num_days || 3} days to approve or reject your
                  submission.
                </p>
                <p>
                  If they do not respond within {task?.approval?.num_days || 3} days, the job will be
                  automatically approved. Incorrect submissions will result in
                  blacklisting and loss of access to future jobs.
                </p>
                <p>
                  If your proof is rejected, use the "Choose File" button to
                  resubmit promptly. Repeated rejections may lead to account
                  suspension.
                </p>
                <p>
                  For questions, issues, or to report requests that go beyond
                  the listed task, contact support immediately.
                </p>
                <p>
                  We review all disputes fairly. For urgent help or to report
                  violations, email support at{" "}
                  <strong>info@dailyhustle.com</strong> and include the job ID.
                </p>
                <p>Thank you for your cooperation and attention to detail.</p>
              </div>
              )}

              <div className="form-check mb-3">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="confirmCheck"
                  checked={confirmChecked}
                  onChange={(e) => setConfirmChecked(e.target.checked)}
                />
                <label
                  className="form-check-label small"
                  htmlFor="confirmCheck"
                >
                  ⚠️ By ticking this box, you confirm you've completed the job
                  correctly as instructed. Please check your submission before
                  submitting. Submitting "Done" without completing all work will
                  result in rejection and potential account suspension.
                </label>
              </div>

              <button
                className="btn fw-bold px-4 py-2"
                style={{ background: primary, color: "#fff" }}
                onClick={handleSubmitProof}
                disabled={
                  isSubmitting ||
                  (multiLink ? !linksReady : (needsShot && proofFiles.length === 0)) ||
                  !confirmChecked ||
                  (isAppDownload && (!accountName.trim() || !accountNumber.trim() || !amountDeposited.trim()))
                }
              >
                {isSubmitting
                  ? hasStarted && !isSpecialTask
                    ? "UPDATING..."
                    : "SUBMITTING..."
                  : hasStarted && !isSpecialTask
                    ? "UPDATE PROOF"
                    : hasStarted
                      ? "SUBMIT ANOTHER PROOF"
                      : "SUBMIT PROOF"}
              </button>
            </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
