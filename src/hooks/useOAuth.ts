import { useState } from 'react';
import { OAuthSignInResult } from '../services/auth';
import { oauthLogin, getUser } from '../services/services';
import { useAppData } from './AppDataContext';
import { toast } from 'react-toastify';

export const useOAuth = () => {
  const [loading, setLoading] = useState(false);
  const { setUserLoggedIn, userData } = useAppData();

  // Process direct OAuth result and login to backend
  const processOAuthResult = async (result: OAuthSignInResult) => {
    setLoading(true);
    try {
      const response = await oauthLogin({
        provider: result.provider,
        token: result.token,
      });

      if (response.data?.data) {
        // Clear any legacy token; auth relies on HttpOnly cookie
        localStorage.removeItem('userToken');
        localStorage.setItem('userLoggedIn', 'true');
        setUserLoggedIn(true);

        // Check onboarding status from profile
        const profileResponse = await getUser();
        const profile = profileResponse.data?.data;
        const accountStatus = profile?.account_status;
        const provider = result.provider === 'google' ? 'Google' : 'Facebook';

        toast.success(`Signed in with ${provider}`);

        return {
          success: true,
          isNewUser: Boolean(response.data?.data?.isNewUser),
          needsOnboarding: accountStatus === 'INCOMPLETE',
          user: profile,
        };
      }

      throw new Error('No backend token received');
    } catch (error: unknown) {
      console.error('OAuth processing error:', error);
      const err = error as { response?: { data?: { message?: string } } };
      const errorMsg = err?.response?.data?.message || 'Authentication failed';
      toast.error(errorMsg);

      return {
        success: false,
        error: errorMsg,
      };
    } finally {
      setLoading(false);
    }
  };

  // Get current user info from app context
  const getCurrentUser = () => {
    const profile = userData as {
      email?: string;
      first_name?: string;
      last_name?: string;
      photo?: string;
      auth_provider?: string;
    } | null;
    const displayName = [profile?.first_name, profile?.last_name].filter(Boolean).join(' ');
    return {
      isAuthenticated: localStorage.getItem('userLoggedIn') === 'true',
      email: profile?.email,
      displayName: displayName || undefined,
      photoURL: profile?.photo,
      providerId: profile?.auth_provider,
    };
  };

  const isAuthenticated = () => localStorage.getItem('userLoggedIn') === 'true';

  const getAuthProvider = () => {
    const provider = (userData as { auth_provider?: string } | null)?.auth_provider;
    if (provider === 'google') return 'Google';
    if (provider === 'facebook') return 'Facebook';
    return provider || null;
  };

  return {
    loading,
    authLoading: false,
    user: userData,
    processOAuthResult,
    getCurrentUser,
    isAuthenticated,
    getAuthProvider,
  };
};
