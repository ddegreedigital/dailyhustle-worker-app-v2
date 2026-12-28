import { useEffect, useState } from "react";
import { useTheme } from "../../hooks/useThemeContext";
import { useAppData } from "../../hooks/AppDataContext";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { getTransactions } from "../../services/services";
import { DATE_PRESETS, inDateRange, useViewMode } from "../../utils/listView";
import { ListView, ViewSwitch } from "../../components/common/ListTools";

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

export default function Transactions() {
  const { theme } = useTheme();
  const { recordTaskHistory } = useAppData();
  const navigate = useNavigate();

  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [metadata, setMetadata] = useState<TransactionMeta>({});
  const [filter, setFilter] = useState("all");
  const [selectedTransaction, setSelectedTransaction] = useState<TransactionItem | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [sortBy, setSortBy] = useState<"new" | "old" | "big">("new");
  const [view, setView] = useViewMode("worker.transactions");
  const itemsPerPage = 10;

  const isDark = theme === "dark";
  const cardBg = isDark ? "#1c1c1e" : "#fff";
  const containerBg = isDark ? "#121212" : "#f8f9fa";
  const textColor = isDark ? "#f8f9fa" : "#212529";
  const muted = isDark ? "#adb5bd" : "#5f6670";
  const primary = "var(--dh-red)";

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

  const sortCmp = {
    new: (a: TransactionItem, b: TransactionItem) =>
      new Date(b.date || b.createdAt || 0).getTime() -
      new Date(a.date || a.createdAt || 0).getTime(),
    old: (a: TransactionItem, b: TransactionItem) =>
      new Date(a.date || a.createdAt || 0).getTime() -
      new Date(b.date || b.createdAt || 0).getTime(),
    big: (a: TransactionItem, b: TransactionItem) => Number(b.amount || 0) - Number(a.amount || 0),
  }[sortBy];

  const filteredTransactions = transactions
    .filter(
      (t) =>
        (filter === "all" || String(t.type || "").toLowerCase() === filter.toLowerCase()) &&
        inDateRange(t.date || t.createdAt, dateFilter)
    )
    .sort(sortCmp);

  const getTypeColor = (type?: string) => (type === "Credit" ? primary : "#5f6670");

  const openModal = (tx: TransactionItem) => {
    setSelectedTransaction(tx);
    recordTaskHistory("transactions", "opened_details", `Viewed transaction ${tx.reference || ""}`);
  };

  const closeModal = () => setSelectedTransaction(null);

  if (loading) {
    return (
      <div
        className="d-flex justify-content-center align-items-center min-vh-100"
        style={{ backgroundColor: containerBg, color: textColor }}
      >
        <div className="spinner-border" style={{ color: primary }} role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    );
  }

  if (!transactions?.length && !search) {
    return (
      <div
        className="d-flex flex-column justify-content-center align-items-center text-center min-vh-100 p-4"
        style={{ backgroundColor: containerBg, color: textColor }}
      >
        <i className="bi bi-inbox fs-1 mb-3" style={{ color: muted }}></i>
        <h1 className="h4">No transactions yet</h1>
        <small style={{ color: muted }}>Complete tasks to start tracking earnings.</small>
      </div>
    );
  }

  const totalPages = metadata.pages || 1;

  return (
    <>
      <div
        className="container-fluid p-4 min-vh-100"
        style={{ backgroundColor: containerBg, color: textColor }}
      >
        {/* Header */}
        <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
          <div>
            <h1 className="h2 fw-bold mb-1" style={{ color: primary }}>
              <i className="bi bi-list-ul me-2" aria-hidden="true"></i>Transactions
            </h1>
            <small style={{ color: muted }}>
              Page {metadata.page || 1}/{totalPages} • {metadata.total || 0} total
            </small>
          </div>
          <button
            className="btn btn-outline-light rounded-pill"
            onClick={() => navigate("/dashboard/wallet")}
            style={{ borderColor: primary, color: textColor }}
          >
            <i className="bi bi-arrow-left me-2"></i>Back to Wallet
          </button>
        </div>

        {/* Search, Filter, Date & Sort */}
        <div className="row g-2 mb-3 align-items-center">
          <div className="col-12 col-md-4">
            <input
              type="text"
              className="form-control rounded-pill"
              placeholder="Search transactions..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                backgroundColor: cardBg,
                border: `1px solid ${isDark ? "#444" : "#ddd"}`,
                color: textColor,
              }}
            />
          </div>
          <div className="col-12 col-md-8 d-flex flex-wrap gap-2">
            {["all", "Credit", "Debit"].map((type) => (
              <button
                key={type}
                onClick={() => setFilter(type)}
                className="btn rounded-pill px-3 fw-semibold"
                style={{
                  border: `1px solid ${primary}`,
                  color: filter === type ? "#fff" : textColor,
                  backgroundColor: filter === type ? primary : "transparent",
                }}
              >
                {type === "all" ? "All" : type === "Credit" ? "Money in" : "Money out"}
              </button>
            ))}
          </div>
          <div className="col-6 col-md-3">
            <select
              aria-label="Date"
              className="form-select rounded-pill"
              style={{
                backgroundColor: cardBg,
                color: textColor,
                border: `1px solid ${isDark ? "#444" : "#ddd"}`,
                minHeight: 40,
              }}
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            >
              {DATE_PRESETS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div className="col-6 col-md-3">
            <select
              aria-label="Sort"
              className="form-select rounded-pill"
              style={{
                backgroundColor: cardBg,
                color: textColor,
                border: `1px solid ${isDark ? "#444" : "#ddd"}`,
                minHeight: 40,
              }}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "new" | "old" | "big")}
            >
              <option value="new">Newest first</option>
              <option value="old">Oldest first</option>
              <option value="big">Largest amount</option>
            </select>
          </div>
          {(filter !== "all" || dateFilter || search) && (
            <div className="col-12 small" style={{ color: muted }}>
              {filteredTransactions.length} shown on this page ·{" "}
              <button
                type="button"
                className="btn btn-link btn-sm p-0"
                onClick={() => {
                  setFilter("all");
                  setDateFilter("");
                  setSearch("");
                }}
              >
                Clear filters
              </button>
            </div>
          )}
        </div>

        <div className="d-flex justify-content-end mb-2">
          <ViewSwitch view={view} setView={setView} />
        </div>

        {/* Data Table / Grid */}
        <div className="rounded-4 shadow-sm overflow-hidden" style={{ backgroundColor: cardBg }}>
          <ListView view={view}>
            <div className="table-responsive">
              <table className="table table-hover mb-0">
                <thead style={{ backgroundColor: isDark ? "#2a2a2d" : "#f8f9fa" }}>
                  <tr>
                    {["Reference", "Date", "Type", "Amount", "Description", "Status"].map((h, i) => (
                      <th key={i} style={{ border: "none", color: textColor }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredTransactions.map((t) => (
                    <tr key={t._id} style={{ cursor: "pointer" }} onClick={() => openModal(t)}>
                      <td style={{ color: primary, border: "none" }}>
                        {(t.reference || "").slice(-8) || "—"}
                      </td>
                      <td style={{ color: muted, border: "none" }}>
                        {new Date(t.createdAt || t.date || 0).toLocaleDateString()}
                      </td>
                      <td style={{ border: "none" }}>
                        <span
                          className="badge rounded-pill"
                          style={{
                            backgroundColor: getTypeColor(t.type),
                            color: "#fff",
                          }}
                        >
                          {t.type}
                        </span>
                      </td>
                      <td
                        style={{
                          border: "none",
                          color: t.type === "Credit" ? "#146c43" : "#dc3545",
                          fontWeight: "bold",
                        }}
                      >
                        {t.type === "Credit" ? "+" : "-"}₦{Number(t.amount || 0).toLocaleString()}
                      </td>
                      <td style={{ border: "none", color: textColor }}>
                        {(t.description || "")
                          .replace(/_/g, " ")
                          .replace(/\b\w/g, (l) => l.toUpperCase()) || "Transaction"}
                      </td>
                      <td style={{ border: "none", color: textColor, whiteSpace: "nowrap" }}>
                        {t.status === "failed"
                          ? "Failed, money returned"
                          : t.status === "held_kyc"
                            ? "Held: finish your ID check"
                            : t.status === "pending"
                              ? "In progress"
                              : t.status === "success"
                                ? "Done"
                                : t.status || ""}
                        {t.description === "wallet_withdrawal" && t.status === "failed" && (
                          <div>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger mt-1"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate("/dashboard/wallet");
                              }}
                            >
                              Check bank details and withdraw again
                            </button>
                          </div>
                        )}
                        {t.status === "held_kyc" && (
                          <div>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger mt-1"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate("/dashboard/settings");
                              }}
                            >
                              Finish ID check
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ListView>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="d-flex justify-content-center align-items-center gap-2 mt-4">
            <button
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className="btn rounded-pill px-3"
              style={{
                backgroundColor: "transparent",
                color: textColor,
                border: `1px solid ${primary}`,
                opacity: currentPage === 1 ? 0.5 : 1,
              }}
            >
              Previous
            </button>

            <span style={{ color: textColor, margin: "0 15px" }}>
              {currentPage} of {totalPages}
            </span>

            <button
              onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
              className="btn rounded-pill px-3"
              style={{
                backgroundColor: "transparent",
                color: textColor,
                border: `1px solid ${primary}`,
                opacity: currentPage === totalPages ? 0.5 : 1,
              }}
            >
              Next
            </button>
          </div>
        )}
      </div>

      {/* Transaction Modal */}
      {selectedTransaction && (
        <div
          className="modal fade show d-block"
          style={{
            position: "fixed",
            top: 0,
            background: "rgba(0,0,0,0.6)",
            width: "100%",
            height: "100%",
            zIndex: 1055,
          }}
          onClick={closeModal}
        >
          <div
            className="modal-dialog modal-dialog-centered"
            style={{ maxWidth: 500 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="modal-content rounded-4 shadow"
              style={{ backgroundColor: cardBg, color: textColor }}
            >
              <div className="modal-header border-0" style={{ backgroundColor: primary }}>
                <h5 className="text-white m-0">Transaction Details</h5>
                <button className="btn-close btn-close-white" onClick={closeModal} />
              </div>
              <div className="modal-body">
                <p>
                  <strong>Reference:</strong> {selectedTransaction.reference}
                </p>
                <p>
                  <strong>Type:</strong> {selectedTransaction.type}
                </p>
                <p>
                  <strong>Amount:</strong> ₦{Number(selectedTransaction.amount || 0).toLocaleString()}
                </p>
                <p>
                  <strong>Status:</strong>{" "}
                  <span
                    className={`badge ms-2 ${
                      selectedTransaction.status === "success" ? "bg-success" : "bg-warning"
                    }`}
                  >
                    {selectedTransaction.status}
                  </span>
                </p>
                <p>
                  <strong>Date:</strong>{" "}
                  {new Date(selectedTransaction.createdAt || selectedTransaction.date || 0).toLocaleString()}
                </p>
                <p>
                  <strong>Description:</strong>{" "}
                  {(selectedTransaction.description || "")
                    .replace(/_/g, " ")
                    .replace(/\b\w/g, (l) => l.toUpperCase()) || "Transaction"}
                </p>
                {selectedTransaction.metadata?.fees !== undefined && (
                  <p>
                    <strong>Fees:</strong> ₦{selectedTransaction.metadata.fees}
                  </p>
                )}
              </div>
              <div className="modal-footer border-0">
                <button className="btn btn-outline-secondary rounded-pill px-4" onClick={closeModal}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
