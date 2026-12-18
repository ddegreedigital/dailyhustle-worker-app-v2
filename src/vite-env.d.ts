/// <reference types="vite/client" />

import "react";

declare global {
  interface ImportMetaEnv {
    readonly VITE_API_BASE_URL?: string;
    readonly VITE_FIREBASE_API_KEY?: string;
    readonly VITE_FIREBASE_AUTH_DOMAIN?: string;
    readonly VITE_FIREBASE_PROJECT_ID?: string;
    readonly VITE_FIREBASE_STORAGE_BUCKET?: string;
    readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
    readonly VITE_FIREBASE_APP_ID?: string;
    readonly VITE_FIREBASE_MEASUREMENT_ID?: string;
    readonly VITE_GOOGLE_CLIENT_ID?: string;
    readonly VITE_FACEBOOK_APP_ID?: string;
    readonly VITE_ENABLE_ANALYTICS?: string;
    readonly VITE_DEBUG_MODE?: string;
  }

  interface ImportMeta {
    readonly env: ImportMetaEnv;
  }

  interface HeyySettings {
    widgetId: string;
    baseUrl: string;
  }

  interface HeyyClient {
    identify?: (user: { name?: string; email?: string; [key: string]: unknown }) => void;
    [key: string]: unknown;
  }

  interface Window {
    Tawk_API?: Record<string, unknown>;
    Tawk_LoadStart?: Date;
    heyySettings?: HeyySettings;
    Heyy?: HeyyClient;
    dhInstall?: () => Promise<boolean | void>;
    dhCanInstall?: () => boolean;
    MSStream?: unknown;
  }
}

declare module "react" {
  interface StyleHTMLAttributes<T> {
    jsx?: boolean | string;
    global?: boolean | string;
  }
}

export {};
