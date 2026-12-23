import React, { useState, useEffect, useRef } from "react";
import { Modal, Button, Form, Spinner } from "react-bootstrap";
import { useTheme } from "../../hooks/useThemeContext";
import { useAppData } from "../../hooks/AppDataContext";
import { uploadFile } from "../../services/services";
import logo from "../../../public/assets/logo.png";
import safeHtml from "../../utils/safeHtml";
import { reviewLabel } from "../../utils/reviewLabel";
import { stripNumbering } from "../../utils/reviewNumbering";

export default function ModalTask({ task, show, onClose, isAvailableTask = false }) {
  const { theme } = useTheme();
  const {
    userData,
    showNotification,
    submitTaskProof,
    onApplyFunc,
    setUserData,
  } = useAppData();

  const isDark = theme === "dark";
  const bg = isDark ? "#1c1c1e" : "#fff";
  const text = isDark ? "#f8f9fa" : "#212529";
  const primary = "var(--dh-red)";
  const placeholderImage = logo;
  const [localProofRecord, setLocalProofRecord] = useState(null);
  const [showAttachmentPopup, setShowAttachmentPopup] = useState(false);

  const proofRecord =
    localProofRecord ||
    task.proofData ||
    userData?.tasks?.find((t) => (t.task?._id || t.task_id) === task._id) ||
    null;

  const userStatus = String(
    proofRecord?.approval_status ||
    proofRecord?.status ||
    proofRecord?.submission_progress ||
    ""
  ).toLowerCase();

  const isPending = userStatus === "pending";
  const isApproved = userStatus === "approved";
  const isBlacklisted = userStatus === "blacklisted";
  const hasStarted = !!proofRecord;

  const [showProofForm, setShowProofForm] = useState(false);
  const [proofFile, setProofFile] = useState(null);
  const [previewURL, setPreviewURL] = useState(null);
  const [isStarting, setIsStarting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [taskStarted, setTaskStarted] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!show) {
      setProofFile(null);
      setPreviewURL(null);
      setError("");
      setShowProofForm(false);
      setLocalProofRecord(null);
      setIsStarting(false);
      setIsSubmitting(false);
      setTaskStarted(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (isAvailableTask) {
      setShowProofForm(false);
      setTaskStarted(false);
    } else if (proofRecord) {
      setPreviewURL(proofRecord.src || null);
      setProofFile(null);
      setShowProofForm(!(isPending || isApproved || isBlacklisted));
    }
  }, [show, proofRecord, isPending, isApproved, isBlacklisted, isAvailableTask]);

  useEffect(() => {
    if (proofFile) {
      const url = URL.createObjectURL(proofFile);
      setPreviewURL(url);
      return () => URL.revokeObjectURL(url);
    }
  }, [proofFile]);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) {
      setProofFile(null);
      setPreviewURL(proofRecord?.src || null);
      return;
    }
    if (!file.type.startsWith("image/")) {
      setError("Only image files allowed.");
      setProofFile(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Image must be under 5MB.");
      setProofFile(null);
      return;
    }
    setError("");
    setProofFile(file);
  };

  const handleCopy = () => {
    if (typeof task.review_text === "string") {
      navigator.clipboard.writeText(task.review_text);
      showNotification?.("Review text copied!", "success");
    }
  };

  const handleStartTask = async () => {
    if (isStarting) return;
    setIsStarting(true);
    setError("");
    try {
      const proofData = await onApplyFunc(task);
      if (!proofData?._id) throw new Error("Invalid proof response");

      setLocalProofRecord(proofData);
      showNotification?.(`Started: "${task.title}"`, "success");
      
      // Set taskStarted after a brief delay to ensure state update
      setTimeout(() => {
        setTaskStarted(true);
      }, 50);
    } catch (err) {
      const msg =
        err?.response?.data?.message || err.message || "Failed to start task";
      setError(msg);
      showNotification?.(msg, "error");
    } finally {
      setIsStarting(false);
    }
  };

  const handleSubmitProof = async (e) => {
    e.preventDefault();
    if (!proofFile && !previewURL) {
      setError("Image proof required");
      return;
    }
    if (!localProofRecord?._id) {
      setError("System error. Please refresh.");
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      let src = previewURL;
      if (proofFile) {
        const res = await uploadFile(proofFile);
        if (!res.data?.data?.[0]?.src) throw new Error("Upload failed");
        src = res.data.data[0].src;
      }

      await submitTaskProof(localProofRecord._id, { src });

      setProofFile(null);
      setShowProofForm(false);
      showNotification?.("Proof submitted successfully!", "success");
      onClose?.();
    } catch (err) {
      const msg =
        err.code === "ECONNABORTED"
          ? "Request timed out."
          : err.response?.data?.message || err.message || "Submission failed";
      setError(msg);
      showNotification?.("Failed: " + msg, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      show={show}
      onHide={showProofForm ? undefined : onClose}
      centered
      backdrop={showProofForm ? "static" : true}
      keyboard={!showProofForm}
    >
      {/* HEADER */}
      <div
        className="py-3 px-4 d-flex justify-content-between align-items-center"
        style={{ backgroundColor: primary, color: "#fff" }}
      >
        <h5 className="fw-bold m-0">{task.title}</h5>
        <button
          className="btn-close btn-close-white"
          onClick={onClose}
        />
      </div>
      {/* BODY */}
      <div className="p-4" style={{ backgroundColor: bg, color: text }}>
        {/* Attachment Top */}
        {task.attachment && (
          <div className="mb-3 text-center">
            <img
              src={task.attachment || placeholderImage}
              alt="Attachment"
              className="img-fluid rounded shadow-sm"
              style={{
                maxHeight: 70,
                maxWidth: "120px",
                objectFit: "cover",
                border: "1px solid #e8e8e8",
                cursor: "pointer",
                background: "#fff",
                transition: "box-shadow 0.2s",
              }}
              onClick={() => setShowAttachmentPopup(true)}
            />
          </div>
        )}
        {/* Popup for enlarged image */}
        <Modal
          show={showAttachmentPopup}
          onHide={() => setShowAttachmentPopup(false)}
          centered
        >
          <div
            className="text-center bg-white p-2"
            style={{ position: "relative" }}
          >
            <Button
              variant="secondary"
              size="sm"
              style={{
                position: "absolute",
                top: 10,
                right: 16,
                zIndex: 99,
                fontSize: 18,
                borderRadius: "32px",
                padding: "2px 12px",
                background: "#5f6670",
                border: "none",
              }}
              onClick={() => setShowAttachmentPopup(false)}
            >
              ✖
            </Button>
            <img
              src={task.attachment}
              alt="Attachment Preview"
              style={{
                maxWidth: "96vw",
                maxHeight: "74vh",
                borderRadius: 8,
                boxShadow: "0 0 14px rgba(0,0,0,0.12)",
              }}
            />
          </div>
        </Modal>
        {/* Standard Task Info */}
        <div className="mb-2 fw-bold fs-6">{task.category}</div>
        {task.sub_category && (
          <div className="mb-2 text-muted small">{task.sub_category}</div>
        )}
        {/* Description (HTML) */}
        <div className="mb-2">
          <b>Description:</b>
          <div
            dangerouslySetInnerHTML={{ __html: safeHtml(task.description || 'No description provided') }}
            style={{
              fontSize: "1rem",
              marginTop: 3,
              padding: "0.3em 0",
              background: isDark ? "#222226" : "#f5f5f7",
              borderRadius: "6px",
            }}
          />
        </div>
        {/* Instructions (HTML) */}
        <div className="mb-2">
          <b>Instructions:</b>
          <div
            dangerouslySetInnerHTML={{ __html: safeHtml(task.instructions || 'No instructions provided') }}
            style={{
              fontSize: "1rem",
              marginTop: 3,
              padding: "0.3em 0",
              background: isDark ? "#222226" : "#f7faff",
              borderRadius: "6px",
            }}
          />
        </div>
        <div className="mb-2">
          <span>
            <b>Reward:</b> {task.reward?.currency}{" "}
            {(
              task.reward?.amount_per_worker ??
              task.reward?.amount ??
              0
            ).toLocaleString()}
          </span>
          <span className="ms-3">
            <b>Slots:</b> {task.slots?.used ?? 0}/{task.slots?.max ?? 0}
          </span>
        </div>
        <div className="mb-2">
          <span>
            <b>Review Type:</b> {reviewLabel(task) || 'N/A'}
          </span>
          <span className="ms-3">
            <b>Approval:</b> {task.approval?.mode || 'Self'}
          </span>
        </div>
        {/* Closed-review block with safe string check */}
        {String(task.review_type).toUpperCase() === "CLOSED" &&
          (task.review_text?.trim() || proofRecord?.closed_review_option?.trim()) && (
            <div
              className="p-3 mb-3 rounded"
              style={{
                background: isDark ? "#2a2a2d" : "#f8f9fa",
                border: "1px solid #ddd",
              }}
            >
              <h6 className="fw-bold mb-2" style={{ color: primary }}>
                Copy Review Text Below
              </h6>
              <textarea
                className="form-control mb-2"
                readOnly
                rows={3}
                value={stripNumbering(proofRecord?.closed_review_option || task.review_text || '')}
                style={{ backgroundColor: bg, color: text }}
              />
              <Button
                className="rounded-pill text-white fw-semibold"
                style={{ backgroundColor: primary, border: "none" }}
                onClick={() => {
                  const textToCopy = stripNumbering(proofRecord?.closed_review_option || task.review_text);
                  if (textToCopy?.trim()) {
                    navigator.clipboard.writeText(textToCopy);
                    showNotification?.("Review text copied!", "success");
                  }
                }}
              >
                Copy Review Text
              </Button>
            </div>
          )}
        {/* Error */}
        {error && <div className="alert alert-light small py-2">{error}</div>}
        
        {/* AVAILABLE TASK FLOW */}
        {isAvailableTask && (
          <div>
            {!taskStarted ? (
              /* Show Start Task Button */
              <div className="d-flex justify-content-center">
                <Button
                  size="sm"
                  className="rounded-pill px-4"
                  style={{ backgroundColor: primary, border: "none" }}
                  onClick={handleStartTask}
                  disabled={isStarting}
                >
                  {isStarting ? (
                    <>
                      <Spinner size="sm" /> Starting...
                    </>
                  ) : (
                    "Start Task"
                  )}
                </Button>
              </div>
            ) : (
              /* Show Go to Site + Proof Form after starting */
              <div>
                {task.task_site && (
                  <div className="d-flex justify-content-center mb-3">
                    <a
                      href={task.task_site}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-sm rounded-pill text-white"
                      style={{ backgroundColor: primary, border: "none" }}
                    >
                      Go to Task Site
                    </a>
                  </div>
                )}
                
                <Form onSubmit={handleSubmitProof} className="mt-4">
                  <h6 className="fw-bold mb-3" style={{ color: primary }}>
                    Submit Proof (Image Required)
                  </h6>
                  <Form.Group className="mb-3">
                    <Form.Label>Image Proof</Form.Label>
                    <Form.Control
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      disabled={isSubmitting}
                      required={!previewURL}
                    />
                    {previewURL && (
                      <div className="mt-2 text-center">
                        <img
                          src={previewURL}
                          alt="Preview"
                          className="img-fluid rounded"
                          style={{ maxHeight: 180 }}
                        />
                      </div>
                    )}
                  </Form.Group>
                  <div className="d-flex justify-content-end gap-2">
                    <Button
                      type="submit"
                      size="sm"
                      className="text-white"
                      style={{ backgroundColor: primary, border: "none" }}
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? (
                        <>
                          <Spinner size="sm" /> Submitting...
                        </>
                      ) : (
                        "Submit Proof"
                      )}
                    </Button>
                  </div>
                </Form>
              </div>
            )}
          </div>
        )}
        
        {/* MY TASKS FLOW */}
        {!isAvailableTask && showProofForm && (
          <Form onSubmit={handleSubmitProof} className="mt-4">
            <h6 className="fw-bold mb-3" style={{ color: primary }}>
              Submit Proof (Image Required)
            </h6>
            <Form.Group className="mb-3">
              <Form.Label>Image Proof</Form.Label>
              <Form.Control
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                disabled={isSubmitting}
                required={!previewURL}
              />
              {previewURL && (
                <div className="mt-2 text-center">
                  <img
                    src={previewURL}
                    alt="Preview"
                    className="img-fluid rounded"
                    style={{ maxHeight: 180 }}
                  />
                </div>
              )}
            </Form.Group>
            <div className="d-flex justify-content-end gap-2">
              <Button
                type="submit"
                size="sm"
                className="text-white"
                style={{ backgroundColor: primary, border: "none" }}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Spinner size="sm" /> Submitting...
                  </>
                ) : (
                  "Submit Proof"
                )}
              </Button>
            </div>
          </Form>
        )}
        {/* PENDING / APPROVED / BLACKLISTED: SHOW SUBMITTED PROOF */}
        {!showProofForm &&
          !isAvailableTask &&
          hasStarted &&
          (isPending || isApproved || isBlacklisted) && (
            <div className="mt-4">
              <div
                className="py-3 text-center rounded"
                style={{
                  border: `1px solid ${primary}40`,
                  color: isPending
                    ? "#ffc107"
                    : isApproved
                    ? "#2ecc71"
                    : isBlacklisted
                    ? "#dc3545"
                    : "#212529",
                  background: isBlacklisted ? "#fff0f0" : undefined,
                }}
              >
                {isPending && "Awaiting review..."}
                {isApproved && "Approved! Reward incoming."}
                {isBlacklisted &&
                  "Blacklisted. This submission has been rejected and blacklisted."}
              </div>
              {proofRecord?.src && (
                <div className="mt-4">
                  <Form.Group className="mb-3">
                    <Form.Label>Image Proof</Form.Label>
                    <div className="mt-2 text-center">
                      <img
                        src={proofRecord.src}
                        alt="Submitted Proof"
                        className="img-fluid rounded"
                        style={{ maxHeight: 180 }}
                      />
                    </div>
                  </Form.Group>
                </div>
              )}
            </div>
          )}
      </div>
    </Modal>
  );
}
