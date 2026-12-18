import type { Dispatch, SetStateAction } from "react";

export interface KycInfo {
  status?: string;
  date?: string;
  is_approved?: boolean;
  [key: string]: unknown;
}

export interface TaskItem {
  _id?: string;
  id?: string;
  title?: string;
  category?: string;
  sub_category?: string;
  description?: string;
  instructions?: string[] | string;
  payout?: number;
  reward?: number;
  amount?: number;
  slots?: number;
  completedSlots?: number;
  color?: string;
  status?: string;
  closed?: boolean;
  reviewText?: string | null;
  link?: string;
  [key: string]: unknown;
}

export interface TaskProof {
  _id: string;
  task_id?: string;
  submission_progress?: string;
  approval_status?: string;
  status?: string;
  task?: TaskItem;
  title?: string;
  src?: string | string[];
  rejection_reason?: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

export interface NotificationItem {
  _id?: string;
  id?: string;
  title?: string;
  description?: string;
  message?: string;
  type?: string;
  category?: string;
  read?: boolean;
  is_read?: boolean;
  isRead?: boolean;
  timestamp?: string;
  createdAt?: string;
  [key: string]: unknown;
}

export interface TransactionItem {
  _id?: string;
  id?: string;
  amount?: number;
  type?: string;
  status?: string;
  description?: string;
  reference?: string;
  createdAt?: string;
  [key: string]: unknown;
}

export interface BankInfo {
  bank_name?: string;
  bank_code?: string;
  account_number?: string;
  account_name?: string;
  [key: string]: unknown;
}

export interface UserData {
  _id?: string;
  id?: string;
  username?: string;
  email?: string;
  first_name?: string;
  last_name?: string;
  firstname?: string;
  lastname?: string;
  phone?: string;
  country?: string;
  photo?: string;
  balance?: number;
  currency?: string;
  account_status?: string;
  isAuthenticated?: boolean;
  notificationsEnabled?: boolean;
  bank_info?: BankInfo;
  bank_accounts?: BankInfo[];
  kyc?: KycInfo;
  tasks?: TaskProof[];
  notifications?: NotificationItem[];
  transactions?: TransactionItem[];
  verifiedWorker?: boolean;
  verifiedAdvertiser?: boolean;
  [key: string]: unknown;
}

export interface ApiResponse<T = unknown> {
  status?: number;
  message?: string;
  data?: T;
  [key: string]: unknown;
}

export interface PaginatedData<T = unknown> {
  data?: T[];
  total?: number;
  page?: number;
  pages?: number;
  limit?: number;
  [key: string]: unknown;
}

export interface ApiErrorShape {
  code?: string;
  message?: string;
  response?: {
    status?: number;
    data?: {
      message?: string;
      status?: number;
      [key: string]: unknown;
    };
  };
}

export interface NotificationPayload {
  title?: string;
  message?: string;
  description?: string;
  type?: NotificationType;
  category?: string;
  [key: string]: unknown;
}

export type NotificationType = "info" | "success" | "warning" | "error";

export interface AppDataContextValue {
  userLoggedIn: boolean;
  setUserLoggedIn: Dispatch<SetStateAction<boolean>>;
  userData: UserData;
  setUserData: Dispatch<SetStateAction<UserData>>;
  refetchUserData: () => Promise<void>;
  refreshUserData: () => Promise<void>;
  tasks: TaskItem[];
  setTasks: Dispatch<SetStateAction<TaskItem[]>>;
  onApplyFunc: (task: TaskItem) => Promise<TaskProof>;
  showNotification: (msg: string | NotificationPayload, type?: NotificationType) => void;
  fetchAllTasks: () => Promise<TaskItem[]>;
  fetchMyTasks: () => Promise<TaskProof[]>;
  submitTaskProof: (
    taskProofId: string,
    data: { title?: string; src?: string | string[] }
  ) => Promise<ApiResponse>;
  logout: () => Promise<void>;
  updateUserData: Dispatch<SetStateAction<UserData>>;
  addNotification: (msg: string | NotificationPayload, type?: NotificationType) => void;
  recordTaskHistory: (...args: unknown[]) => void;
  updateUserImageUrl: (...args: unknown[]) => void;
  showKycModal: boolean;
  setShowKycModal: Dispatch<SetStateAction<boolean>>;
  notifications?: NotificationItem[];
}

export type ThemeMode = "light" | "dark";

export interface ThemeContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
}
