import React, { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { getPayoutOptions, requestWithdrawal, cancelHeldWithdrawal, cashout, getCashoutPlans, getHeldPayouts } from "../../services/services";

const SYM = { NGN: "₦", USD: "$", GBP: "£", EUR: "€", GHS: "GH₵", KES: "KSh" };
const money = (v, c = "NGN") => (SYM[c] || c + " ") + Number(v || 0).toLocaleString("en-NG", { maximumFractionDigits: 2 });
const errMsg = (e, d) => e?.response?.data?.message || e?.message || d;

function Sheet({ title, onClose, children, footer }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="dh-sheet-bg" onClick={(e) => e.target === e.currentTarget && onClose()}
      style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.55)", zIndex: 1060, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div className="bg-body text-body" style={{ width: "100%", maxWidth: 520, maxHeight: "92vh", overflow: "auto", borderRadius: "16px 16px 0 0", paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="d-flex align-items-center justify-content-between px-3 py-3 text-white" style={{ background: "#c62828", borderRadius: "16px 16px 0 0" }}>
          <h2 className="h5 m-0">{title}</h2>
          <button type="button" className="btn btn-sm btn-outline-light" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="p-3">{children}</div>
        {footer && <div className="p-3 pt-0 d-flex gap-2 justify-content-end flex-wrap">{footer}</div>}
      </div>
    </div>
  );
}

/** Withdraw to a bank (or abroad), with the ID rule explained up front. */
export function WithdrawSheet({ open, onClose, balance, bankAccounts = [], onDone }) {
  const [opt, setOpt] = useState(null);
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("");
  const [accountId, setAccountId] = useState("");
  const [payee, setPayee] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    getPayoutOptions().then((r) => { const o = r.data?.data; setOpt(o); setCurrency(o?.local_currency && o.currencies.includes(o.local_currency) ? o.local_currency : o?.currencies?.[0] || "NGN"); }).catch((e) => toast.error(errMsg(e, "Couldn't load payout options.")));
    setAccountId((bankAccounts.find((b) => b.is_default) || bankAccounts[0] || {})._id || "");
  }, [open]);
  const amt = Number(amount) || 0;
  const foreign = currency && currency !== "NGN";
  const quote = useMemo(() => {
    if (!opt || !foreign || !amt) return null;
    const rate = opt.rates?.[currency]; if (!rate) return null;
    return Math.floor((amt / rate) * (1 - (opt.fx_fee_pct || 0) / 100) * 100) / 100;
  }, [opt, currency, amt, foreign]);
  if (!open) return null;
  const minWithdrawal = opt ? (opt.effective_minimum_withdrawal ?? opt.minimum_withdrawal) : 0;
  const submit = async () => {
    if (!opt) return;
    if (!(amt > 0)) return toast.error("Enter an amount.");
    if (amt > balance) return toast.error("That's more than your balance.");
    if (amt < minWithdrawal) return toast.error(`The minimum withdrawal is ${money(minWithdrawal)}. Use airtime, data, bills or credits for smaller amounts.`);
    if (foreign && !(/^\S+@\S+\.\S+$/.test(payee.trim()) || /^\d{10}$/.test(payee.trim()))) return toast.error("Enter a Payoneer or PayPal email, or a 10-digit domiciliary account number.");
    if (!foreign && !accountId) return toast.error("Add a bank account first.");
    setBusy(true);
    try {
      const r = await requestWithdrawal({ amount: amt, currency, ...(foreign ? { payee: payee.trim() } : { account_id: accountId }) });
      const d = r.data?.data || {};
      toast.success(d.held_for_kyc ? "Set aside. It's sent as soon as your ID is approved." : d.message || "Withdrawal requested.");
      onDone?.(d);
      onClose();
    } catch (e) { toast.error(errMsg(e, "The withdrawal didn't go through.")); }
    finally { setBusy(false); }
  };
  return (
    <Sheet title="Withdraw" onClose={onClose} footer={<>
      <button className="btn btn-outline-secondary" onClick={onClose}>Cancel</button>
      <button className="btn text-white fw-bold" style={{ background: "#c62828", minHeight: 44 }} disabled={busy || !opt} onClick={submit}>{busy ? "Sending…" : opt && !opt.kyc_approved ? "Request and verify ID" : "Withdraw"}</button>
    </>}>
      {!opt ? <p className="text-muted">Loading…</p> : <>
        <p className="text-muted mb-2">Balance <strong>{money(balance)}</strong>. Minimum {money(minWithdrawal)}.</p>
        {!opt.kyc_approved && <div className="alert alert-warning py-2 small"><strong>Verify your ID to get paid.</strong> You can request now; the money is set aside and sent as soon as your ID is approved.</div>}
        <div className="row g-2">
          <div className="col-7"><label className="form-label small" htmlFor="wd-amt">Amount (₦)</label><input id="wd-amt" className="form-control" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={String(opt.minimum_withdrawal)} /></div>
          <div className="col-5"><label className="form-label small" htmlFor="wd-cur">Receive in</label><select id="wd-cur" className="form-select" value={currency} onChange={(e) => setCurrency(e.target.value)}>{opt.currencies.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
        </div>
        {foreign ? (
          <div className="mt-2"><label className="form-label small" htmlFor="wd-payee">Payoneer or PayPal email, or domiciliary account number</label><input id="wd-payee" className="form-control" value={payee} onChange={(e) => setPayee(e.target.value)} />
            {quote !== null && <p className="small text-muted mt-2 mb-0">You receive about <strong>{money(quote, currency)}</strong> (1 {currency} = {money(opt.rates[currency])}, {opt.fx_fee_pct}% conversion fee). Finance fixes the exact amount when sending.</p>}</div>
        ) : (
          <div className="mt-2"><label className="form-label small" htmlFor="wd-bank">Bank account</label>{bankAccounts.length ? <select id="wd-bank" className="form-select" value={accountId} onChange={(e) => setAccountId(e.target.value)}>{bankAccounts.map((b) => <option key={b._id} value={b._id}>{b.bank_name} ••{String(b.account_number || "").slice(-4)} · {b.account_name}</option>)}</select> : <div className="alert alert-light border small mb-0">Add a bank account in Settings first.</div>}</div>
        )}
      </>}
    </Sheet>
  );
}

const OPTIONS = [["airtime", "📱 Airtime"], ["data", "📶 Data bundle"], ["electricity", "💡 Electricity"], ["tv", "📺 Cable TV"], ["credits", "📣 Campaign credits"]];
const NETWORKS = ["MTN", "Airtel", "Glo", "9mobile"];
const DISCOS = ["Ikeja Electric", "Eko Electric", "Abuja Electric", "Ibadan Electric", "Enugu Electric", "Port Harcourt Electric", "Kano Electric", "Kaduna Electric", "Jos Electric", "Benin Electric"];

/** Smaller amounts: airtime, data, bills, or credits for running your own campaign. */
export function CashoutSheet({ open, onClose, balance, onDone }) {
  const [opt, setOpt] = useState(null);
  const [kind, setKind] = useState("");
  const [f, setF] = useState({ provider: "MTN", phone: "", amount: "", plan: "", variation_code: "", meter: "", smartcard: "", package_code: "" });
  const [busy, setBusy] = useState(false);
  const [plans, setPlans] = useState<Array<{ code: string; name: string; amount: number }> | null>(null);
  // Data bundles and TV packages come with the provider's own prices.
  useEffect(() => {
    if (!open || !["data", "tv"].includes(kind)) { setPlans(null); return; }
    setPlans(null);
    getCashoutPlans(kind, f.provider)
      .then((r) => setPlans(Array.isArray(r.data?.data) ? r.data.data : []))
      .catch(() => setPlans([]));
  }, [open, kind, f.provider]);
  useEffect(() => { if (open) { setKind(""); getPayoutOptions().then((r) => setOpt(r.data?.data)).catch((e) => toast.error(errMsg(e, "Couldn't load options."))); } }, [open]);
  if (!open) return null;
  const selectKind = (k: string) => {
    const defaultProvider = k === "electricity" ? DISCOS[0] : k === "tv" ? "DStv" : "MTN";
    setKind(k);
    setF({ provider: defaultProvider, phone: "", amount: "", plan: "", variation_code: "", meter: "", smartcard: "", package_code: "" });
  };
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setF({ ...f, [k]: e.target.value, ...(k === "provider" ? { package_code: "" } : {}) });
  const chosen = (plans || []).find((x) => x.code === f.package_code);
  const submit = async () => {
    setBusy(true);
    try {
      const payload = {
        kind,
        ...f,
        variation_code: ["data", "tv"].includes(kind) ? (f.package_code || f.variation_code || f.plan) : undefined,
        amount: ["data", "tv"].includes(kind) ? undefined : Number(f.amount) || undefined,
      };
      const r = await cashout(payload);
      toast.success(r.data?.message || "Done.");
      onDone?.(); onClose();
    } catch (e) { toast.error(errMsg(e, "That didn't go through.")); }
    finally { setBusy(false); }
  };
  const avail = opt ? OPTIONS.filter(([k]) => opt.cashout?.[k]) : [];
  return (
    <Sheet title={kind ? OPTIONS.find((o) => o[0] === kind)[1] : "Use your earnings"} onClose={onClose} footer={kind && <>
      <button className="btn btn-outline-secondary" onClick={() => setKind("")}>Back</button>
      <button className="btn text-white fw-bold" style={{ background: "#c62828", minHeight: 44 }} disabled={busy} onClick={submit}>{busy ? "Paying…" : "Pay"}</button>
    </>}>
      {!opt ? <p className="text-muted">Loading…</p> : !opt.kyc_approved ? (
        <div className="alert alert-warning small mb-0"><strong>Verify your ID first.</strong> Money can't leave your wallet until your ID is approved.</div>
      ) : !kind ? (<>
        <p className="text-muted">Balance <strong>{money(balance)}</strong>. These start from {money(opt.minimum_spend)}.</p>
        <div className="d-grid gap-2">{avail.map(([k, l]) => <button key={k} className="btn btn-outline-secondary text-start py-3" onClick={() => selectKind(k)}>{l}</button>)}</div>
        {avail.length < OPTIONS.length && <p className="small text-muted mt-2 mb-0">Airtime, data and bills are coming soon.</p>}
      </>) : (<>
        {["airtime", "data"].includes(kind) && <><label className="form-label small" htmlFor="co-net">Network</label><select id="co-net" className="form-select mb-2" value={f.provider} onChange={set("provider")}>{NETWORKS.map((n) => <option key={n}>{n}</option>)}</select>
          <label className="form-label small" htmlFor="co-ph">Phone number</label><input id="co-ph" className="form-control mb-2" inputMode="tel" value={f.phone} onChange={set("phone")} placeholder="0803 555 0123" /></>}
        {kind === "data" && <>
          <label className="form-label small" htmlFor="co-plan">Bundle</label>
          {plans === null ? (
            <p className="small text-muted">Loading the provider&apos;s prices…</p>
          ) : !plans.length ? (
            <p className="small text-muted">No bundles available right now. Try again later.</p>
          ) : (
            <select id="co-plan" className="form-select mb-2" value={f.package_code} onChange={set("package_code")}>
              <option value="">Choose a bundle</option>
              {plans.map((x) => <option key={x.code} value={x.code}>{x.name} · {money(x.amount)}</option>)}
            </select>
          )}
          {chosen && <p className="small mb-2">You pay <b>{money(chosen.amount)}</b>, the provider&apos;s price.</p>}
        </>}
        {kind === "electricity" && <><label className="form-label small" htmlFor="co-dc">Electricity company</label><select id="co-dc" className="form-select mb-2" value={f.provider} onChange={set("provider")}>{DISCOS.map((n) => <option key={n}>{n}</option>)}</select>
          <label className="form-label small" htmlFor="co-m">Prepaid meter number</label><input id="co-m" className="form-control mb-2" inputMode="numeric" value={f.meter} onChange={set("meter")} />
          <label className="form-label small" htmlFor="co-ph2">Phone for the token SMS</label><input id="co-ph2" className="form-control mb-2" inputMode="tel" value={f.phone} onChange={set("phone")} /></>}
        {kind === "tv" && <><label className="form-label small" htmlFor="co-tv">Provider</label><select id="co-tv" className="form-select mb-2" value={f.provider} onChange={set("provider")}>{["DStv", "GOtv", "StarTimes"].map((n) => <option key={n}>{n}</option>)}</select>
          <label className="form-label small" htmlFor="co-sc">Smartcard or IUC number</label><input id="co-sc" className="form-control mb-2" inputMode="numeric" value={f.smartcard} onChange={set("smartcard")} />
          <label className="form-label small" htmlFor="co-tv-ph">Phone number</label><input id="co-tv-ph" className="form-control mb-2" inputMode="tel" value={f.phone} onChange={set("phone")} placeholder="0803 555 0123" />
          <label className="form-label small" htmlFor="co-plan">Package</label>
          {plans === null ? (
            <p className="small text-muted">Loading the provider&apos;s prices…</p>
          ) : !plans.length ? (
            <p className="small text-muted">No packages available right now. Try again later.</p>
          ) : (
            <select id="co-plan" className="form-select mb-2" value={f.package_code} onChange={set("package_code")}>
              <option value="">Choose a package</option>
              {plans.map((x) => <option key={x.code} value={x.code}>{x.name} · {money(x.amount)}</option>)}
            </select>
          )}
          {chosen && <p className="small mb-2">You pay <b>{money(chosen.amount)}</b>, the provider&apos;s price.</p>}</>}
        {kind === "credits" && <p className="small text-muted">Moves earnings into the employer account that uses your email, so you can run your own campaign. Credits can&apos;t be turned back into cash.</p>}
        {!["data", "tv"].includes(kind) && <><label className="form-label small" htmlFor="co-a">Amount (₦)</label><input id="co-a" className="form-control" inputMode="decimal" value={f.amount} onChange={set("amount")} placeholder={String(opt.minimum_spend)} /></>}
      </>)}
    </Sheet>
  );
}

/** Withdrawals waiting for the ID check, with a way to cancel. */
export function HeldWithdrawals({ transactions = [], onChanged, onVerify }) {
  const held = transactions.filter((t) => t.status === "held_kyc");
  if (!held.length) return null;
  const cancel = async (id) => {
    try { await cancelHeldWithdrawal(id); toast.success("Cancelled. The money is back in your wallet."); onChanged?.(); }
    catch (e) { toast.error(errMsg(e, "Couldn't cancel.")); }
  };
  return (
    <div className="alert alert-warning">
      <strong>{held.length === 1 ? "A withdrawal is" : `${held.length} withdrawals are`} waiting for your ID check.</strong>
      {held.map((t) => (
        <div key={t._id} className="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-2 small">
          <span>{money(t.amount)}{t.metadata?.currency && t.metadata.currency !== "NGN" ? ` → about ${money(t.metadata.payout_amount, t.metadata.currency)}` : ""}</span>
          <span className="d-flex gap-2"><button className="btn btn-sm text-white" style={{ background: "#c62828" }} onClick={onVerify}>Verify my ID</button><button className="btn btn-sm btn-outline-secondary" onClick={() => cancel(t._id)}>Cancel</button></span>
        </div>
      ))}
    </div>
  );
}

interface HeldPayoutData {
  total?: number;
  items?: Array<{ release_at?: string }>;
}

/** Pay for a new worker's first approved tasks waits a couple of days (a safety check), then lands by itself. */
export function HeldEarnings() {
  const [d, setD] = useState<HeldPayoutData | null>(null);
  useEffect(() => {
    getHeldPayouts()
      .then((r) => setD((r.data?.data as HeldPayoutData) || null))
      .catch(() => setD(null));
  }, []);
  if (!d || !(Number(d.total) > 0)) return null;
  const next = (d.items || []).map((x) => x.release_at).filter((x): x is string => Boolean(x)).sort()[0];
  return (
    <div className="alert alert-info small d-flex gap-2 align-items-start" role="status" data-held-earnings="1">
      <i className="bi bi-hourglass-split" aria-hidden="true"></i>
      <div>
        <strong>{money(d.total)} on its way.</strong> Your first few approved tasks are paid after a short safety check
        {next ? `; the next lands on ${new Date(next).toLocaleDateString("en-NG", { day: "numeric", month: "short" })}` : ""}.
        You don&apos;t need to do anything.
      </div>
    </div>
  );
}
