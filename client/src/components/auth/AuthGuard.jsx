import { Fragment } from 'react';
import { useAuth } from '../../hooks/useAuth.js';
import { AuthSessionNotice } from './AuthSessionNotice.jsx';

export function AuthGuard({ children, unauthenticated = null }) {  const auth = useAuth();
  if (auth.status === 'anonymous') return unauthenticated;
  if (!auth.isAuthenticated) return <AuthSessionNotice />;
  return <Fragment key={auth.revision}>{children}</Fragment>;
}
