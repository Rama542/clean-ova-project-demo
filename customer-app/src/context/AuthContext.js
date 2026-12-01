import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { api, setUnauthorizedHandler, tokenStore } from '../services/api';
import { registerForPush } from '../services/push';

GoogleSignin.configure({
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID, // required to receive an idToken
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
});

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);

  const signOut = useCallback(async () => {
    await tokenStore.clear();
    GoogleSignin.signOut().catch(() => {});
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null));
    (async () => {
      try {
        if (await tokenStore.get()) {
          const { data } = await api.get('/auth/me');
          setUser(data.user);
          registerForPush();
        }
      } catch {
        // expired or offline — show login
      } finally {
        setBooting(false);
      }
    })();
  }, []);

  const signInWithIdToken = async (idToken) => {
    const { data } = await api.post('/auth/google', { id_token: idToken, role: 'customer' });
    await tokenStore.set(data.token);
    setUser(data.user);
    registerForPush();
    return data.user;
  };

  // Testing only: works when the backend has DEMO_LOGIN=true (never in production).
  const signInDemo = async () => {
    const { data } = await api.post('/auth/demo', { role: 'customer' });
    await tokenStore.set(data.token);
    setUser(data.user);
    return data.user;
  };

  return (
    <AuthCtx.Provider value={{ user, setUser, booting, signInWithIdToken, signInDemo, signOut }}>
      {children}
    </AuthCtx.Provider>
  );
}
