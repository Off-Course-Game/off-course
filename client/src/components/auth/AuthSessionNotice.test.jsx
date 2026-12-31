// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useAuth } from '../../hooks/useAuth.js';
import { ApiError } from '../../utils/authErrors.js';
import { AuthSessionNotice } from './AuthSessionNotice.jsx';

vi.mock('../../hooks/useAuth.js', () => ({ useAuth: vi.fn() }));
afterEach(cleanup);

describe('AuthSessionNotice', () => {
  it('allows a session retry or logout after a connection error', () => {
    const refreshSession = vi.fn().mockResolvedValue(undefined);
    const logout = vi.fn().mockResolvedValue(undefined);
    vi.mocked(useAuth).mockReturnValue({ status: 'sessionError', error: new ApiError('NETWORK_ERROR'), refreshSession, logout });
    render(<AuthSessionNotice />);
    expect(screen.getByRole('alert').textContent).toContain('Connection interrupted');
    fireEvent.click(screen.getByRole('button', { name: 'Check session' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(refreshSession).toHaveBeenCalledTimes(1);
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it('allows retry after failed logout while access remains blocked', () => {
    const logout = vi.fn().mockRejectedValue(new ApiError('NETWORK_ERROR'));
    vi.mocked(useAuth).mockReturnValue({ status: 'logoutFailed', error: new ApiError('NETWORK_ERROR'), logout });
    render(<AuthSessionNotice />);
    expect(screen.getByRole('alert').textContent).toContain('Access remains blocked.');
    fireEvent.click(screen.getByRole('button', { name: 'Retry logout' }));
    expect(logout).toHaveBeenCalledTimes(1);
  });
});
