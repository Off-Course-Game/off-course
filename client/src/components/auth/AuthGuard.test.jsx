// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { useAuth } from '../../hooks/useAuth.js';
import { AuthGuard } from './AuthGuard.jsx';

vi.mock('../../hooks/useAuth.js', () => ({ useAuth: vi.fn() }));
afterEach(cleanup);

function setStatus(status, revision = 0) {
  vi.mocked(useAuth).mockReturnValue({ status, revision, isAuthenticated: status === 'authenticated', error: null });
}

describe('AuthGuard', () => {
  it('renders the supplied unauthenticated fallback for guests', () => {
    setStatus('anonymous');
    render(<AuthGuard unauthenticated={<p>Guest</p>}><p>Protected game</p></AuthGuard>);
    expect(screen.getByText('Guest')).toBeTruthy();
    expect(screen.queryByText('Protected game')).toBeNull();
  });

  it.each(['checking', 'authenticating', 'loggingOut', 'sessionError', 'logoutFailed'])('blocks protected content during %s', status => {
    setStatus(status);
    render(<AuthGuard><p>Protected game</p></AuthGuard>);
    expect(screen.queryByText('Protected game')).toBeNull();
    expect(screen.getByRole(['sessionError', 'logoutFailed'].includes(status) ? 'alert' : 'status')).toBeTruthy();
  });

  it('renders protected content only for an authenticated user and remounts it on session revision change', () => {
    setStatus('authenticated', 1);
    const tree = <AuthGuard><input aria-label="Protected game" defaultValue="" /></AuthGuard>;
    const { rerender } = render(tree);
    const previous = screen.getByLabelText('Protected game');
    previous.value = 'old session';
    setStatus('authenticated', 2);
    rerender(<AuthGuard><input aria-label="Protected game" defaultValue="" /></AuthGuard>);
    const current = screen.getByLabelText('Protected game');
    expect(current).not.toBe(previous);
    expect(current.value).toBe('');
    setStatus('anonymous', 3);
    rerender(<AuthGuard><input aria-label="Protected game" defaultValue="" /></AuthGuard>);
    expect(screen.queryByLabelText('Protected game')).toBeNull();
  });
});
