import { useRef, useState } from 'react';
import { useAuth } from '../../hooks/useAuth.js';
import Button from '../ui/Button.jsx';
import { authErrorMessage } from '../../utils/authErrors.js';

export function LogoutButton({ onLoggedOut }) {

  const auth = useAuth();
  const lock = useRef(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function handleLogout() {
    if (lock.current) return;
    lock.current = true;
    setLoading(true);
    setError(null);
    let success = false;
    try { 
      await auth.logout(); 
      success = true; 
    } catch (failure) { 
      setError(failure); 
    } finally { 
      lock.current = false; 
      setLoading(false); 
    }
    if (success) onLoggedOut?.();
  }

  return (
    <>
      <Button 
        variant="burgundy"
        loading={loading} 
        disabled={!auth.isAuthenticated} 
        onClick={handleLogout}
      >
        Log out
      </Button>
      {error && <p role="alert">{authErrorMessage(error)}</p>}
    </>
  );
}
