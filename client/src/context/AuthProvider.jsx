import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { AuthContext } from './AuthContext.js';
import { createAuthStore } from './authStore.js';
import { SESSION_CHECK_INTERVAL_MS } from '../config/authConfig.js';

const PUBLIC_AUTH_STATUS = Object.freeze({
  checking: 'loading',
  authenticating: 'loading',
  loggingOut: 'loading',
  authenticated: 'authenticated',
  anonymous: 'unauthenticated',
  sessionError: 'error',
  logoutFailed: 'error',
});

export function AuthProvider({ service, children }) {

  const [store] = useState(() => createAuthStore(service));
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);

  useEffect(() => {
    
    store.refreshSession();

    const check = () => {
      if (store.getSnapshot().status === 'authenticated') 
        store.refreshSession();
    };

    window.addEventListener('focus', check);

    const timer = window.setInterval(check, SESSION_CHECK_INTERVAL_MS);

    return () => { 
      window.removeEventListener('focus', check); 
      window.clearInterval(timer); 
    };

  }, [store]);

  useEffect(() => {

    if (typeof BroadcastChannel === 'undefined') return;

    let channel;

    try {
      channel = new BroadcastChannel('off-course-auth');
    } catch (error) {
      console.warn('Could not open auth synchronization channel.', error);
      return;
    }

    const unsubscribe = store.subscribeSessionChanges(() => {
      try {
        channel.postMessage({
          type: 'SESSION_CHANGED'
        });
      } catch (error) {
        console.warn('Could not synchronize authentication tabs.', error);
      }
    });

    channel.onmessage = event => {
      if (event.data?.type === 'SESSION_CHANGED') {
        store.syncExternalSession().catch(error => {
          console.error('Session synchronization failed.', error);
        });
      }
    };

    return () => {
      unsubscribe();
      channel.close();
    };

  }, [store]);

  const value = useMemo(() => ({
    ...snapshot,
    isAuthenticated: snapshot.status === 'authenticated',
    authStatus: PUBLIC_AUTH_STATUS[snapshot.status],
    checkAuth: store.refreshSession,
    login: store.login,
    register: store.register,
    logout: store.logout,
    refreshSession: store.refreshSession,
    requestProtected: (path, options) => store.requestProtected(path, options, snapshot.revision),
  }), [snapshot, store]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
