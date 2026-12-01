import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { api, setUnauthorizedHandler, tokenStore } from '../services/api';

GoogleSignin.configure({
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
});

const USER_KEY = 'cleanova_staff_user';
const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [staff, setStaff] = useState(null);
  const [booting, setBooting] = useState(true);

  const signOut = useCallback(async () => {
    await Promise.all([tokenStore.clear(), SecureStore.deleteItemAsync(USER_KEY)]);
    GoogleSignin.signOut().catch(() => {});
    setStaff(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => setStaff(null));
    (async () => {
      try {
        const [token, saved] = await Promise.all([tokenStore.get(), SecureStore.getItemAsync(USER_KEY)]);
        if (token && saved) setStaff(JSON.parse(saved)); // works offline; API rejects if deactivated
      } finally {
        setBooting(false);
      }
    })();
  }, []);

  const signInWithIdToken = async (idToken) => {
    const { data } = await api.post('/auth/google', { id_token: idToken, role: 'staff' });
    await Promise.all([tokenStore.set(data.token), SecureStore.setItemAsync(USER_KEY, JSON.stringify(data.user))]);
    setStaff(data.user);
    return data.user;
  };

  // Testing only: works when the backend has DEMO_LOGIN=true (never in production).
  const signInDemo = async () => {
    const { data } = await api.post('/auth/demo', { role: 'staff' });
    await Promise.all([tokenStore.set(data.token), SecureStore.setItemAsync(USER_KEY, JSON.stringify(data.user))]);
    setStaff(data.user);
    return data.user;
  };

  return <AuthCtx.Provider value={{ staff, booting, signInWithIdToken, signInDemo, signOut }}>{children}</AuthCtx.Provider>;
}
