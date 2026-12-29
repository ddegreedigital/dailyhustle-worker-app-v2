import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAppData } from "../../hooks/AppDataContext";
import { uploadFile } from "../../services/services";
import ScreeningGate from "../../components/Screening/ScreeningGate";
import safeHtml from "../../utils/safeHtml";
import WorkPlayer from "./WorkPlayer";
import BriefPage from "./BriefPage";
import UgcJob from "./UgcJob";
import api from "../../services/api";
import { reviewLabel } from "../../utils/reviewLabel";
import SpecialEntries from "../../components/SpecialEntries";
import useDraft from "../../hooks/useDraft";
import ResumePrompt, { SavedNote } from "../../components/ResumePrompt";
import { stripNumbering } from "../../utils/reviewNumbering";

export default function TaskDetails() {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { userData, showNotification } = useAppData();
  const [task, setTask] = useState<any>(null);
  const [proofFiles, setProofFiles] = useState<File[]>([]);
  const [linkFiles, setLinkFiles] = useState<Array<{ file: File; url: string } | undefined>>([]);
  const [proofValues, setProofValues] = useState<Record<string, any>>({});
  const [previewURLs, setPreviewURLs] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [taskProofId, setTaskProofId] = useState<any>(null);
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

  const isBank = task?.bank?.template === "bank_account";
  const isAppDownload =
    !isBank &&
    task?.category?.trim().toLowerCase() ===
      "bank account opening & app download (special)";
  const isSpecialTask = task?.category?.trim().toLowerCase().includes("special");
  const entriesMode = isSpecialTask && !isBank;
  const isPolitical = task?.category === "Political Campaign";
  const taskLinks: Array<{ url: string; label?: string }> =
    Array.isArray(task?.links) && task.links.length > 1 ? task.links : [];
  const multiLink = taskLinks.length > 1;
  const linksReady = !multiLink || taskLinks.every((_, i) => Boolean(linkFiles[i]));
  const pickLinkFile = (i: number, file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showNotification?.("Only image files are allowed", "error");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showNotification?.("That file is over the 5MB limit", "error");
      return;
    }
    setLinkFiles((prev) => {
      const next = [...prev];
      if (next[i]?.url) URL.revokeObjectURL(next[i]!.url);
      next[i] = { file, url: URL.createObjectURL(file) };
      return next;
    });
  };

  const startBusiness = async () => {
    setStartingBiz(true);
    try {
      const res = await api.post("/tasks/start", { task_id: task._id });
      const d = res.data?.data || {};
      if (d._id) setTaskProofId(d._id);
      if (d.business) setTask((t: any) => ({ ...t, business: d.business }));
      setHasStarted(true);
      showNotification?.(
        "Started. Use the recovery details shown below.",
        "success"
      );
    } catch (e: any) {
      showNotification?.(
        e?.response?.data?.message || "Couldn't start this task.",
        "error"
      );
    } finally {
      setStartingBiz(false);
    }
  };

  const gpsKeys = (task?.workflow?.proof || [])
    .filter((f: any) => f.type === "gps")
    .map((f: any) => f.key);
  const keptValues = Object.fromEntries(
    Object.entries(proofValues || {}).filter(([k]) => !gpsKeys.includes(k))
  );
  const proofDraft = useDraft({
    kind: "proof",
    key: String(taskId || ""),
    enabled: Boolean(taskId),
    data: { values: keptValues },
    apply: (d: any) => {
      if (d.values && typeof d.values === "object")
        setProofValues((v: any) => ({ ...d.values, ...v }));
    },
    isEmpty: !Object.values(keptValues).some((v: any) =>
      typeof v === "string"
        ? v.trim()
        : v && typeof v === "object"
          ? Object.keys(v).length
          : false
    ),
    title: task?.title || "Task proof",
    route: `/dashboard/tasks/${taskId}`,
  });

  const needsShot =
    !task?.workflow?.proof?.length ||
    task.workflow.proof.some((f: any) => f.type === "shot");
  const [locating, setLocating] = useState("");

  const checkLocation = (key: string) => {
    if (!navigator.geolocation) {
      showNotification?.(
        "This phone or browser can't share a location. Try another browser.",
        "error"
      );
      return;
    }
    setLocating(key);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocating("");
        setProofValues((v) => ({
          ...v,
          [key]: `${p.coords.latitude},${p.coords.longitude},${p.coords.accuracy},${Date.now()}`,
        }));
      },
      (err) => {
        setLocating("");
        showNotification?.(
          err.code === 1
            ? "Allow location for DailyHustle in your browser settings, then try again."
            : "Couldn't get your location. Turn on GPS or step outside and try again.",
          "error"
        );
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
    );
  };

  useEffect(() => {
    const fetchTask = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/tasks/${taskId}`);
        const taskData = res.data?.data || null;
        setTask(taskData);

        const userTask = userData?.tasks?.find(
          (t: any) => t.task?._id === taskId || t.task_id === taskId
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
            "https://dailyhustle-backend-v2-1.onrender.com/api/v1";
          const res = await fetch(
            `${baseURL}/tasks/${taskId}/closed-review-option`,
            {
              credentials: "include",
              headers: { "x-dh-app": "user" },
            }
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

    const invalid = selected.filter((f) => !f.type.startsWith("image/"));
    if (invalid.length) {
      showNotification?.("Only image files are allowed", "error");
      return;
    }
    const tooBig = selected.filter((f) => f.size > 5 * 1024 * 1024);
    if (tooBig.length) {
      showNotification?.(`${tooBig.length} file(s) exceed the 5MB limit`, "error");
      return;
    }

    setProofFiles((prev) => [...prev, ...selected]);
    setPreviewURLs((prev) => [
      ...prev,
      ...selected.map((f) => URL.createObjectURL(f)),
    ]);
    e.target.value = "";
  };

  const handleRemoveFile = (index: number) => {
    setProofFiles((prev) => prev.filter((_, i) => i !== index));
    setPreviewURLs((prev) => {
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
      let linkShots: string[] | null = null;
      if (multiLink) {
        const ups = await Promise.all(taskLinks.map((_, i) => uploadFile(linkFiles[i]!.file)));
        linkShots = ups.map((r) => r.data?.data?.[0]?.src as string);
        if (linkShots.some((x) => !x)) throw new Error("A screenshot didn't upload. Please try again.");
      }
      const uploadResults = multiLink ? [] : await Promise.all(proofFiles.map((f) => uploadFile(f)));
      const srcs =
        multiLink && linkShots
          ? [linkShots[0]]
          : uploadResults.map((r) => r.data?.data?.[0]?.src).filter(Boolean);
      if (!srcs.length && needsShot)
        throw new Error("Upload failed — no URLs returned");

      const baseURL =
        import.meta.env.VITE_API_BASE_URL ||
        "https://dailyhustle-backend-v2-1.onrender.com/api/v1";

      const wfFields = (task.workflow?.proof || []).filter(
        (f: any) => f.type !== "shot"
      );
      const shotField = (task.workflow?.proof || []).find(
        (f: any) => f.type === "shot"
      );
      let src: any = srcs.length > 1 ? srcs : srcs[0];
      if (wfFields.length) {
        const missing = wfFields.filter(
          (f: any) => f.required && !String(proofValues[f.key] ?? "").trim()
        );
        if (missing.length)
          throw new Error(
            "Please add: " + missing.map((f: any) => f.label).join(", ")
          );
        src = {
          ...(shotField ? { [shotField.key]: srcs.join(" ") } : {}),
          ...Object.fromEntries(
            wfFields.map((f: any) => [
              f.key,
              f.type === "check"
                ? proofValues[f.key]
                  ? "yes"
                  : ""
                : String(proofValues[f.key] ?? "").trim(),
            ])
          ),
        };
      }
      const payload: Record<string, unknown> = { task_id: task._id, src, ...(linkShots && { link_proofs: linkShots }) };
      if (isSpecialTask) {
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
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (response.ok) {
        await proofDraft.clear();
        if (isBank) {
          showNotification?.(
            "Entry sent. It's paid once the bank confirms the account. You can add your next customer now.",
            "success"
          );
          setProofValues({});
          setProofFiles([]);
          if (fileInputRef.current) fileInputRef.current.value = "";
          await proofDraft.clear();
          return;
        }
        const message = result?.message || "Proof submitted successfully!";
        showNotification?.(message, "success");
        await proofDraft.clear();
        navigate("/dashboard/tasks");
      } else {
        throw new Error(result?.message || "Submission failed");
      }
    } catch (err: any) {
      showNotification?.(err.message || "Submission failed", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="dh-card dh-empty">
        <div
          className="spinner-border"
          style={{ color: "var(--act)" }}
          role="status"
        >
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    );
  }

  if (!task) {
    return (
      <div className="dh-card dh-empty">
        <p style={{ margin: "0 0 12px" }}>Task not found.</p>
        <button
          type="button"
          className="dh-btn s"
          onClick={() => navigate("/dashboard/tasks")}
        >
          ← Back to tasks
        </button>
      </div>
    );
  }

  const rewardAmt = Number(task.reward?.amount_per_worker || 0);

  // UGC Creation: creators apply, are hired and deliver step by step.
  if (task?.ugc?.template === "ugc") {
    return (
      <div>
        <div className="ph">
          <div>
            <button
              type="button"
              className="dh-btn s"
              onClick={() => navigate("/dashboard/tasks")}
              style={{ marginBottom: 8 }}
            >
              ← Tasks
            </button>
            <h1>{task.title}</h1>
            <p>UGC job · {task.sub_category}</p>
          </div>
          <div className="bd" style={{ fontSize: 18, padding: "6px 14px" }}>
            ₦{rewardAmt.toLocaleString()}
          </div>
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
      <div>
        <div className="ph">
          <div>
            <button
              type="button"
              className="dh-btn s"
              onClick={() => navigate("/dashboard/tasks")}
              style={{ marginBottom: 8 }}
            >
              ← Tasks
            </button>
            <h1>{task.title}</h1>
            <p>Creative brief · {task.sub_category}</p>
          </div>
          <div className="bd" style={{ fontSize: 18, padding: "6px 14px" }}>
            ₦{rewardAmt.toLocaleString()}
          </div>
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
      <div>
        <div className="ph">
          <div>
            <button
              type="button"
              className="dh-btn s"
              onClick={() => navigate("/dashboard/tasks")}
              style={{ marginBottom: 8 }}
            >
              ← Tasks
            </button>
            <h1>{task.title}</h1>
            <p>AI data work · per accepted answer</p>
          </div>
          <div className="bd" style={{ fontSize: 18, padding: "6px 14px" }}>
            ₦{rewardAmt.toLocaleString()}
          </div>
        </div>
        {task.description && (
          <div className="dh-card" style={{ marginBottom: 14 }}>
            <div
              className="dh-sm"
              dangerouslySetInnerHTML={{ __html: safeHtml(task.description) }}
            />
          </div>
        )}
        <ScreeningGate taskId={taskId}>
          <WorkPlayer task={task} notify={showNotification} />
        </ScreeningGate>
      </div>
    );
  }

  const slotsMax = task.slots?.max ?? 0;
  const slotsUsed = task.slots?.used ?? 0;
  const slotsLeft = Math.max(0, slotsMax - slotsUsed);

  return (
    <div>
      {/* Exact prototype WV.task() .ph header */}
      <div className="ph">
        <div>
          <button
            type="button"
            className="dh-btn s"
            onClick={() => navigate("/dashboard/tasks")}
            style={{ marginBottom: 8 }}
          >
            ← Tasks
          </button>
          <h1>{task.title}</h1>
          <p>
            {[task.category, task.sub_category, reviewLabel(task)]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div style={{ textAlign: "end" }}>
          <div className="bd" style={{ fontSize: 20, padding: "6px 14px" }}>
            ₦{rewardAmt.toLocaleString()}
          </div>
          <div style={{ fontSize: 12.5, color: "#ffe3e0", marginTop: 4 }}>
            {isBank ? "up to, per customer" : "you earn"}
          </div>
        </div>
      </div>

      {/* Exact prototype 2-column task grid */}
      <div className="dh-grid g2" style={{ alignItems: "start" }}>
        {/* Left column: Stats, details, employer, instructions, description */}
        <div style={{ display: "grid", gap: 14 }}>
          <div className="dh-card">
            <div className="stat3" style={{ marginBottom: 12 }}>
              <div>
                <small>Workers needed</small>
                <b>{slotsMax}</b>
              </div>
              <div>
                <small>Slots left</small>
                <b>{slotsLeft}</b>
              </div>
              <div>
                <small>Job ID</small>
                <b>{task._id?.slice(-6) || "N/A"}</b>
              </div>
            </div>

            <dl className="dl">
              <dt>Category</dt>
              <dd>{task.category || "—"}</dd>
              {reviewLabel(task) && (
                <>
                  <dt>Review type</dt>
                  <dd>{reviewLabel(task)}</dd>
                </>
              )}
              <dt>Approval</dt>
              <dd>{task.approval?.mode || "Self"}</dd>
              <dt>Duration</dt>
              <dd>{task.min_duration ?? "N/A"}</dd>
            </dl>

            {task.employer && (
              <div
                className="note"
                style={{
                  marginTop: 12,
                  marginBottom: 0,
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 10,
                  alignItems: "center",
                }}
                aria-label="About this employer"
              >
                <strong>About this employer</strong>
                {task.employer.new_employer ? (
                  <span className="bd">New employer</span>
                ) : null}
                {task.employer.stars !== null && (
                  <span>
                    <i className="bi bi-star-fill text-warning me-1" aria-hidden="true" />
                    {task.employer.stars} from {task.employer.ratings} workers
                  </span>
                )}
                {task.employer.approval_rate !== null && (
                  <span>Approves {task.employer.approval_rate}% of work</span>
                )}
                {task.employer.avg_review_hours !== null && (
                  <span>
                    Reviews in about{" "}
                    {task.employer.avg_review_hours < 1
                      ? "under an hour"
                      : `${Math.round(task.employer.avg_review_hours)} h`}
                  </span>
                )}
                <span className="dh-sm dh-mute">
                  Work not reviewed in time is paid automatically.
                </span>
              </div>
            )}

            {task.schedule && (task.schedule.ends_at || task.schedule.daily_cap) && (
              <p className="dh-sm dh-mute" style={{ margin: "10px 0 0" }}>
                {task.schedule.ends_at
                  ? `Ends ${new Date(task.schedule.ends_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}. `
                  : ""}
                {task.schedule.daily_cap
                  ? `Up to ${task.schedule.daily_cap} workers a day.`
                  : ""}
              </p>
            )}
          </div>

          {task.description && (
            <div className="dh-card">
              <h2>Description</h2>
              <div
                dangerouslySetInnerHTML={{ __html: safeHtml(task.description) }}
              />
            </div>
          )}

          <div className="dh-card">
            <h2>Instructions</h2>
            <div className="note warn" style={{ marginBottom: 0 }}>
              <div
                dangerouslySetInnerHTML={{
                  __html: safeHtml(
                    task.instructions || "No instructions provided"
                  ),
                }}
              />
            </div>

            {task.review_type?.toUpperCase() === "CLOSED" && reviewText && (
              <div
                style={{
                  marginTop: 12,
                  padding: 12,
                  borderRadius: 10,
                  border: "1px solid var(--line)",
                  background: "var(--surf2)",
                }}
              >
                <div style={{ fontWeight: 700, color: "var(--redink)", marginBottom: 4 }}>
                  Review Text
                </div>
                <div className="dh-sm dh-mute" style={{ marginBottom: 8 }}>
                  Paste the text as it is on the job site.
                </div>
                <div className="dh-row" style={{ flexWrap: "nowrap" }}>
                  <input
                    type="text"
                    className="dh-inp"
                    value={reviewText}
                    readOnly
                  />
                  <button
                    type="button"
                    className="dh-btn p s"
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
          </div>

          {isBank &&
            (() => {
              const b = task.bank;
              const ng = (n: any) =>
                `₦${Number(n || 0).toLocaleString("en-NG")}`;
              const steps =
                b.milestones && b.milestones.length
                  ? b.milestones
                  : [
                      {
                        key: "opened_funded",
                        rule: "opened_funded",
                        label: "Account opened and funded",
                        amount: task.reward?.amount_per_worker,
                      },
                    ];
              const earn = steps
                .filter((m: any) => Number(m.amount) > 0)
                .map((m: any) =>
                  m.rule === "opened"
                    ? `${ng(m.amount)} for each account opened`
                    : m.rule === "opened_funded"
                      ? `${ng(m.amount)} for each account opened and funded${b.min_deposit ? ` with at least ${ng(b.min_deposit)}` : ""}`
                      : m.rule === "funded_later"
                        ? `${ng(m.amount)} when an account opened in an earlier month is funded${b.min_deposit ? ` with at least ${ng(b.min_deposit)}` : ""}`
                        : `${ng(m.amount)} extra for: ${m.label}`
                );
              const funded = steps.some(
                (m: any) =>
                  m.rule === "opened_funded" || m.rule === "funded_later"
              );
              const when =
                b.schedule === "monthly"
                  ? `Earnings are worked out monthly and paid in the first week of the following month, once ${b.bank_name}'s report confirms them.`
                  : `You're paid when ${b.bank_name} confirms the account, usually within ${b.payout_days || 7} days.`;
              const shareText = `Open your ${b.bank_name} account online in a few minutes: ${b.link}${b.referral_code ? `\nUse referral code ${b.referral_code} when you sign up.` : ""}${funded && b.min_deposit ? `\nAdd at least ${ng(b.min_deposit)} to activate it. It stays your money.` : ""}`;
              const copy = async (t: string, what: string) => {
                try {
                  await navigator.clipboard.writeText(t);
                  showNotification?.(`${what} copied.`, "success");
                } catch {
                  showNotification?.(
                    `Couldn't copy. Select the ${what.toLowerCase()} and copy it.`,
                    "error"
                  );
                }
              };
              return (
                <div className="dh-card accent" aria-label="How this task works">
                  <h2>Share with your customers</h2>
                  <div className="dh-row" style={{ marginBottom: 10 }}>
                    {b.referral_code ? (
                      <>
                        <span className="dh-sm">Referral code</span>
                        <code
                          className="dh-sm"
                          style={{
                            padding: "3px 8px",
                            borderRadius: 6,
                            border: "1px solid var(--line)",
                            background: "var(--surf2)",
                          }}
                        >
                          {b.referral_code}
                        </code>
                        <button
                          type="button"
                          className="dh-btn s"
                          onClick={() => copy(b.referral_code, "Referral code")}
                        >
                          Copy code
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="dh-btn s"
                        onClick={() => copy(b.link, "Link")}
                      >
                        Copy link
                      </button>
                    )}
                    <button
                      type="button"
                      className="dh-btn s"
                      onClick={() => copy(shareText, "Message")}
                    >
                      Copy message
                    </button>
                    <a
                      className="dh-btn ok s"
                      href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <i className="bi bi-whatsapp" aria-hidden="true" />
                      Share on WhatsApp
                    </a>
                  </div>
                  {earn.length > 0 && (
                    <div className="dh-sm" style={{ marginBottom: 8 }}>
                      <b>You earn, per customer:</b>
                      <ul className="mb-0 ps-3">
                        {earn.map((e: string) => (
                          <li key={e}>{e}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <ul className="dh-sm mb-0 ps-3">
                    <li>
                      Each customer opens the account{" "}
                      <b>themselves, on their own phone</b>. Never type their
                      BVN, NIN, PIN or codes, and never take the selfie for them.
                    </li>
                    <li>
                      Send <b>one entry per customer</b>. The same account is
                      accepted once.
                    </li>
                    <li>{when}</li>
                    {b.note ? <li>{b.note}</li> : null}
                  </ul>
                </div>
              );
            })()}
        </div>

        {/* Right column: Action / Proof submission card */}
        <div className="dh-card">
          <h2>Submit your proof</h2>
          <p className="dh-sm dh-mute" style={{ marginTop: 0 }}>
            {needsShot
              ? "Send the proof this job asks for: the screenshots and details below."
              : "Answer below and send. No screenshot is needed."}
          </p>

          {(!hasStarted || isSpecialTask) && (
            <div style={{ marginBottom: 14 }}>
              <ScreeningGate taskId={taskId}>
                <button
                  type="button"
                  className="dh-btn p"
                  onClick={handleStartJob}
                >
                  Start job
                </button>
              </ScreeningGate>
              {isSpecialTask && hasStarted && (
                <p className="dh-sm dh-mute" style={{ margin: "6px 0 0" }}>
                  This is a special task — you can submit it again to earn more.
                </p>
              )}
            </div>
          )}

          {entriesMode ? (
            <SpecialEntries task={task} notify={showNotification} />
          ) : (
            <div>
              <ResumePrompt draft={proofDraft} what="proof" />
              <SavedNote draft={proofDraft} />
              <div className="note warn">
                Incomplete submission = no payment. Read the steps carefully and
                send proof only after you&apos;ve finished.
              </div>

              {task?.business?.template === "business" && (
                <div className="note" role="note">
                  <div className="fw-bold mb-1">
                    <i className="bi bi-briefcase me-1" aria-hidden="true" />
                    {task.business.provider} account for{" "}
                    {task.business.business_name}
                  </div>
                  <div>
                    The account belongs to the business, for its own use (
                    {task.business.purpose === "Other"
                      ? task.business.purpose_note
                      : String(task.business.purpose || "").toLowerCase()}
                    ). Name it <b>{task.business.display_name}</b>, and start
                    the address with <b>{task.business.name_pattern}</b>.
                  </div>
                  {task.business.recovery_hidden ? (
                    <div className="mt-2">
                      <div className="mb-2">
                        Press Start to hold your place and see the business&apos;s
                        recovery email and phone. You&apos;ll need them while you
                        set up the account.
                      </div>
                      <button
                        type="button"
                        className="dh-btn p s"
                        disabled={startingBiz}
                        onClick={startBusiness}
                      >
                        {startingBiz
                          ? "Starting…"
                          : "Start and show the recovery details"}
                      </button>
                    </div>
                  ) : (
                    <div
                      className="mt-2 p-2 rounded-3"
                      style={{ background: "var(--surf)", border: "1px solid var(--line)" }}
                    >
                      <div>
                        Recovery email: <b>{task.business.recovery_email}</b>
                      </div>
                      <div>
                        Recovery phone: <b>{task.business.recovery_phone}</b>
                      </div>
                      {task.business.profile && task.business.logo_url && (
                        <div>
                          Logo:{" "}
                          <a
                            href={task.business.logo_url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            open the logo
                          </a>
                        </div>
                      )}
                      {task.business.profile && task.business.signature && (
                        <div className="mt-1">
                          Signature:
                          <pre
                            className="mb-0 small"
                            style={{ whiteSpace: "pre-wrap", font: "inherit" }}
                          >
                            {task.business.signature}
                          </pre>
                        </div>
                      )}
                    </div>
                  )}
                  <div className="mt-2">
                    <b>Never send the password</b>, here or anywhere. Remove
                    any phone or email of your own from the account, then sign
                    out on every device. The business takes the account over
                    with its recovery details, and you&apos;re paid when they
                    approve.
                  </div>
                </div>
              )}

              {isPolitical && task?.political && (
                <div className="note warn" role="note">
                  <b>Political job</b> for the {task.political.election?.name}{" "}
                  election. Every post must show:{" "}
                  <b>{task.political.sponsor}</b>. Closes{" "}
                  {new Date(task.political.cutoff_at).toLocaleString("en-GB", {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                  , 24 hours before polling day.
                  {task.political.areas?.length > 0 && (
                    <>
                      {" "}
                      Do it inside:{" "}
                      {task.political.areas.map((a: any) => a.name).join(", ")}.
                    </>
                  )}
                  <div className="mt-1">
                    Never accept money for your vote or voter card, never share
                    your PVC, and do nothing at a polling unit. Nobody else sees
                    that you took part.
                  </div>
                </div>
              )}

              {task?.fmcg?.template === "fmcg" && (
                <div className="note" role="note">
                  <b>{task.fmcg.type}</b> for {task.fmcg.brand}:{" "}
                  {(task.fmcg.products || []).join(", ")}.
                  {(task.workflow?.proof || []).some(
                    (f: any) => f.type === "gps"
                  ) && (
                    <>
                      {" "}
                      At the shop, press “Check my location” just before you
                      send
                      {task.fmcg.areas?.length ? (
                        <>
                          , inside{" "}
                          {task.fmcg.areas.map((a: any) => a.name).join(", ")}
                        </>
                      ) : null}
                      . The employer sees the shop&apos;s area, not your exact
                      position.
                    </>
                  )}
                  <div className="mt-1">
                    Ask before taking photos, follow the shop&apos;s rules, and
                    keep customers and staff out of your photos.
                    {task.workflow?.repeat === "multi"
                      ? " You can do this at more than one shop."
                      : ""}
                  </div>
                </div>
              )}

              {(task?.workflow?.proof || [])
                .filter((f: any) => f.type !== "shot")
                .map((f: any) => (
                  <div className="dh-field" key={f.key}>
                    {f.type === "gps" ? (
                      <div>
                        <label>{f.label}</label>
                        <button
                          type="button"
                          className="dh-btn s"
                          onClick={() => checkLocation(f.key)}
                          disabled={locating === f.key}
                        >
                          <i className="bi bi-geo-alt" aria-hidden="true" />
                          {locating === f.key
                            ? "Checking…"
                            : proofValues[f.key]
                              ? "Check my location again"
                              : "Check my location"}
                        </button>
                        {proofValues[f.key] && (
                          <div
                            className="dh-sm"
                            style={{ color: "var(--ok)", marginTop: 4 }}
                            role="status"
                          >
                            Location captured (about{" "}
                            {Math.round(
                              Number(String(proofValues[f.key]).split(",")[2])
                            )}{" "}
                            m accurate). Send within 15 minutes.
                          </div>
                        )}
                        <div className="dh-sm dh-mute">
                          Only the area and distance are shown to the employer.
                          Your exact location is deleted 30 days after review.
                        </div>
                      </div>
                    ) : f.type === "choice" ? (
                      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                        <legend className="dh-sm" style={{ fontWeight: 700, marginBottom: 6 }}>
                          {f.label}
                        </legend>
                        {(f.options || []).map((o: string, i: number) => (
                          <div className="form-check" key={o}>
                            <input
                              id={`pf-${f.key}-${i}`}
                              type="radio"
                              name={`pf-${f.key}`}
                              className="form-check-input"
                              checked={proofValues[f.key] === o}
                              onChange={() =>
                                setProofValues({ ...proofValues, [f.key]: o })
                              }
                            />
                            <label
                              className="form-check-label"
                              htmlFor={`pf-${f.key}-${i}`}
                            >
                              {o}
                            </label>
                          </div>
                        ))}
                      </fieldset>
                    ) : f.type === "check" ? (
                      <div className="form-check">
                        <input
                          id={`pf-${f.key}`}
                          type="checkbox"
                          className="form-check-input"
                          checked={!!proofValues[f.key]}
                          onChange={(e) =>
                            setProofValues({
                              ...proofValues,
                              [f.key]: e.target.checked,
                            })
                          }
                        />
                        <label
                          className="form-check-label"
                          htmlFor={`pf-${f.key}`}
                        >
                          {f.label}
                          {f.required ? "" : " (optional)"}
                        </label>
                      </div>
                    ) : (
                      <>
                        <label htmlFor={`pf-${f.key}`}>
                          {f.label}
                          {f.required ? "" : " (optional)"}
                        </label>
                        {isBank && f.key === "account_last4" ? (
                          <>
                            <input
                              id={`pf-${f.key}`}
                              className="dh-inp"
                              inputMode="numeric"
                              pattern="[0-9]{4}"
                              autoComplete="off"
                              placeholder="e.g. 4821"
                              aria-describedby={`pf-${f.key}-hint`}
                              value={proofValues[f.key] || ""}
                              onChange={(e) =>
                                setProofValues({
                                  ...proofValues,
                                  [f.key]: e.target.value
                                    .replace(/\D/g, "")
                                    .slice(-4),
                                })
                              }
                            />
                            <div
                              id={`pf-${f.key}-hint`}
                              className="dh-sm dh-mute"
                            >
                              Only the last 4 digits are kept, even if you paste
                              the full number.
                            </div>
                          </>
                        ) : isBank && f.key === "customer_name" ? (
                          <input
                            id={`pf-${f.key}`}
                            className="dh-inp"
                            autoComplete="off"
                            placeholder="First and last name, as on the account"
                            value={proofValues[f.key] || ""}
                            onChange={(e) =>
                              setProofValues({
                                ...proofValues,
                                [f.key]: e.target.value,
                              })
                            }
                          />
                        ) : f.type === "text" ? (
                          <textarea
                            id={`pf-${f.key}`}
                            className="dh-inp"
                            rows={3}
                            value={proofValues[f.key] || ""}
                            onChange={(e) =>
                              setProofValues({
                                ...proofValues,
                                [f.key]: e.target.value,
                              })
                            }
                          />
                        ) : (
                          <input
                            id={`pf-${f.key}`}
                            className="dh-inp"
                            inputMode={
                              f.type === "phone"
                                ? "tel"
                                : f.type === "email"
                                  ? "email"
                                  : "text"
                            }
                            value={proofValues[f.key] || ""}
                            onChange={(e) =>
                              setProofValues({
                                ...proofValues,
                                [f.key]: e.target.value,
                              })
                            }
                            placeholder={
                              f.type === "handle"
                                ? "@yourusername"
                                : f.type === "link"
                                  ? "https://"
                                  : ""
                            }
                          />
                        )}
                      </>
                    )}
                  </div>
                ))}

              {needsShot && (
                <div className="dh-field">
                  <label>Upload Screenshots</label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="dh-inp"
                    accept="image/*"
                    multiple
                    onChange={handleFileChange}
                  />
                  {previewURLs.length > 0 && (
                    <div className="dh-row" style={{ marginTop: 10 }}>
                      {previewURLs.map((url, i) => (
                        <div
                          key={i}
                          style={{ position: "relative", display: "inline-block" }}
                        >
                          <img
                            src={url}
                            alt={`Preview ${i + 1}`}
                            style={{
                              width: 96,
                              height: 96,
                              objectFit: "cover",
                              borderRadius: 10,
                              border: "2px solid var(--act)",
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveFile(i)}
                            style={{
                              position: "absolute",
                              top: -6,
                              right: -6,
                              width: 22,
                              height: 22,
                              borderRadius: "50%",
                              background: "var(--act)",
                              color: "#fff",
                              border: "none",
                              fontSize: 12,
                              cursor: "pointer",
                              display: "grid",
                              placeItems: "center",
                            }}
                            title="Remove"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {proofFiles.length > 0 && (
                    <span className="dh-sm dh-mute">
                      {proofFiles.length} image{proofFiles.length > 1 ? "s" : ""}{" "}
                      selected
                    </span>
                  )}
                </div>
              )}

              {isAppDownload && (
                <div className="note ok">
                  <h3 style={{ margin: "0 0 8px", color: "var(--ok)" }}>
                    <i className="bi bi-phone-fill me-2" aria-hidden="true" />
                    App Download Details
                  </h3>
                  <p className="dh-sm dh-mute" style={{ marginBottom: 10 }}>
                    Provide the bank account details linked to the app you
                    downloaded.
                  </p>
                  <div className="dh-field">
                    <label>Account Name *</label>
                    <input
                      type="text"
                      className="dh-inp"
                      placeholder="e.g. John Doe"
                      value={accountName}
                      onChange={(e) => setAccountName(e.target.value)}
                    />
                  </div>
                  <div className="dh-field">
                    <label>Account Number *</label>
                    <input
                      type="text"
                      className="dh-inp"
                      placeholder="e.g. 0123456789"
                      value={accountNumber}
                      maxLength={20}
                      onChange={(e) =>
                        setAccountNumber(e.target.value.replace(/\D/g, ""))
                      }
                    />
                  </div>
                  <div className="dh-field">
                    <label>Amount Deposited *</label>
                    <input
                      type="text"
                      className="dh-inp"
                      placeholder="e.g. 5000"
                      value={amountDeposited}
                      onChange={(e) =>
                        setAmountDeposited(e.target.value.replace(/\D/g, ""))
                      }
                    />
                  </div>
                  <div className="dh-sm">
                    <b>Bank Code:</b> 044 (Access Bank)
                  </div>
                </div>
              )}

              {isBank ? (
                <div className="dh-sm dh-mute" style={{ marginBottom: 12 }}>
                  <p>
                    Send one entry for each customer, right after they open and
                    fund their account. Entries are paid when{" "}
                    {task.bank.bank_name}&apos;s report confirms the account
                    {task.bank.referral_code
                      ? ` under code ${task.bank.referral_code}`
                      : ""}
                    {task.bank.schedule === "monthly"
                      ? ", in the first week of the following month"
                      : `, usually within ${task.bank.payout_days || 7} days`}
                    .
                  </p>
                </div>
              ) : (
                <div className="dh-sm dh-mute" style={{ marginBottom: 12 }}>
                  <p style={{ marginBottom: 6 }}>
                    The reviewer has {task?.approval?.num_days || 3} days to
                    approve or reject your submission; otherwise it is approved
                    automatically. For urgent help, email{" "}
                    <strong>info@dailyhustle.com</strong> and include the job ID.
                  </p>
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
                <label className="form-check-label dh-sm" htmlFor="confirmCheck">
                  By ticking this box, you confirm you&apos;ve completed the job
                  correctly as instructed. Submitting &ldquo;Done&rdquo; without
                  completing all work will result in rejection.
                </label>
              </div>

              <button
                type="button"
                className="dh-btn p"
                style={{ width: "100%" }}
                onClick={handleSubmitProof}
                disabled={
                  isSubmitting ||
                  (multiLink ? !linksReady : (needsShot && proofFiles.length === 0)) ||
                  !confirmChecked ||
                  (isAppDownload &&
                    (!accountName.trim() ||
                      !accountNumber.trim() ||
                      !amountDeposited.trim()))
                }
              >
                {isSubmitting
                  ? hasStarted && !isSpecialTask
                    ? "Updating..."
                    : "Submitting..."
                  : hasStarted && !isSpecialTask
                    ? "Update proof"
                    : hasStarted
                      ? "Submit another proof"
                      : "Submit proof"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
