import { createContext, useContext } from "react";

import type { NotificationItem, UserData } from "../types";

export interface UserDataContextValue {
  userData: UserData;
  markNotificationAsRead?: (id: string) => void;
  deleteNotification?: (id: string) => void;
  showNotification?: (msg: string | NotificationItem, type?: string) => void;
  submitKYC?: (data: Record<string, unknown>) => Promise<unknown>;
  verifyKYC?: (status: string) => void;
  notifications?: NotificationItem[];
  [key: string]: unknown;
}

export const UserDataContext = createContext<UserDataContextValue | null>(null);

export const useUserData = (): UserDataContextValue => {
  const context = useContext(UserDataContext);
  if (!context) {
    throw new Error("useUserData must be used within a UserDataProvider");
  }
  return context;
};
