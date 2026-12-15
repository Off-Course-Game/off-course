// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AuthField } from './AuthField.jsx';

afterEach(cleanup);

const props = { id: 'password', name: 'password', label: 'Password', type: 'password', value: 'secret123', onChange: () => {} };

describe('AuthField', () => {
  it('toggles password visibility without changing its value or submitting the form', () => {
    render(<AuthField {...props} />);
    const input = screen.getByLabelText('Password');
    const show = screen.getByRole('button', { name: 'Show password' });
    expect(input.type).toBe('password');
    expect(show.type).toBe('button');
    fireEvent.click(show);
    expect(input.type).toBe('text');
    expect(input.value).toBe('secret123');
    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(input.type).toBe('password');
  });

  it('passes changes to the parent and does not show a toggle for text fields', () => {
    const onChange = vi.fn();
    render(<AuthField id="username" name="username" label="Username" value="" onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'pirate' } });
    expect(onChange).toHaveBeenCalledWith('pirate');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('associates an error with the input and clears the association when corrected', () => {
    const { rerender } = render(<AuthField {...props} error="Invalid password." />);
    const input = screen.getByLabelText('Password');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const error = document.getElementById(input.getAttribute('aria-describedby'));
    expect(error.textContent).toContain('Invalid password.');
    expect(error.getAttribute('aria-live')).toBe('polite');
    rerender(<AuthField {...props} />);
    expect(input.getAttribute('aria-invalid')).toBe('false');
    expect(input.hasAttribute('aria-describedby')).toBe(false);
  });

  it('disables both input and visibility control when busy', () => {
    render(<AuthField {...props} disabled />);
    expect(screen.getByLabelText('Password').disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Show password' }).disabled).toBe(true);
  });
});
