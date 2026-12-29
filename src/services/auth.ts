import { toast } from 'react-toastify';
import api from './api';
import { clearLocalDrafts, setDraftAccountId } from '../utils/drafts';

export type OAuthProviderName = 'google' | 'facebook';

export interface OAuthSignInResult {
  provider: OAuthProviderName;
  token: string;
}

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

interface FacebookAuthResponse {
  authResponse?: {
    accessToken?: string;
    userID?: string;
  } | null;
  status?: string;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: GoogleTokenResponse) => void;
            error_callback?: (error: { type?: string; message?: string }) => void;
          }) => GoogleTokenClient;
        };
      };
    };
    FB?: {
      init: (config: {
        appId: string;
        cookie: boolean;
        xfbml: boolean;
        version: string;
      }) => void;
      login: (
        callback: (response: FacebookAuthResponse) => void,
        options?: { scope?: string },
      ) => void;
    };
    fbAsyncInit?: () => void;
  }
}

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
const FACEBOOK_APP_ID = import.meta.env.VITE_FACEBOOK_APP_ID || '';

export const isGoogleConfigured = Boolean(GOOGLE_CLIENT_ID);
export const isFacebookConfigured = Boolean(FACEBOOK_APP_ID);

let googleScriptPromise: Promise<void> | null = null;
let facebookSdkPromise: Promise<void> | null = null;

function loadScript(src: string, id: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.getElementById(id) as HTMLScriptElement | null;
    if (existing) {
      if (existing.dataset.loaded === 'true') {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.id = id;
    script.src = src;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      script.dataset.loaded = 'true';
      resolve();
    };
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(script);
  });
}

async function ensureGoogleSdk(): Promise<void> {
  if (window.google?.accounts?.oauth2) return;
  if (!googleScriptPromise) {
    googleScriptPromise = loadScript('https://accounts.google.com/gsi/client', 'google-gsi-sdk').catch(
      (err) => {
        googleScriptPromise = null;
        throw err;
      },
    );
  }
  await googleScriptPromise;
}

async function ensureFacebookSdk(): Promise<void> {
  if (window.FB) return;
  if (!facebookSdkPromise) {
    facebookSdkPromise = new Promise<void>((resolve, reject) => {
      window.fbAsyncInit = () => {
        if (!window.FB) {
          reject(new Error('Facebook SDK failed to initialize.'));
          return;
        }
        window.FB.init({
          appId: FACEBOOK_APP_ID,
          cookie: false,
          xfbml: false,
          version: 'v21.0',
        });
        resolve();
      };
      loadScript('https://connect.facebook.net/en_US/sdk.js', 'facebook-jssdk').catch((err) => {
        facebookSdkPromise = null;
        reject(err);
      });
    });
  }
  await facebookSdkPromise;
}

// Google Sign-In using Google Identity Services token client
export const signInWithGoogle = async (): Promise<OAuthSignInResult> => {
  if (!GOOGLE_CLIENT_ID) {
    const msg = 'Google sign-in is not configured in this environment.';
    toast.error(msg);
    throw new Error(msg);
  }

  await ensureGoogleSdk();

  return new Promise<OAuthSignInResult>((resolve, reject) => {
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      reject(new Error('Google Identity Services failed to load.'));
      return;
    }

    const client = oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: 'openid email profile',
      callback: (response) => {
        if (response?.error) {
          const msg = response.error_description || 'Google sign-in failed.';
          reject(new Error(msg));
          return;
        }
        if (!response?.access_token) {
          reject(new Error('Google did not return an access token.'));
          return;
        }
        resolve({ provider: 'google', token: response.access_token });
      },
      error_callback: (error) => {
        if (error?.type === 'popup_closed') {
          toast.warning('Sign-in cancelled.');
        } else if (error?.type === 'popup_failed_to_open') {
          toast.error('Popup blocked. Please allow popups for Google sign-in.');
        }
        reject(new Error(error?.message || 'Google sign-in cancelled.'));
      },
    });

    client.requestAccessToken({ prompt: 'select_account' });
  });
};

// Facebook Sign-In using Facebook JS SDK
export const signInWithFacebook = async (): Promise<OAuthSignInResult> => {
  if (!FACEBOOK_APP_ID) {
    const msg = 'Facebook sign-in is not configured in this environment.';
    toast.error(msg);
    throw new Error(msg);
  }

  await ensureFacebookSdk();

  return new Promise<OAuthSignInResult>((resolve, reject) => {
    if (!window.FB) {
      reject(new Error('Facebook SDK failed to load.'));
      return;
    }
    window.FB.login(
      (response) => {
        const accessToken = response?.authResponse?.accessToken;
        if (!accessToken) {
          toast.warning('Sign-in cancelled.');
          reject(new Error('Facebook sign-in cancelled.'));
          return;
        }
        resolve({ provider: 'facebook', token: accessToken });
      },
      { scope: 'email,public_profile' },
    );
  });
};

// No-op kept for backward compatibility with callers checking redirect state
export const handleRedirectResult = async (): Promise<OAuthSignInResult | null> => null;

// Sign out
export const signOut = async () => {
  try {
    await api.post('/auths/users/logout').catch(() => {});
    clearLocalDrafts();
    setDraftAccountId(null);
    localStorage.removeItem('userToken');
    localStorage.removeItem('userLoggedIn');
    clearLocalDrafts();
    toast.success('Signed out successfully');
  } catch (error) {
    console.error('Sign out error:', error);
    toast.error('Failed to sign out');
    throw error;
  }
};
