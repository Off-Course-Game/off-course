// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useAuth } from '../../hooks/useAuth.js';
import { ApiError } from '../../utils/authErrors.js';
import { LogoutButton } from './LogoutButton.jsx';

vi.mock('../../hooks/useAuth.js', () => ({ useAuth: vi.fn() }));
let auth;
beforeEach(() => {
  auth = { isAuthenticated: true, logout: vi.fn().mockResolvedValue(undefined) };
  vi.mocked(useAuth).mockReturnValue(auth);
});
afterEach(cleanup);

describe('LogoutButton', () => {
  it('calls onLoggedOut only after successful logout and blocks repeated clicks', async () => {
    const onLoggedOut = vi.fn();
    let resolve;
    auth.logout.mockReturnValueOnce(new Promise(done => { resolve = done; }));
    render(<LogoutButton onLoggedOut={onLoggedOut} />);
    const button = screen.getByRole('button', { name: 'Log out' });
    fireEvent.click(button);
    expect(button.disabled).toBe(true);
    expect(onLoggedOut).not.toHaveBeenCalled();
    fireEvent.click(button);
    expect(auth.logout).toHaveBeenCalledTimes(1);
    await act(async () => { resolve(); });
    expect(onLoggedOut).toHaveBeenCalledTimes(1);
  });

  it('reports a logout error without calling the success callback', async () => {
    const onLoggedOut = vi.fn();
    auth.logout.mockRejectedValueOnce(new ApiError('NETWORK_ERROR'));
    render(<LogoutButton onLoggedOut={onLoggedOut} />);
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Could not reach the server.'));
    expect(onLoggedOut).not.toHaveBeenCalled();
  });

  it('disables logout for unauthenticated users', () => {
    vi.mocked(useAuth).mockReturnValue({ ...auth, isAuthenticated: false });
    render(<LogoutButton />);
    const button = screen.getByRole('button', { name: 'Log out' });
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    expect(auth.logout).not.toHaveBeenCalled();
  });
});
