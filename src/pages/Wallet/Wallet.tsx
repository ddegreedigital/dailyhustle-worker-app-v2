import React, { useState, useEffect } from "react";
import { useAppData } from "../../hooks/AppDataContext";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  getTransactions,
  getRollingJacket,
  getPayoutOptions,
} from "../../services/services";
import { WithdrawSheet, CashoutSheet, HeldWithdrawals, HeldEarnings } from "./PayoutPanel";

function txStatusBadge(status?: string) {
  const s = String(status || "success").toLowerCase();
  if (s === "success" || s === "completed" || s === "approved") return ["Successful", "bd ok"];
  if (s === "pending" || s === "held_kyc") return [s === "held_kyc" ? "Held (KYC)" : "Pending", "bd wa"];
  return [status || "Failed", "bd no"];
}

export default function Wallet() {
  const { userData, refreshUserData, setShowKycModal } = useAppData();
  const [searchParams, setSearchParams] = useSearchParams();
  const [showCashout, setShowCashout] = useState(() => searchParams.get("cashout") === "1");
  const [minSpend, setMinSpend] = useState(200);
  const navigate = useNavigate();

  const [showModal, setShowModal] = useState(false);
  const [showBalance, setShowBalance] = useState(true);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [transactionsLoading, setTransactionsLoading] = useState(true);
  const [rollingJacket, setRollingJacket] = useState<any>(null);

  const { balance = 0, bank_accounts = [] } = (userData || {}) as Record<string, any>;
  const minWithdraw = rollingJacket?.minimum_withdrawal ?? 1000;
  const jacketOn = rollingJacket?.is_enabled !== false;
  const jacketTarget = rollingJacket?.target_rolls ?? 5;
  const jacketCurrent = rollingJacket?.current_rolls ?? 0;
  const jacketUnlocked = rollingJacket?.can_withdraw_any_amount === true || rollingJacket?.is_unlocked === true;
  const canWithdraw = jacketUnlocked ? balance >= minSpend : balance >= minWithdraw;

  useEffect(() => {
    if (searchParams.get("cashout") === "1") {
      setShowCashout(true);
      const next = new URLSearchParams(searchParams);
      next.delete("cashout");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const fetchTransactions = async () => {
    try {
      setTransactionsLoading(true);
      const response = await getTransactions(1, 6);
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
    getPayoutOptions()
      .then((r) => setMinSpend(r.data?.data?.minimum_spend || 200))
      .catch(() => {});
  }, []);

  const afterPayout = () => {
    fetchTransactions();
    fetchRollingJacket();
    if (refreshUserData) refreshUserData();
  };

  const primaryBank =
    Array.isArray(bank_accounts) && bank_accounts.length > 0
      ? bank_accounts.find((b: any) => b.is_default || b.is_primary) || bank_accounts[0]
      : null;

  return (
    <div>
      {/* Exact prototype header */}
      <div className="ph">
        <div>
          <h1>Wallet and earnings</h1>
          <p>Manage your transfers securely.</p>
        </div>
        <button
          type="button"
          className="dh-btn p"
          disabled={!canWithdraw}
          title={
            !canWithdraw
              ? `You need at least ₦${Number(minWithdraw).toLocaleString()} to withdraw, or hit the rolling jacket`
              : "Withdraw funds"
          }
          onClick={() => setShowModal(true)}
        >
          Withdraw
        </button>
      </div>

      <HeldEarnings />
      <HeldWithdrawals
        transactions={transactions}
        onChanged={afterPayout}
        onVerify={() =>
          setShowKycModal ? setShowKycModal(true) : navigate("/kyc")
        }
      />

      {/* Exact prototype 4-card grid */}
      <div className="dh-grid g4" style={{ marginBottom: 14 }}>
        {/* 1. Balance Hero */}
        <div className="dh-card kpi hero">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <small>Balance</small>
            <button
              type="button"
              className="hero-eye"
              style={{ width: 28, height: 28 }}
              onClick={() => setShowBalance(!showBalance)}
              aria-label={showBalance ? "Hide balance" : "Show balance"}
            >
              <i className={`bi ${showBalance ? "bi-eye-slash" : "bi-eye"}`} style={{ fontSize: 14 }} />
            </button>
          </div>
          <b>
            {showBalance
              ? `₦${Number(balance || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
              : "₦•••••"}
          </b>
          <span>
            {jacketUnlocked && jacketOn
              ? "Rolling jacket unlocked: you can withdraw any amount once."
              : `Minimum withdrawal ₦${Number(minWithdraw).toLocaleString()}`}
          </span>
        </div>

        {/* 2. Streak unlock (.jack) */}
        <div className="dh-card">
          <div className="dh-row" style={{ justifyContent: "space-between", alignItems: "center" }}>
            <h3>Streak unlock</h3>
            {jacketOn && (
              jacketUnlocked ? (
                <span className="bd ok">Unlocked</span>
              ) : (
                <span className="bd wa">
                  {Math.min(jacketCurrent, jacketTarget)} / {jacketTarget}
                </span>
              )
            )}
          </div>
          {!jacketOn ? (
            <p className="dh-sm dh-mute" style={{ margin: "8px 0 0" }}>
              Switched off by DailyHustle right now.
            </p>
          ) : (
            <>
              <div className="jack">
                {Array.from({ length: Math.max(1, jacketTarget) }, (_, i) => (
                  <i
                    key={i}
                    className={i < jacketCurrent || jacketUnlocked ? "on" : ""}
                  />
                ))}
              </div>
              <p className="dh-sm dh-mute" style={{ margin: 0 }}>
                {jacketUnlocked
                  ? "Withdraw any amount once, even below the minimum."
                  : `${Math.max(0, jacketTarget - jacketCurrent)} more approval${jacketTarget - jacketCurrent === 1 ? "" : "s"} in a row unlocks any amount.`}
              </p>
            </>
          )}
        </div>

        {/* 3. Airtime or data */}
        <div className="dh-card">
          <h3>Airtime or data</h3>
          <p className="dh-sm dh-mute" style={{ margin: "6px 0 10px" }}>
            Cash out from ₦{Number(minSpend).toLocaleString()}, even below the bank minimum. MTN, Airtel, Glo and 9mobile.
          </p>
          <button
            type="button"
            className="dh-btn p s"
            style={{ marginTop: "auto", alignSelf: "flex-start" }}
            disabled={balance < minSpend}
            onClick={() => setShowCashout(true)}
          >
            Buy airtime or data
          </button>
        </div>

        {/* 4. Payout account */}
        <div className="dh-card">
          <h3>Payout account</h3>
          {primaryBank ? (
            <p className="dh-sm" style={{ margin: "8px 0 0" }}>
              <b>{primaryBank.bank_name}</b>
              <br />
              <span className="dh-mute">
                {primaryBank.account_name} · ••{String(primaryBank.account_number || "").slice(-4)}
              </span>
            </p>
          ) : (
            <p className="dh-sm dh-mute" style={{ margin: "8px 0 0" }}>
              No bank account yet.
            </p>
          )}
          <Link
            to="/dashboard/settings?tab=payments"
            className="dh-btn s"
            style={{ marginTop: "auto", alignSelf: "flex-start" }}
          >
            Manage bank accounts
          </Link>
        </div>
      </div>

      {/* Recent transactions table matching prototype txTable() */}
      <div className="dh-card flat">
        <div className="card-head">
          <h2>Recent transactions</h2>
          <Link to="/dashboard/transactions" className="dh-btn s">
            View all
          </Link>
        </div>

        {transactionsLoading ? (
          <div className="dh-empty">
            <div className="spinner-border spinner-border-sm" style={{ color: "var(--act)" }}>
              <span className="visually-hidden">Loading...</span>
            </div>
          </div>
        ) : transactions.length > 0 ? (
          <div className="tw">
            <table className="dh-table">
              <thead>
                <tr>
                  <th>Description</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th className="r">Amount</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((t) => {
                  const isCredit = t.type === "Credit";
                  const [stLabel, stCls] = txStatusBadge(t.status);
                  const desc =
                    t.description === "wallet_withdrawal"
                      ? "Withdrawal to bank"
                      : (t.description || (isCredit ? "Task payment" : "Withdrawal"))
                          .replace(/_/g, " ")
                          .replace(/\b\w/g, (l: string) => l.toUpperCase());
                  return (
                    <tr key={t._id}>
                      <td>
                        <b>{desc}</b>
                        {t.reference && (
                          <div className="dh-sm dh-mute">{t.reference}</div>
                        )}
                      </td>
                      <td className="dh-sm dh-mute">
                        {new Date(t.createdAt).toLocaleString()}
                      </td>
                      <td>
                        <span className={stCls}>{stLabel}</span>
                      </td>
                      <td
                        className="r"
                        style={{
                          fontWeight: 600,
                          color: isCredit ? "var(--ok)" : "var(--redink)",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {isCredit ? "+" : "−"}₦
                        {Number(t.amount).toLocaleString("en-NG", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="dh-empty">
            No transactions yet. Complete tasks to start earning.
          </div>
        )}
      </div>

      <WithdrawSheet
        open={showModal}
        onClose={() => setShowModal(false)}
        balance={balance}
        bankAccounts={bank_accounts}
        onDone={afterPayout}
      />
      <CashoutSheet
        open={showCashout}
        onClose={() => setShowCashout(false)}
        balance={balance}
        onDone={afterPayout}
      />
    </div>
  );
}
