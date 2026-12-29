import React, { useState, useEffect } from "react";
import { useAppData } from "../../hooks/AppDataContext";
import { toast } from "react-toastify";
import { Link } from "react-router-dom";
import { getTransactions } from "../../services/services";
import { DATE_PRESETS, inDateRange } from "../../utils/listView";

interface TransactionItem {
  _id: string;
  reference?: string;
  date?: string;
  createdAt?: string;
  type?: string;
  amount: number;
  description?: string;
  status?: string;
  metadata?: {
    fees?: number;
  };
}

interface TransactionMeta {
  page?: number;
  pages?: number;
  total?: number;
}

function txStatusBadge(status?: string) {
  const s = String(status || "success").toLowerCase();
  if (s === "success" || s === "completed" || s === "approved") return ["Successful", "bd ok"];
  if (s === "pending" || s === "held_kyc") return [s === "held_kyc" ? "Held (KYC)" : "Pending", "bd wa"];
  return [status || "Failed", "bd no"];
}

export default function Transactions() {
  const { recordTaskHistory } = useAppData();

  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [metadata, setMetadata] = useState<TransactionMeta>({});
  const [filter, setFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [selectedTransaction, setSelectedTransaction] = useState<TransactionItem | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [search, setSearch] = useState("");
  const itemsPerPage = 10;

  const fetchTransactions = async () => {
    try {
      setLoading(true);
      const response = await getTransactions(currentPage, itemsPerPage, "-1", search);
      setTransactions((response.data?.data?.data || []) as TransactionItem[]);
      setMetadata((response.data?.data?.metadata || {}) as TransactionMeta);
    } catch {
      toast.error("Failed to load transactions");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, search]);

  const filteredTransactions = transactions.filter(
    (t) =>
      (filter === "all" || String(t.type || "").toLowerCase() === filter.toLowerCase()) &&
      inDateRange(t.date || t.createdAt, dateFilter)
  );

  const openModal = (tx: TransactionItem) => {
    setSelectedTransaction(tx);
    recordTaskHistory(
      "transactions",
      "opened_details",
      `Viewed transaction ${tx.reference || ""}`
    );
  };

  const closeModal = () => setSelectedTransaction(null);

  return (
    <>
      <div>
        {/* Exact prototype header with Back to wallet + search input inside */}
        <div className="ph">
          <div>
            <Link to="/dashboard/wallet" className="dh-btn s" style={{ marginBottom: 8 }}>
              ← Back to wallet
            </Link>
            <h1>Transactions</h1>
          </div>
          <input
            type="search"
            className="dh-inp"
            style={{ maxWidth: 280 }}
            placeholder="Search transactions"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>

        {/* Filter pills */}
        <div
          className="dh-row"
          style={{ justifyContent: "space-between", marginBottom: 14 }}
        >
          <div className="pills" role="group" aria-label="Filter transactions">
            {["all", "Credit", "Debit"].map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={filter === type}
                onClick={() => setFilter(type)}
              >
                {type === "all" ? "All" : type === "Credit" ? "Money in" : "Money out"}
              </button>
            ))}
          </div>
          <select
            className="form-select form-select-sm"
            style={{ width: "auto", minHeight: 36 }}
            aria-label="Filter transactions by date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
          >
            {DATE_PRESETS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <span className="dh-sm dh-mute">
            Page {metadata.page || 1} of {metadata.pages || 1} · {metadata.total || 0} total
          </span>
        </div>

        {/* Prototype txTable() */}
        <div className="dh-card flat">
          {loading ? (
            <div className="dh-empty">
              <div className="spinner-border" style={{ color: "var(--act)" }} role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
            </div>
          ) : filteredTransactions.length === 0 ? (
            <div className="dh-empty">
              No transactions yet. Complete tasks to start earning.
            </div>
          ) : (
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
                  {filteredTransactions.map((t) => {
                    const isCredit = t.type === "Credit";
                    const [stLabel, stCls] = txStatusBadge(t.status);
                    const desc =
                      t.description === "wallet_withdrawal"
                        ? "Withdrawal to bank"
                        : (t.description || (isCredit ? "Task payment" : "Withdrawal"))
                            .replace(/_/g, " ")
                            .replace(/\b\w/g, (l: string) => l.toUpperCase());
                    return (
                      <tr
                        key={t._id}
                        style={{ cursor: "pointer" }}
                        onClick={() => openModal(t)}
                      >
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
          )}
        </div>

        {(metadata.pages || 0) > 1 && (
          <div className="dh-row" style={{ justifyContent: "center", marginTop: 16 }}>
            <button
              type="button"
              className="dh-btn s"
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
            >
              Previous
            </button>
            <span className="dh-sm dh-mute">
              Page {currentPage} of {metadata.pages}
            </span>
            <button
              type="button"
              className="dh-btn s"
              onClick={() =>
                setCurrentPage((prev) =>
                  Math.min(metadata.pages || 1, prev + 1)
                )
              }
              disabled={currentPage === metadata.pages}
            >
              Next
            </button>
          </div>
        )}
      </div>

      {selectedTransaction && (
        <div
          className="dh-ov"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div className="dh-md" role="dialog" aria-modal="true" aria-label="Transaction Details">
            <header>
              <h2>Transaction details</h2>
              <button type="button" className="x" onClick={closeModal} aria-label="Close">
                ×
              </button>
            </header>
            <div className="bdy">
              <dl className="dl">
                <dt>Reference</dt>
                <dd>{selectedTransaction.reference}</dd>
                <dt>Type</dt>
                <dd>
                  <span className={selectedTransaction.type === "Credit" ? "bd ok" : "bd"}>
                    {selectedTransaction.type}
                  </span>
                </dd>
                <dt>Amount</dt>
                <dd>₦{Number(selectedTransaction.amount).toLocaleString()}</dd>
                <dt>Status</dt>
                <dd>
                  <span className={txStatusBadge(selectedTransaction.status)[1]}>
                    {txStatusBadge(selectedTransaction.status)[0]}
                  </span>
                </dd>
                <dt>Date</dt>
                <dd>{new Date(selectedTransaction.createdAt || selectedTransaction.date || 0).toLocaleString()}</dd>
                <dt>Description</dt>
                <dd>
                  {(selectedTransaction.description || "")
                    .replace(/_/g, " ")
                    .replace(/\b\w/g, (l: string) => l.toUpperCase()) || "Transaction"}
                </dd>
                {selectedTransaction.metadata?.fees !== undefined && (
                  <>
                    <dt>Fees</dt>
                    <dd>₦{selectedTransaction.metadata.fees}</dd>
                  </>
                )}
              </dl>
            </div>
            <footer>
              <button type="button" className="dh-btn p" onClick={closeModal}>
                Close
              </button>
            </footer>
          </div>
        </div>
      )}
    </>
  );
}
