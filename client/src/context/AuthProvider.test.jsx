// @vitest-environment jsdom

import { useContext } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { AuthProvider } from './AuthProvider.jsx';
import { AuthContext } from './AuthContext.js';
import { ApiError } from '../utils/authErrors.js';

const user = { id: 'u1', username: 'pirate', email: 'pirate@example.com', characterName: 'Captain', tutorialCompleted: false };
const credentials = { identifier: 'pirate', password: 'password123' };
let channels;

class MockBroadcastChannel {
  constructor(name) {
    this.name = name;
    this.postMessage = vi.fn();
    this.close = vi.fn();
    channels.push(this);
  }
}

beforeEach(() => {
  channels = [];
  vi.stubGlobal('BroadcastChannel', MockBroadcastChannel);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function createService(overrides = {}) {
  return {
    me: vi.fn().mockRejectedValue(new ApiError('UNAUTHORIZED', 401)),
    login: vi.fn().mockResolvedValue(user),
    register: vi.fn().mockResolvedValue(user),
    logout: vi.fn().mockResolvedValue(undefined),
    request: vi.fn().mockResolvedValue({}),
    ...overrides,
  };
}

function mount(service) {
  const wrapper = ({ children }) => <AuthProvider service={service}>{children}</AuthProvider>;
  return renderHook(() => useContext(AuthContext), { wrapper });
}

describe('AuthProvider', () => {
  it('restores an authenticated session and exposes the public auth status', async () => {
    const service = createService({ me: vi.fn().mockResolvedValue(user) });
    const { result } = mount(service);
    await waitFor(() => expect(result.current.authStatus).toBe('authenticated'));
    expect(result.current.user).toEqual(user);
    expect(result.current.isAuthenticated).toBe(true);
    expect(service.me).toHaveBeenCalledTimes(1);
  });

  it('broadcasts session changes without sending user data or credentials', async () => {
    const service = createService();
    const { result } = mount(service);
    await waitFor(() => expect(result.current.authStatus).toBe('unauthenticated'));
    expect(channels[0].name).toBe('off-course-auth');
    expect(channels[0].postMessage).not.toHaveBeenCalled();
    await act(async () => { await result.current.login(credentials); });
    expect(result.current.isAuthenticated).toBe(true);
    expect(channels[0].postMessage).toHaveBeenNthCalledWith(1, { type: 'SESSION_CHANGED' });
    await act(async () => { await result.current.logout(); });
    expect(result.current.authStatus).toBe('unauthenticated');
    expect(channels[0].postMessage).toHaveBeenNthCalledWith(2, { type: 'SESSION_CHANGED' });
    expect(channels[0].postMessage).toHaveBeenCalledTimes(2);
  });

  it('rechecks the session on an external notification, without broadcasting back', async () => {
    const service = createService();
    const { result } = mount(service);
    await waitFor(() => expect(result.current.authStatus).toBe('unauthenticated'));
    act(() => { channels[0].onmessage({ data: { type: 'OTHER' } }); });
    expect(service.me).toHaveBeenCalledTimes(1);
    service.me.mockResolvedValueOnce(user);
    act(() => { channels[0].onmessage({ data: { type: 'SESSION_CHANGED' } }); });
    await waitFor(() => expect(result.current.authStatus).toBe('authenticated'));
    expect(result.current.user).toEqual(user);
    act(() => { channels[0].onmessage({ data: { type: 'SESSION_CHANGED' } }); });
    await waitFor(() => expect(result.current.authStatus).toBe('unauthenticated'));
    expect(result.current.user).toBeNull();
    expect(channels[0].postMessage).not.toHaveBeenCalled();
  });

  it('rechecks on window focus and closes the channel on unmount', async () => {
    const service = createService({ me: vi.fn().mockResolvedValue(user) });
    const { result, unmount } = mount(service);
    await waitFor(() => expect(result.current.authStatus).toBe('authenticated'));
    service.me.mockRejectedValueOnce(new ApiError('UNAUTHORIZED', 401));
    act(() => { window.dispatchEvent(new Event('focus')); });
    await waitFor(() => expect(result.current.authStatus).toBe('unauthenticated'));
    expect(service.me).toHaveBeenCalledTimes(2);
    unmount();
    expect(channels[0].close).toHaveBeenCalledTimes(1);
  });
});
