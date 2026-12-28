import React, { useState } from "react";
import { useTheme } from "../../hooks/useThemeContext";
import { useAppData } from "../../hooks/AppDataContext";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { ask } from "../../utils/dialog";
import api from "../../services/api";
import type { ApiErrorShape } from "../../types";

export default function Support() {
  const { theme } = useTheme();
  const { userData, addNotification, recordTaskHistory } = useAppData();
  const navigate = useNavigate();
  const [sending, setSending] = useState(false);

  const [activeTab, setActiveTab] = useState("faq");
  const [searchQuery, setSearchQuery] = useState("");
  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketMessage, setTicketMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [openFAQ, setOpenFAQ] = useState(null);

  const isDark = theme === "dark";
  const cardBg = isDark ? "#1c1c1e" : "#ffffff";
  const containerBg = isDark ? "#121212" : "#f8f9fa";
  const textColor = isDark ? "#f8f9fa" : "#212529";
  const labelColor = isDark ? "#adb5bd" : "#5f6670";
  const borderColor = isDark ? "#333" : "#dee2e6";
  const primary = "var(--dh-red)";
  const gradientBg = isDark
    ? "linear-gradient(135deg, #640000, #240000)"
    : "linear-gradient(135deg, var(--dh-red), #ff4d4d)";

  const { username = "User", email = "" } = userData || {};

  // Tabs
  const tabs = [
    { id: "faq", icon: "question-circle", title: "FAQ" },
    { id: "tickets", icon: "chat-dots", title: "Message the team" },
    { id: "contact", icon: "telephone", title: "Contact" },
  ];

  // FAQ static data (could come from backend later)
  const faqData = [
    {
      id: 1,
      question: "How do I complete my first task?",
      answer:
        "Go to Dashboard → Pick any task → Tap 'Start' → Follow instructions → Submit proof. Earn instantly!",
      category: "tasks",
    },
    {
      id: 2,
      question: "What's the minimum withdrawal amount?",
      answer:
        "Your Wallet shows the current minimum. Complete KYC first, then withdraw to bank or mobile money. If you hit the Rolling Jacket by getting enough tasks approved in a row, you can withdraw any amount once, with no minimum.",
      category: "payments",
    },
    {
      id: 3,
      question: "How do referrals work?",
      answer:
        "Share your link → Friend signs up → Completes a task → You earn ₦500 instantly!",
      category: "referrals",
    },
    {
      id: 4,
      question: "Why can't I withdraw my earnings?",
      answer:
        "You need: 1) KYC Verified ✅ 2) Enough balance to meet the minimum shown in your Wallet — or an unlocked Rolling Jacket. Then try again in Wallet.",
      category: "payments",
    },
  ];

  const filteredFAQ = faqData.filter(
    (faq) =>
      faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      faq.answer.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Send the message to the support team. By default it goes into the
  // DailyHustle inbox (reply appears under Messages). Email or WhatsApp stay as other options.
  const sendSupport = async (via: "app" | "email" | "whatsapp") => {
    if (!ticketSubject.trim() || !ticketMessage.trim()) {
      toast.error("Add a subject and a message first.");
      return;
    }
    if (via === "app") {
      if (ticketSubject.trim().length < 3) {
        toast.error("Make the subject a little longer.");
        return;
      }
      setSending(true);
      try {
        const r = await api.post<{ data?: { _id?: string } }>("/users/me/messages", {
          subject: ticketSubject.trim().slice(0, 120),
          text: ticketMessage.trim().slice(0, 2000),
        });
        recordTaskHistory("support", "message_sent", `Support message: ${ticketSubject.trim()}`);
        setTicketSubject("");
        setTicketMessage("");
        toast.success("Sent. The team usually replies within 2 hours on working days; the reply will be under Messages.");
        navigate("/dashboard/messages", { state: { open: r.data?.data?._id } });
      } catch (e: unknown) {
        const err = e as ApiErrorShape;
        toast.error(err?.response?.data?.message || "Couldn't send your message. Try again, or use email or WhatsApp.");
      } finally {
        setSending(false);
      }
      return;
    }
    const text = `${ticketSubject.trim()}\n\n${ticketMessage.trim()}`;
    if (via === "whatsapp") {
      window.open(`https://wa.me/2347035802057?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    } else {
      window.location.href = `mailto:support@dailyhustle.com?subject=${encodeURIComponent(ticketSubject.trim())}&body=${encodeURIComponent(ticketMessage.trim())}`;
    }
    recordTaskHistory("support", "message_started", `Support message: ${ticketSubject.trim()}`);
    const sent = await ask(
      `Did your ${via === "whatsapp" ? "WhatsApp" : "email app"} open with your message?`,
      {
        confirm: "Yes, I sent it",
        cancel: "No, keep my message",
        title: `Send it in ${via === "whatsapp" ? "WhatsApp" : "your email app"}`,
        danger: false,
      }
    );
    if (sent) {
      setTicketSubject("");
      setTicketMessage("");
      toast.success("Thanks. The team usually replies within 2 hours on working days.");
    }
  };
  const submitTicket = (e: React.FormEvent) => {
    e.preventDefault();
    void sendSupport("app");
  };

  // Quick contact buttons
  const quickContact = (method) => {
    switch (method) {
      case "whatsapp":
        recordTaskHistory("support", "contact_whatsapp", "Opened WhatsApp chat");
        window.open("https://wa.me/2347035802057?text=Hi Daily Hustle Team!");
        break;
      case "email":
        recordTaskHistory("support", "contact_email", "Opened support email");
        window.location.href = `mailto:support@dailyhustle.com?subject=Help Needed&body=Hi, I'm ${username}`;
        break;
      default:
        toast.info("Coming soon!");
    }
  };

  // --------------------------- Render Components ----------------------------

  const renderFAQTab = () => (
    <div>
      <div className="mb-4">
        <div
          className="input-group"
          style={{
            backgroundColor: cardBg,
            border: `1px solid ${borderColor}`,
            borderRadius: "12px",
          }}
        >
          <span
            className="input-group-text bg-transparent border-0"
            style={{ color: labelColor }}
          >
            <i className="bi bi-search"></i>
          </span>
          <input
            type="text"
            className="form-control border-0"
            placeholder="Search FAQ..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              backgroundColor: "transparent",
              color: textColor,
            }}
          />
        </div>
      </div>

      {filteredFAQ.map((faq, i) => (
        <div
          key={faq.id}
          className="rounded-4 mb-3 shadow-sm"
          style={{
            backgroundColor: cardBg,
            border: `1px solid ${borderColor}`,
          }}
        >
          <div
            className="p-3 d-flex justify-content-between align-items-center"
            onClick={() => setOpenFAQ(openFAQ === i ? null : i)}
            style={{ cursor: "pointer" }}
          >
            <h3 className="h6 fw-semibold mb-0" style={{ color: textColor }}>
              {faq.question}
            </h3>
            <i
              className={`bi ${
                openFAQ === i ? "bi-chevron-up" : "bi-chevron-down"
              }`}
              style={{ color: labelColor }}
            ></i>
          </div>
          {openFAQ === i && (
            <div
              className="p-3"
              style={{
                backgroundColor: isDark ? "#2a2a2d" : "#f8f9fa",
                borderTop: `1px solid ${borderColor}`,
              }}
            >
              <p className="mb-0" style={{ color: labelColor }}>
                {faq.answer}
              </p>
            </div>
          )}
        </div>
      ))}
    </div>
  );

  const renderTicketsTab = () => (
    <div>
      <h2 className="h6 fw-bold mb-3" style={{ color: textColor }}>
        <i className="bi bi-ticket me-2"></i>Message the support team
      </h2>
      <form onSubmit={submitTicket}>
        <div className="mb-3">
          <label className="form-label fw-semibold" style={{ color: textColor }}>
            Subject
          </label>
          <input
            type="text"
            value={ticketSubject}
            onChange={(e) => setTicketSubject(e.target.value)}
            className="form-control rounded-3 py-2"
            style={{
              backgroundColor: cardBg,
              color: textColor,
              borderColor: borderColor,
            }}
            required
          />
        </div>
        <div className="mb-4">
          <label className="form-label fw-semibold" style={{ color: textColor }}>
            Message
          </label>
          <textarea
            value={ticketMessage}
            onChange={(e) => setTicketMessage(e.target.value)}
            rows={4}
            className="form-control rounded-3"
            style={{
              backgroundColor: cardBg,
              color: textColor,
              borderColor: borderColor,
            }}
            required
          />
        </div>
        <div className="d-grid gap-2">
          <button
            type="submit"
            disabled={sending}
            className="btn fw-bold py-3 rounded-pill"
            style={{ background: gradientBg, color: "#fff" }}
          >
            <i className="bi bi-send me-2" aria-hidden="true"></i>
            {sending ? "Sending…" : "Send to DailyHustle"}
          </button>
          <button
            type="button"
            className="btn btn-outline-secondary fw-bold py-3 rounded-pill"
            onClick={() => void sendSupport("email")}
          >
            <i className="bi bi-envelope me-2" aria-hidden="true"></i>Send by email instead
          </button>
          <button
            type="button"
            className="btn btn-outline-success fw-bold py-3 rounded-pill"
            onClick={() => void sendSupport("whatsapp")}
          >
            <i className="bi bi-whatsapp me-2" aria-hidden="true"></i>Send on WhatsApp
          </button>
        </div>
        <p className="small text-muted mt-2 mb-0">
          Send to DailyHustle puts your message in the DailyHustle inbox, and the reply appears
          under Messages. Email and WhatsApp open your own app instead.
        </p>
      </form>
    </div>
  );

  const renderChatTab = () => (
    <div className="text-center py-5">
      <i className="bi bi-chat-dots fs-1 mb-3" style={{ color: primary }}></i>
      <h2 className="h5 fw-bold mb-2" style={{ color: textColor }}>
        Live Chat Coming Soon 🚀
      </h2>
      <button
        className="btn fw-semibold px-4 py-2 rounded-pill text-white"
        style={{ background: gradientBg }}
        onClick={() => {
          addNotification({
            title: "Chat Reminder",
            message: "We’ll notify you once chat launches.",
            type: "info",
            category: "support",
          });
          recordTaskHistory("support", "chat_notify_me", "User requested chat alert");
          toast.info("💬 We’ll notify you soon!");
        }}
      >
        Notify Me
      </button>
    </div>
  );

  const renderContactTab = () => (
    <div className="row g-4">
      {[
        {
          method: "whatsapp",
          icon: "whatsapp",
          title: "WhatsApp",
          desc: "Instant assistance (24/7)",
          color: "#25D366",
        },
        {
          method: "email",
          icon: "envelope",
          title: "Email Support",
          desc: "Reach us anytime",
          color: primary,
        },
      ].map((item, i) => (
        <div className="col-md-6" key={i}>
          <div
            className="p-4 text-center rounded-4 shadow-sm cursor-pointer"
            style={{
              backgroundColor: cardBg,
              border: `2px solid ${item.color}`,
              transition: "0.3s ease",
            }}
            onClick={() => quickContact(item.method)}
            onMouseEnter={(e) =>
              (e.currentTarget.style.transform = "scale(1.03)")
            }
            onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
          >
            <i
              className={`bi bi-${item.icon} fs-2 mb-2`}
              style={{ color: item.color }}
            ></i>
            <h3 className="h6 fw-bold mb-1" style={{ color: textColor }}>
              {item.title}
            </h3>
            <small style={{ color: labelColor }}>{item.desc}</small>
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div
      className="p-4"
      style={{
        backgroundColor: containerBg,
        color: textColor,
        minHeight: "100vh",
      }}
    >
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 className="fw-bold mb-1" style={{ color: primary }}>
            💬 Support Center
          </h1>
          <p style={{ color: labelColor, margin: 0 }}>
            We're always here to help, {username}!
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-4 d-flex justify-content-center flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            className={`btn rounded-pill px-4 fw-bold ${
              activeTab === tab.id ? "shadow text-white" : ""
            }`}
            style={{
              backgroundColor:
                activeTab === tab.id ? primary : "transparent",
              color: activeTab === tab.id ? "#fff" : textColor,
              border: `1px solid ${activeTab === tab.id ? primary : borderColor}`,
            }}
            onClick={() => setActiveTab(tab.id)}
          >
            <i className={`bi bi-${tab.icon} me-2`}></i>
            {tab.title}
          </button>
        ))}
      </div>

      {/* Main Content */}
      <div className="rounded-4 p-4 shadow-sm" style={{ backgroundColor: cardBg }}>
        {activeTab === "faq" && renderFAQTab()}
        {activeTab === "tickets" && renderTicketsTab()}
        {activeTab === "contact" && renderContactTab()}
      </div>
    </div>
  );
}
