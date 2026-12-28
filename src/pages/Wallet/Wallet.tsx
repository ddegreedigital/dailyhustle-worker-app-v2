// src/pages/Wallet/Wallet.jsx
import React, { useState, useEffect } from "react";
import { useTheme } from "../../hooks/useThemeContext";
import { useAppData } from "../../hooks/AppDataContext";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { getTransactions, getRollingJacket, getPayoutOptions } from "../../services/services";
import { WithdrawSheet, CashoutSheet, HeldWithdrawals, HeldEarnings } from "./PayoutPanel";

export default function Wallet() {
  const { theme } = useTheme();
  const { userData, refreshUserData, setShowKycModal } = useAppData();
  const [showCashout, setShowCashout] = useState(false);
  const [minSpend, setMinSpend] = useState(200);
  const navigate = useNavigate();

  const [showModal, setShowModal] = useState(false);
  const [showBalance, setShowBalance] = useState(true);
  const [transactions, setTransactions] = useState([]);
  const [transactionsLoading, setTransactionsLoading] = useState(true);
  const [rollingJacket, setRollingJacket] = useState(null);

  const isDark = theme === "dark";
  const card = isDark ? "#1c1c1e" : "#ffffff";
  const bg = isDark ? "#121212" : "#f8f9fa";
  const text = isDark ? "#f8f9fa" : "#212529";
  const label = isDark ? "#adb5bd" : "#5f6670";
  const border = isDark ? "#333" : "#dee2e6";
  const primary = "var(--dh-red)";

  const { balance = 0, bank_accounts = [] } = userData;
  // The backend is the source of truth for both numbers; these only stand in
  // until the rolling jacket status comes back.
  const minWithdraw = rollingJacket?.minimum_withdrawal ?? 1000;
  // A worker who has hit the rolling jacket may take out any amount once.
  const jacketUnlocked = rollingJacket?.can_withdraw_any_amount === true;
  // Unverified workers can still request: the money is held until the ID is approved.
  const canWithdraw = jacketUnlocked ? balance >= minSpend : balance >= minWithdraw;

  // Fetch recent transactions
  const fetchTransactions = async () => {
    try {
      setTransactionsLoading(true);
      const response = await getTransactions(1, 5);
      const responseData = response.data?.data;
      if (responseData) {
        setTransactions(responseData.data || []);
      }
    } catch (error) {
      console.error("Error fetching transactions:", error);
    } finally {
      setTransactionsLoading(false);
    }
  };

  const fetchRollingJacket = async () => {
    try {
      const response = await getRollingJacket();
      setRollingJacket(response.data?.data || null);
    } catch (error) {
      console.error("Error fetching rolling jacket status:", error);
    }
  };

  useEffect(() => {
    fetchTransactions();
    fetchRollingJacket();
    getPayoutOptions().then((r) => setMinSpend(r.data?.data?.minimum_spend || 200)).catch(() => {});
  }, []);
  const afterPayout = () => { fetchTransactions(); fetchRollingJacket(); if (refreshUserData) refreshUserData(); };

  return (
    <div
      className="min-vh-100 py-4 px-3"
      style={{ background: bg, color: text }}
    >
      <h1 className="h2 fw-bold mb-3" style={{ color: primary }}>
        Wallet & Earnings
      </h1>
      <p style={{ color: label }}>Manage your transfers securely</p>
      <HeldEarnings />
      <HeldWithdrawals transactions={transactions} onChanged={afterPayout} onVerify={() => (setShowKycModal ? setShowKycModal(true) : navigate("/kyc"))} />

      {/* Balance Card */}
      <div
        className="p-4 rounded-4 shadow-sm mb-4"
        style={{ background: card, border: `1px solid ${border}` }}
      >
        <div className="d-flex justify-content-between align-items-center">
          <h2 className="h5" style={{ color: label }}>Balance</h2>
          <i
            className={`bi ${showBalance ? "bi-eye-slash" : "bi-eye"}`}
            style={{ cursor: "pointer", color: label }}
            onClick={() => setShowBalance(!showBalance)}
          ></i>
        </div>
        <div className="h1 fw-bold mb-3" style={{ color: primary }}>
          {showBalance ? `₦${balance.toLocaleString()}` : "₦•••••"}
        </div>

        {/* Rolling jacket: either the minimum is waived, or we say how far off
            the worker is from waiving it. */}
        {rollingJacket?.is_enabled !== false && rollingJacket && (
          <div
            className="d-flex align-items-center gap-2 p-3 rounded-3 mb-3"
            style={{
              background: jacketUnlocked
                ? "rgba(245, 165, 36, 0.12)"
                : isDark
                  ? "rgba(255,255,255,0.04)"
                  : "rgba(0,0,0,0.03)",
              border: `1px solid ${jacketUnlocked ? "#f5a524" : border}`,
            }}
          >
            <span style={{ fontSize: "1.3rem" }}>
              {jacketUnlocked ? "🏆" : "🎽"}
            </span>
            <div style={{ fontSize: "0.85rem" }}>
              {jacketUnlocked ? (
                <>
                  <strong>Rolling jacket unlocked.</strong> Withdraw any amount
                  this once — the ₦{minWithdraw.toLocaleString()} minimum does
                  not apply.
                </>
              ) : (
                <>
                  <strong>
                    {rollingJacket.rolls_remaining} more approved task
                    {rollingJacket.rolls_remaining === 1 ? "" : "s"} in a row
                  </strong>{" "}
                  ({rollingJacket.current_rolls}/{rollingJacket.target_rolls})
                  and you can withdraw any amount. Minimum right now is ₦
                  {minWithdraw.toLocaleString()}.
                </>
              )}
            </div>
          </div>
        )}

        <div className="d-flex gap-2 flex-wrap">
          <button
            className="btn rounded-pill fw-bold text-white px-4"
            style={{
              background: primary,
              cursor: canWithdraw ? "pointer" : "not-allowed",
              opacity: canWithdraw ? 1 : 0.6,
            }}
            disabled={!canWithdraw}
            title={
              !canWithdraw
                  ? `You need at least ₦${minWithdraw.toLocaleString()} to withdraw, or hit the rolling jacket`
                  : "Withdraw funds"
            }
            onClick={() => setShowModal(true)}
          >
            <i className="bi bi-arrow-down-circle me-1"></i>Withdraw
          </button>
          <button
            className="btn btn-outline-danger rounded-pill fw-bold px-4"
            disabled={balance < minSpend}
            title={`Airtime, data, bills and campaign credits from ₦${minSpend.toLocaleString()}`}
            onClick={() => setShowCashout(true)}
          >
            <i className="bi bi-phone me-1"></i>Other options
          </button>
          <button
            className="btn btn-outline-danger rounded-pill fw-bold px-4"
            onClick={() => navigate("/dashboard/transactions")}
          >
            <i className="bi bi-list-ul me-1"></i>Transactions
          </button>
        </div>
      </div>

      {/* Recent Transactions */}
      <div
        className="p-4 rounded-4 shadow-sm mb-4"
        style={{ background: card, border: `1px solid ${border}` }}
      >
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h2 className="h5" style={{ color: text }}>Recent Transactions</h2>
          <button
            className="btn btn-sm"
            style={{ color: primary }}
            onClick={() => navigate("/dashboard/transactions")}
          >
            View All
          </button>
        </div>

        {transactionsLoading ? (
          <div className="text-center py-3">
            <div className="spinner-border spinner-border-sm" style={{ color: primary }}>
              <span className="visually-hidden">Loading...</span>
            </div>
          </div>
        ) : transactions.length > 0 ? (
          <div className="table-responsive">
            <table className="table table-borderless mb-0">
              <tbody>
                {transactions.map((t) => (
                  <tr key={t._id}>
                    <td style={{ border: "none", padding: "0.5rem 0" }}>
                      <div className="d-flex align-items-center">
                        <div
                          className="rounded-circle me-3 d-flex align-items-center justify-content-center"
                          style={{
                            width: "40px",
                            height: "40px",
                            background: t.type === "Credit" ? "rgba(255, 69, 0, 0.1)" : "rgba(220, 53, 69, 0.1)"
                          }}
                        >
                          <i
                            className={`bi ${t.type === "Credit" ? "bi-arrow-down" : "bi-arrow-up"}`}
                            style={{ color: t.type === "Credit" ? primary : "#dc3545" }}
                          ></i>
                        </div>
                        <div className="flex-grow-1">
                          <div style={{ color: text, fontWeight: "500" }}>
                            {t.type === "Credit" ? "Task Payment" : "Withdrawal"}
                          </div>
                          <small style={{ color: label }}>
                            {new Date(t.createdAt).toLocaleDateString()}
                          </small>
                        </div>
                        <div
                          style={{
                            color: t.type === "Credit" ? primary : "#dc3545",
                            fontWeight: "bold"
                          }}
                        >
                          {t.type === "Credit" ? "+" : "-"}{t.currency} {t.amount.toLocaleString()}
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-4" style={{ color: label }}>
            <i className="bi bi-inbox fs-4 mb-2 d-block"></i>
            No transactions yet
          </div>
        )}
      </div>

      <WithdrawSheet open={showModal} onClose={() => setShowModal(false)} balance={balance} bankAccounts={bank_accounts} onDone={afterPayout} />
      <CashoutSheet open={showCashout} onClose={() => setShowCashout(false)} balance={balance} onDone={afterPayout} />
    </div>
  );
}
