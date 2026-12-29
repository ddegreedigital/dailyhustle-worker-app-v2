import ChangePassword from "../../components/ChangePassword";
import { ask } from "../../utils/dialog";
import React, { useState, useRef, useEffect, useMemo } from "react";
import { useTheme } from "../../hooks/useThemeContext";
import { useAppData } from "../../hooks/AppDataContext";
import { toast } from "react-toastify";
import { ask } from "../../utils/dialog";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  uploadImage,
  updateUser,
  getBanks,
  getBankAccounts,
  verifyAccount,
  saveBankInfo,
  removeAccount,
} from "../../services/services";
import VerificationModal from "../../components/Modal/VerificationModal";
import KycFormContent from "../../components/KycFormContent";
import AlertsCard from "../../components/AlertsCard";
import MyDataPanel from "../../components/MyDataPanel";
import PoliticalConsent from "../../components/PoliticalConsent";

const ini = (s: string) =>
  String(s || "W")
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "W";

export default function Settings() {
  const { theme, toggleTheme } = useTheme();
  const {
    userData,
    updateUserData,
    refetchUserData,
    addNotification,
    recordTaskHistory,
    logout: appLogout,
  } = useAppData();
  const navigate = useNavigate();

  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(() => {
    const urlTab = searchParams.get("tab");
    return urlTab || localStorage.getItem("settingsActiveTab") || "profile";
  });
  const [loading, setLoading] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState(userData?.photo || "");
  const [showVerificationModal, setShowVerificationModal] = useState(false);
  const [showKycForm, setShowKycForm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previousBlobUrl = useRef<string | null>(null);
  const isDark = theme === "dark";

  const {
    username = "",
    phone = "",
    notificationsEnabled = true,
    photo = "",
    first_name = "",
    last_name = "",
    email = "",
    country = "Nigeria",
  } = (userData || {}) as Record<string, any>;

  const fullName = [first_name, last_name].filter(Boolean).join(" ") || username || "Worker";

  const kycVerified = useMemo(
    () => userData?.kyc?.is_approved === true,
    [userData?.kyc?.is_approved]
  );

  const kycSubmitted = useMemo(
    () => userData?.kyc?.status === "submitted",
    [userData?.kyc?.status]
  );

  // Exact prototype tab order (WV.settings)
  const tabs = [
    { id: "profile", title: "Profile" },
    { id: "payments", title: "Bank accounts" },
    { id: "verification", title: "KYC verification" },
    { id: "security", title: "Security" },
    { id: "notifications", title: "Notifications & data" },
  ];

  useEffect(() => {
    const urlTab = searchParams.get("tab");
    if (urlTab && urlTab !== activeTab) {
      setActiveTab(urlTab);
      localStorage.setItem("settingsActiveTab", urlTab);
    }
  }, [searchParams]);

  useEffect(() => {
    return () => {
      if (previousBlobUrl.current) {
        URL.revokeObjectURL(previousBlobUrl.current);
        previousBlobUrl.current = null;
      }
    };
  }, []);

  const handleAvatarClick = () => fileInputRef.current?.click();

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      toast.error("No image selected");
      return;
    }

    setUploadingAvatar(true);

    if (previousBlobUrl.current) {
      URL.revokeObjectURL(previousBlobUrl.current);
    }

    const previewUrl = URL.createObjectURL(file);
    setAvatarPreview(previewUrl);
    previousBlobUrl.current = previewUrl;

    try {
      const { data } = await uploadImage(file);
      const imageUrl = data?.data[0]?.src;
      if (!imageUrl) throw new Error("No image URL returned from server.");

      await updateUser({ photo: imageUrl });
      setAvatarPreview(imageUrl);
      await refetchUserData();
      toast.success("Profile picture updated!");
      addNotification({
        title: "Avatar Updated",
        message: "Your profile picture has been changed.",
        type: "success",
        category: "profile",
      });
      if (typeof recordTaskHistory === "function") {
        recordTaskHistory("avatar", "updated", "User changed profile picture");
      }
      if (previousBlobUrl.current) {
        URL.revokeObjectURL(previousBlobUrl.current);
        previousBlobUrl.current = null;
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error.message || "Upload failed");
      setAvatarPreview(photo);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await updateUser({ first_name: editFirstName, last_name: editLastName });
      await refetchUserData();
      toast.success("Profile saved!");
      addNotification({
        title: "Profile Saved",
        message: "Your details have been updated.",
        type: "success",
        category: "profile",
      });
      if (typeof recordTaskHistory === "function") {
        recordTaskHistory("profile", "updated", `Saved: ${editFirstName} ${editLastName}`);
      }
    } catch {
      toast.error("Save failed");
    } finally {
      setLoading(false);
    }
  };

  const toggleNotifications = () => {
    const newValue = !notificationsEnabled;
    updateUserData({ notificationsEnabled: newValue });
    toast.success(newValue ? "Notifications enabled" : "Notifications disabled");
    addNotification({
      title: newValue ? "Alerts On" : "Alerts Off",
      message: newValue ? "You’ll get updates" : "All alerts muted",
      type: newValue ? "info" : "warning",
      category: "notifications",
    });
  };

  const logout = async () => {
    if (await ask("Logout from Daily Hustle?")) {
      if (typeof recordTaskHistory === "function") {
        recordTaskHistory("session", "logout", "User logged out");
      }
      await appLogout();
      navigate("/");
    }
  };

  const [editFirstName, setEditFirstName] = useState(first_name);
  const [editLastName, setEditLastName] = useState(last_name);

  useEffect(() => {
    setEditFirstName(first_name);
    setEditLastName(last_name);
  }, [first_name, last_name]);

  const [banks, setBanks] = useState<any[]>([]);
  const [loadingBanks, setLoadingBanks] = useState(false);
  const [bankDetails, setBankDetails] = useState({
    bankName: "",
    bankCode: "",
    accountNumber: "",
    accountName: "",
  });
  const [savingBankDetails, setSavingBankDetails] = useState(false);
  const [verifyingAccount, setVerifyingAccount] = useState(false);
  const [bankAccounts, setBankAccounts] = useState<any[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [removingAccountId, setRemovingAccountId] = useState<any>(null);
  const [removePassword, setRemovePassword] = useState("");
  const [showPw, setShowPw] = useState(false);

  useEffect(() => {
    if (activeTab === "payments") {
      fetchBanks();
      loadExistingBankAccounts();
    }
  }, [activeTab]);

  const loadExistingBankAccounts = async () => {
    try {
      const response = await getBankAccounts();
      const accounts = response.data?.data || response.data || [];
      setBankAccounts(Array.isArray(accounts) ? accounts : []);
    } catch {
      setBankAccounts(Array.isArray(userData?.bank_accounts) ? userData.bank_accounts : []);
    }
  };

  const resetBankForm = () => {
    setBankDetails({ bankName: "", bankCode: "", accountNumber: "", accountName: "" });
  };

  const handleRemoveAccount = async (accountId: any) => {
    if (bankAccounts.length <= 1) {
      toast.error("You must have at least one payment account");
      return;
    }
    if (!removePassword) {
      toast.error("Please enter your password to remove this account");
      return;
    }
    try {
      await removeAccount({ accountId, password: removePassword });
      setRemovingAccountId(null);
      setRemovePassword("");
      toast.success("Bank account removed successfully");
      await loadExistingBankAccounts();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || "Failed to remove account");
    }
  };

  const fetchBanks = async () => {
    setLoadingBanks(true);
    try {
      const { data } = await getBanks();
      setBanks(Array.isArray(data) ? data : data?.data || []);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || "Failed to load banks", {
        toastId: "banks-load-err",
      });
    } finally {
      setLoadingBanks(false);
    }
  };

  const handleBankDetailsChange = (field: string, value: string) => {
    setBankDetails((prev) => ({ ...prev, [field]: value }));
    if (field === "accountNumber" && value.length >= 10 && bankDetails.bankCode) {
      verifyAccountNumber(value, bankDetails.bankCode);
    }
  };

  const handleBankChange = (bankName: string, bankCode: string) => {
    setBankDetails((prev) => ({ ...prev, bankName, bankCode, accountName: "" }));
    if (bankDetails.accountNumber.length >= 10) {
      verifyAccountNumber(bankDetails.accountNumber, bankCode);
    }
  };

  const verifyAccountNumber = async (accountNumber: string, bankCode: string) => {
    if (!accountNumber || !bankCode) return;
    setVerifyingAccount(true);
    try {
      const response = await verifyAccount({ account_number: accountNumber, bank_code: bankCode });
      const accountName = response?.data?.account_name || response?.data?.data?.account_name || "";
      setBankDetails((prev) => ({ ...prev, accountName }));
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Could not verify account number");
      setBankDetails((prev) => ({ ...prev, accountName: "" }));
    } finally {
      setVerifyingAccount(false);
    }
  };

  const handleSaveBankDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankDetails.bankName || !bankDetails.accountNumber || !bankDetails.accountName || !bankDetails.bankCode) {
      toast.error("Please fill in all bank details");
      return;
    }
    setSavingBankDetails(true);
    try {
      await saveBankInfo({
        bank_name: bankDetails.bankName,
        account_number: bankDetails.accountNumber,
        account_name: bankDetails.accountName,
        bank_code: bankDetails.bankCode,
      });
      toast.success("Bank details saved successfully!");
      addNotification({
        title: "Bank Details Updated",
        message: "Your payment information has been saved.",
        type: "success",
        category: "payments",
      });
      setShowAddForm(false);
      resetBankForm();
      await refetchUserData();
      await loadExistingBankAccounts();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Failed to save bank details");
    } finally {
      setSavingBankDetails(false);
    }
  };

  return (
    <div>
      {/* Exact prototype header */}
      <div className="ph">
        <div>
          <h1>Settings</h1>
          <p>Manage your DailyHustle account.</p>
        </div>
        <button type="button" onClick={toggleTheme} className="dh-btn s">
          <i className={`bi bi-${isDark ? "sun" : "moon"}`} aria-hidden="true" />
          {isDark ? "Light mode" : "Dark mode"}
        </button>
      </div>

      {/* Tabs right under .ph — exact prototype WV.settings layout */}
      <div className="dh-tabs" role="tablist" aria-label="Settings sections">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={activeTab === tab.id}
            onClick={() => {
              setActiveTab(tab.id);
              localStorage.setItem("settingsActiveTab", tab.id);
            }}
          >
            {tab.title}
          </button>
        ))}
      </div>

      {/* Profile */}
      {activeTab === "profile" && (
        <div className="dh-card">
          <h2>Basic information</h2>
          <div className="dh-row" style={{ marginBottom: 16 }}>
            <div style={{ position: "relative" }}>
              {avatarPreview || photo ? (
                <img
                  src={avatarPreview || photo}
                  alt={fullName}
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: "50%",
                    objectFit: "cover",
                    border: "2px solid var(--act)",
                  }}
                />
              ) : (
                <div className="av rd" style={{ width: 56, height: 56, fontSize: 18 }}>
                  {ini(fullName)}
                </div>
              )}
            </div>
            <div style={{ flex: 1, minWidth: 160 }}>
              <b>{fullName}</b>
              <div className="dh-sm dh-mute">
                @{username} · {country}
              </div>
            </div>
            <button
              type="button"
              className="dh-btn s"
              onClick={handleAvatarClick}
              disabled={uploadingAvatar}
            >
              {uploadingAvatar ? "Uploading..." : "Change photo"}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarChange}
              style={{ display: "none" }}
            />
          </div>

          <form onSubmit={handleSaveProfile}>
            <div className="dh-grid g2" style={{ gap: "0 14px" }}>
              <div className="dh-field">
                <label htmlFor="pf1">First name</label>
                <input
                  id="pf1"
                  type="text"
                  className="dh-inp"
                  value={editFirstName}
                  onChange={(e) => setEditFirstName(e.target.value)}
                />
              </div>
              <div className="dh-field">
                <label htmlFor="pf2">Last name</label>
                <input
                  id="pf2"
                  type="text"
                  className="dh-inp"
                  value={editLastName}
                  onChange={(e) => setEditLastName(e.target.value)}
                />
              </div>
              <div className="dh-field">
                <label>Email address</label>
                <input
                  type="email"
                  className="dh-inp"
                  value={email}
                  disabled
                  style={{ background: "var(--surf2)" }}
                />
              </div>
              <div className="dh-field">
                <label>Phone number</label>
                <input
                  type="tel"
                  className="dh-inp"
                  value={phone}
                  disabled
                  style={{ background: "var(--surf2)" }}
                />
              </div>
              <div className="dh-field">
                <label>Username</label>
                <input
                  type="text"
                  className="dh-inp"
                  value={username}
                  disabled
                  style={{ background: "var(--surf2)" }}
                />
              </div>
              <div className="dh-field">
                <label>Country</label>
                <input
                  type="text"
                  className="dh-inp"
                  value={country}
                  disabled
                  style={{ background: "var(--surf2)" }}
                />
              </div>
            </div>

            <button type="submit" disabled={loading} className="dh-btn p">
              {loading ? "Saving..." : "Save changes"}
            </button>
          </form>
        </div>
      )}

      {/* Bank accounts */}
      {activeTab === "payments" && (
        <div className="dh-card">
          <div className="dh-row" style={{ justifyContent: "space-between", marginBottom: 6 }}>
            <h2 style={{ margin: 0, border: 0, padding: 0 }}>Bank details for payments</h2>
            <button
              type="button"
              onClick={() => {
                setShowAddForm(true);
                resetBankForm();
              }}
              className="dh-btn p s"
            >
              Add bank account
            </button>
          </div>
          <p className="dh-sm dh-mute" style={{ marginBottom: 12 }}>
            Manage the accounts you get paid into. Names are checked with the bank before saving.
          </p>

          {bankAccounts.length > 0 ? (
            <div className="dh-list" style={{ marginBottom: showAddForm ? 16 : 0 }}>
              {bankAccounts.map((account, index) => {
                const accountId = account._id || account.id || index;
                return (
                  <div key={accountId}>
                    <div className="av">{ini(account.bank_name)}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <b>{account.bank_name}</b>{" "}
                      {(account.is_default ?? account.is_primary) && (
                        <span className="bd ok">Primary</span>
                      )}
                      <div className="dh-sm dh-mute">
                        Account ••{String(account.account_number || "").slice(-4)} · {account.account_name}
                      </div>
                    </div>
                    {bankAccounts.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setRemovingAccountId(accountId)}
                        className="dh-btn s no"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="dh-empty">No bank account found. Add one to withdraw.</div>
          )}

          {showAddForm && (
            <form
              onSubmit={handleSaveBankDetails}
              style={{
                borderTop: "1px solid var(--line)",
                paddingTop: 16,
                marginTop: 8,
              }}
            >
              <h3 style={{ marginBottom: 12 }}>Add new bank account</h3>
              <div className="dh-grid g2" style={{ gap: "0 14px" }}>
                <div className="dh-field">
                  <label>Bank name</label>
                  <select
                    className="dh-inp"
                    value={bankDetails.bankName}
                    onChange={(e) => {
                      const selectedBank = banks.find((b) => b.name === e.target.value);
                      if (selectedBank) handleBankChange(selectedBank.name, selectedBank.code);
                    }}
                    disabled={loadingBanks}
                  >
                    <option value="">
                      {loadingBanks ? "Loading banks..." : "Select your bank"}
                    </option>
                    {Array.isArray(banks) &&
                      banks.map((bank) => (
                        <option key={bank.id} value={bank.name}>
                          {bank.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="dh-field">
                  <label>Account number</label>
                  <div style={{ position: "relative" }}>
                    <input
                      type="text"
                      className="dh-inp"
                      placeholder="10-digit account number"
                      value={bankDetails.accountNumber}
                      onChange={(e) => handleBankDetailsChange("accountNumber", e.target.value)}
                    />
                    {verifyingAccount && (
                      <span
                        className="spinner-border spinner-border-sm"
                        style={{ position: "absolute", right: 12, top: 12 }}
                        role="status"
                      />
                    )}
                  </div>
                </div>
              </div>
              <div className="dh-field">
                <label>Account name</label>
                <input
                  type="text"
                  className="dh-inp"
                  placeholder="Account name appears after verification"
                  value={bankDetails.accountName}
                  readOnly
                  style={{ background: "var(--surf2)" }}
                />
              </div>
              <div className="dh-row">
                <button type="submit" disabled={savingBankDetails} className="dh-btn p">
                  {savingBankDetails ? "Saving..." : "Save bank details"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddForm(false);
                    resetBankForm();
                  }}
                  className="dh-btn"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* KYC verification */}
      {activeTab === "verification" && (
        <div className="dh-card" style={{ maxWidth: 720 }}>
          <h2>Identity verification</h2>
          {kycVerified ? (
            <div className="note ok">
              <span className="bd ok" style={{ marginInlineEnd: 8 }}>Verified</span>
              Your identity has been verified. You can withdraw to your bank account.
            </div>
          ) : kycSubmitted ? (
            <div className="note warn">
              <span className="bd wa" style={{ marginInlineEnd: 8 }}>Under review</span>
              Your KYC documents have been submitted and are currently under review. We will notify you when they are checked.
            </div>
          ) : (
            <>
              <div className="note">
                <b>Privacy notice.</b> Complete KYC verification to confirm it is you before paying money out and to unlock all platform features.
              </div>
              <button
                type="button"
                className="dh-btn p"
                onClick={() => setShowKycForm(true)}
              >
                Complete KYC
              </button>
            </>
          )}
        </div>
      )}

      {/* Security */}
      {activeTab === "security" && (
        <div className="dh-card" style={{ maxWidth: 640 }}>
          <h2>Change password</h2>
          <p className="dh-sm dh-mute">Update your account password securely.</p>
          <div className="dh-row" style={{ marginBottom: showPw ? 14 : 0 }}>
            <button type="button" className="dh-btn p" onClick={() => setShowPw((v) => !v)}>
              {showPw ? "Hide password form" : "Change password"}
            </button>
            <button type="button" className="dh-btn no" onClick={logout}>
              Log out
            </button>
          </div>
          {showPw && <ChangePassword />}
        </div>
      )}

      {/* Notifications, consent & data rights */}
      {activeTab === "notifications" && (
        <div style={{ display: "grid", gap: 14 }}>
          <div className="dh-card">
            <h2>Alerts</h2>
            <div className="dh-row" style={{ justifyContent: "space-between", marginBottom: 14 }}>
              <div>
                <b>Push notifications</b>
                <div className="dh-sm dh-mute">
                  In-app notifications for new tasks, approvals and payouts.
                </div>
              </div>
              <div className="form-check form-switch m-0">
                <input
                  className="form-check-input"
                  type="checkbox"
                  checked={notificationsEnabled}
                  onChange={toggleNotifications}
                  style={{ width: 44, height: 24, cursor: "pointer" }}
                  aria-label="Push notifications"
                />
              </div>
            </div>
            <AlertsCard compact text="Turn on alerts for new tasks, approvals and payments on this phone." />
          </div>
          <PoliticalConsent />
          <div className="dh-card">
            <h2>Your data</h2>
            <MyDataPanel />
          </div>
        </div>
      )}

      {/* Remove Account Modal */}
      {removingAccountId !== null && (
        <div
          className="dh-ov"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setRemovingAccountId(null);
              setRemovePassword("");
            }
          }}
        >
          <div className="dh-md" role="dialog" aria-modal="true" aria-label="Remove Bank Account">
            <header>
              <h2>Remove bank account</h2>
              <button
                type="button"
                className="x"
                onClick={() => {
                  setRemovingAccountId(null);
                  setRemovePassword("");
                }}
                aria-label="Close"
              >
                ×
              </button>
            </header>
            <div className="bdy">
              <p className="dh-sm dh-mute">
                Enter your password to confirm removal of this bank account:
              </p>
              <input
                type="password"
                className="dh-inp"
                placeholder="Enter your password"
                value={removePassword}
                onChange={(e) => setRemovePassword(e.target.value)}
              />
            </div>
            <footer>
              <button
                type="button"
                className="dh-btn"
                onClick={() => {
                  setRemovingAccountId(null);
                  setRemovePassword("");
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="dh-btn p"
                onClick={() => handleRemoveAccount(removingAccountId)}
                disabled={!removePassword}
              >
                Remove account
              </button>
            </footer>
          </div>
        </div>
      )}

      <VerificationModal
        show={showVerificationModal}
        onClose={() => setShowVerificationModal(false)}
        onSuccess={() => {
          toast.success("Verification completed!");
          refetchUserData();
        }}
      />

      {showKycForm && (
        <div className="modal show d-block" style={{ backgroundColor: "rgba(0,0,0,0.8)" }}>
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">KYC Verification</h5>
                <button className="btn-close" onClick={() => setShowKycForm(false)} />
              </div>
              <div className="modal-body p-0">
                <KycFormContent onClose={() => setShowKycForm(false)} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
