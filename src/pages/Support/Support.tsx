import React, { useState } from "react";
import { useAppData } from "../../hooks/AppDataContext";
import { toast } from "react-toastify";

export default function Support() {
  const { userData, addNotification, recordTaskHistory } = useAppData();

  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketMessage, setTicketMessage] = useState("");
  const [loading, setLoading] = useState(false);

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

  const submitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketSubject || !ticketMessage) {
      toast.error("Please fill subject & message.");
      return;
    }
    setLoading(true);
    setTimeout(() => {
      const ticketId = Date.now().toString().slice(-6);
      addNotification({
        title: "Ticket Submitted!",
        message: `Ticket #${ticketId} created successfully.`,
        type: "success",
        category: "support",
      });
      recordTaskHistory("support", "ticket_created", `Support ticket #${ticketId}`);

      toast.success("Ticket submitted! Expect a reply within 2hrs.");
      setTicketSubject("");
      setTicketMessage("");
      setLoading(false);
    }, 1500);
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

      {/* Support tickets card (matches prototype ticketsCard() below FAQ) */}
      <div className="dh-card">
        <h2>Submit a support ticket</h2>
        <form onSubmit={submitTicket} style={{ maxWidth: 640 }}>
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
          <button type="submit" disabled={loading} className="dh-btn p">
            {loading ? "Submitting..." : "Submit ticket"}
          </button>
        </form>
      </div>
    </div>
  );
}
