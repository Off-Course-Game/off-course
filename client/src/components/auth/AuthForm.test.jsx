// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useAuth } from '../../hooks/useAuth.js';
import { ApiError } from '../../utils/authErrors.js';
import { AuthForm } from './AuthForm.jsx';

vi.mock('../../hooks/useAuth.js', () => ({ useAuth: vi.fn() }));

const user = { id: 'u1', username: 'pirate', email: 'pirate@example.com', characterName: 'Captain', tutorialCompleted: false };
let auth;

beforeEach(() => {
  auth = { status: 'anonymous', isAuthenticated: false, error: null, login: vi.fn().mockResolvedValue(user), register: vi.fn().mockResolvedValue(user), refreshSession: vi.fn().mockResolvedValue(undefined), logout: vi.fn().mockResolvedValue(undefined) };
  vi.mocked(useAuth).mockReturnValue(auth);
});
afterEach(cleanup);

function change(label, value) {
  fireEvent.change(screen.getByLabelText(label, { exact: true }), { target: { value } });
}
function fillLogin(identifier = 'pirate') {
  change('Username or email', identifier);
  change('Password', 'password123');
}
function fillRegister(confirmPassword = 'password123') {
  change('Username', 'pirate');
  change('Email', 'pirate@example.com');
  change('Character name', 'Captain');
  change('Password', 'password123');
  change('Confirm password', confirmPassword);
}
function submit(name) {
  fireEvent.click(screen.getByRole('button', { name, exact: true }));
}

describe('AuthForm', () => {
  it('rejects empty login fields and clears the field error when edited', () => {
    render(<AuthForm mode="login" />);
    submit('Sign In');
    expect(auth.login).not.toHaveBeenCalled();
    const identifier = screen.getByLabelText('Username or email');
    expect(identifier.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByLabelText('Password').getAttribute('aria-invalid')).toBe('true');
    change('Username or email', 'pirate');
    expect(identifier.getAttribute('aria-invalid')).toBe('false');
  });

  it.each(['pirate', 'pirate@example.com'])('logs in with %s and notifies the navigation owner', async identifier => {
    const onAuthenticated = vi.fn();
    render(<AuthForm mode="login" onAuthenticated={onAuthenticated} />);
    fillLogin(identifier);
    submit('Sign In');
    await waitFor(() => expect(onAuthenticated).toHaveBeenCalledWith(user));
    expect(auth.login).toHaveBeenCalledTimes(1);
    expect(auth.login).toHaveBeenCalledWith(expect.objectContaining({ identifier, password: 'password123' }));
    expect(screen.getByLabelText('Password').value).toBe('');
  });

  it('rejects mismatching confirmation before calling register', () => {
    render(<AuthForm mode="register" />);
    fillRegister('different123');
    submit('Create Account');
    expect(auth.register).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Confirm password').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText(/Passwords do not match\./)).toBeTruthy();
  });

  it('submits a valid registration and notifies the navigation owner', async () => {
    const onAuthenticated = vi.fn();
    render(<AuthForm mode="register" onAuthenticated={onAuthenticated} />);
    fillRegister();
    submit('Create Account');
    await waitFor(() => expect(onAuthenticated).toHaveBeenCalledWith(user));
    expect(auth.register).toHaveBeenCalledTimes(1);
    expect(auth.register).toHaveBeenCalledWith(expect.objectContaining({ username: 'pirate', email: 'pirate@example.com', characterName: 'Captain', password: 'password123', confirmPassword: 'password123' }));
  });

  it('shows a duplicate email error on its field and does not navigate', async () => {
    const onAuthenticated = vi.fn();
    auth.register.mockRejectedValueOnce(new ApiError('EMAIL_TAKEN', 409));
    render(<AuthForm mode="register" onAuthenticated={onAuthenticated} />);
    fillRegister();
    submit('Create Account');
    await waitFor(() => expect(screen.getByLabelText('Email').getAttribute('aria-invalid')).toBe('true'));
    expect(screen.getByText(/This email is already registered\./)).toBeTruthy();
    expect(onAuthenticated).not.toHaveBeenCalled();
  });

  it('shows safe login errors and clears the password without navigating', async () => {
    const onAuthenticated = vi.fn();
    auth.login.mockRejectedValueOnce(new ApiError('INVALID_CREDENTIALS', 401));
    render(<AuthForm mode="login" onAuthenticated={onAuthenticated} />);
    fillLogin();
    submit('Sign In');
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Incorrect username/email or password.'));
    expect(screen.getByLabelText('Password').value).toBe('');
    expect(onAuthenticated).not.toHaveBeenCalled();
  });

  it('blocks repeated submissions and navigation while login is pending', async () => {
    let resolve;
    auth.login.mockReturnValueOnce(new Promise(done => { resolve = done; }));
    const onAuthenticated = vi.fn();
    const alternateAction = vi.fn();
    const onHome = vi.fn();
    render(<AuthForm mode="login" {...{ onAuthenticated, alternateAction, onHome }} />);
    fillLogin();
    const button = screen.getByRole('button', { name: 'Sign In' });
    const form = button.closest('form');
    submit('Sign In');
    expect(form.getAttribute('aria-busy')).toBe('true');
    expect(button.disabled).toBe(true);
    expect(screen.getByLabelText('Password').disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Create Account' }).disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Back to Home' }).disabled).toBe(true);
    fireEvent.submit(form);
    expect(auth.login).toHaveBeenCalledTimes(1);
    await act(async () => { resolve(user); });
    expect(onAuthenticated).toHaveBeenCalledTimes(1);
    expect(button.disabled).toBe(false);
  });

  it('delegates navigation to callbacks without submitting', () => {
    const alternateAction = vi.fn();
    const onHome = vi.fn();
    render(<AuthForm mode="login" {...{ alternateAction, onHome }} />);
    submit('Create Account');
    submit('Back to Home');
    expect(alternateAction).toHaveBeenCalledTimes(1);
    expect(onHome).toHaveBeenCalledTimes(1);
    expect(auth.login).not.toHaveBeenCalled();
  });

  it('does not display an active login form until the session is known', () => {
    vi.mocked(useAuth).mockReturnValue({ ...auth, status: 'checking' });
    render(<AuthForm mode="login" />);
    expect(screen.queryByRole('button', { name: 'Sign In' })).toBeNull();
    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
  });
});
