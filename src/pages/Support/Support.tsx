import React, { useState } from "react";
import { useAppData } from "../../hooks/AppDataContext";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { ask } from "../../utils/dialog";
import api from "../../services/api";
import type { ApiErrorShape } from "../../types";

const WHATSAPP_NUMBER = "2347035802057";
const SUPPORT_EMAIL = "support@dailyhustle.com";

export default function Support() {
  const { userData, recordTaskHistory } = useAppData();
  const navigate = useNavigate();
  const [sending, setSending] = useState(false);

  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketMessage, setTicketMessage] = useState("");

  const { username = "User" } = (userData || {}) as Record<string, any>;

  const faqData = [
    {
      q: "How do I complete my first task?",
      a: "Go to Dashboard → Pick any task → Tap 'View task' → Follow instructions → Submit proof. Earn as soon as it is approved!",
    },
    {
      q: "What's the minimum withdrawal amount?",
      a: "Your Wallet shows the current minimum. Complete KYC first, then withdraw to bank or cash out to airtime/data. If you hit the Rolling Jacket by getting enough tasks approved in a row, you can withdraw any amount once, with no minimum.",
    },
    {
      q: "How do referrals work?",
      a: "Share your code or special task link → Friend signs up → Completes a task → You earn a referral reward!",
    },
    {
      q: "Why can't I withdraw my earnings?",
      a: "You need an approved KYC, a bank account and at least the minimum withdrawal, unless you have unlocked the rolling jacket.",
    },
  ];

  const sendToAppInbox = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketSubject.trim() || !ticketMessage.trim()) {
      toast.error("Please fill subject & message.");
      return;
    }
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
    } catch (err: unknown) {
      const apiErr = err as ApiErrorShape;
      toast.error(apiErr?.response?.data?.message || "Couldn't send your message. Try again, or use email or WhatsApp.");
    } finally {
      setSending(false);
    }
  };

  const openEmailSupport = () => {
    if (!ticketSubject.trim() || !ticketMessage.trim()) {
      toast.error("Please fill subject & message.");
      return;
    }
    const body = `${ticketMessage.trim()}\n\n— Worker: ${username}`;
    recordTaskHistory("support", "contact_email", "Opened support email with draft");
    window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(ticketSubject.trim())}&body=${encodeURIComponent(body)}`;
  };

  const openWhatsAppSupport = () => {
    if (!ticketSubject.trim() || !ticketMessage.trim()) {
      toast.error("Please fill subject & message.");
      return;
    }
    const text = `Support (${username})\nSubject: ${ticketSubject.trim()}\n\n${ticketMessage.trim()}`;
    recordTaskHistory("support", "contact_whatsapp", "Opened WhatsApp chat with draft");
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div>
      {/* Exact prototype supportView() */}
      <div className="ph">
        <div>
          <h1>Support</h1>
          <p>We usually reply within a few hours, every day.</p>
        </div>
      </div>

      {/* Contact cards first — exact prototype order */}
      <div className="dh-grid g2" style={{ marginBottom: 14 }}>
        <div className="dh-card">
          <h2>Chat on WhatsApp</h2>
          <p className="dh-mute" style={{ margin: "0 0 12px" }}>
            Fastest for task and payment questions.
          </p>
          <a
            className="dh-btn p"
            href={`https://wa.me/2347035802057?text=${encodeURIComponent("Hi Daily Hustle Team!")}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              recordTaskHistory("support", "contact_whatsapp", "Opened WhatsApp chat")
            }
          >
            Open WhatsApp
          </a>
          <p className="dh-sm dh-mute" style={{ margin: "8px 0 0" }}>
            +2347035802057
          </p>
        </div>

        <div className="dh-card">
          <h2>Email us</h2>
          <p className="dh-mute" style={{ margin: "0 0 12px" }}>
            For account, KYC and data requests.
          </p>
          <a
            className="dh-btn"
            href={`mailto:support@dailyhustle.com?subject=Help Needed&body=${encodeURIComponent(`Hi, I'm ${username}`)}`}
            onClick={() =>
              recordTaskHistory("support", "contact_email", "Opened support email")
            }
          >
            Write an email
          </a>
          <p className="dh-sm dh-mute" style={{ margin: "8px 0 0" }}>
            support@dailyhustle.com
          </p>
        </div>
      </div>

      {/* Common questions using native <details> — exact prototype */}
      <div className="dh-card" style={{ marginBottom: 14 }}>
        <h2>Common questions</h2>
        {faqData.map((item) => (
          <details
            key={item.q}
            style={{ borderBottom: "1px solid var(--line)", padding: "10px 0" }}
          >
            <summary style={{ cursor: "pointer", fontWeight: 600 }}>
              {item.q}
            </summary>
            <p className="dh-mute" style={{ margin: "8px 0 0" }}>
              {item.a}
            </p>
          </details>
        ))}
      </div>

      {/* Direct message form (DailyHustle inbox, email, or WhatsApp) */}
      <div className="dh-card">
        <h2>Send a support message</h2>
        <p className="dh-sm dh-mute" style={{ margin: "0 0 12px" }}>
          Send to DailyHustle puts your message in the DailyHustle inbox (reply appears under Messages). Or open it in your email app or WhatsApp.
        </p>
        <form onSubmit={sendToAppInbox} style={{ maxWidth: 640 }}>
          <div className="dh-field">
            <label htmlFor="support-subject">Subject</label>
            <input
              id="support-subject"
              type="text"
              value={ticketSubject}
              onChange={(e) => setTicketSubject(e.target.value)}
              className="dh-inp"
              placeholder="Short summary of your issue"
              required
            />
          </div>
          <div className="dh-field">
            <label htmlFor="support-message">Message</label>
            <textarea
              id="support-message"
              value={ticketMessage}
              onChange={(e) => setTicketMessage(e.target.value)}
              rows={4}
              className="dh-inp"
              placeholder="Include the task title or transaction reference if helpful"
              required
            />
          </div>
          <div className="dh-row">
            <button type="submit" className="dh-btn p" disabled={sending}>
              {sending ? "Sending…" : "Send to DailyHustle"}
            </button>
            <button type="button" className="dh-btn" onClick={openEmailSupport}>
              Send via Email
            </button>
            <button type="button" className="dh-btn ok" onClick={openWhatsAppSupport}>
              Send via WhatsApp
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
