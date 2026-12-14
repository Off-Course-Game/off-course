
// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

import Button from './Button';

afterEach(cleanup);

describe('Button', () => {
  it('renders its children', () => {
    render(<Button>Start Mission</Button>);

    expect(
      screen.getByRole('button', { name: 'Start Mission' })
    ).toBeTruthy();
  });

  it('calls onClick when clicked', () => {
    const onClick = vi.fn();

    render(<Button onClick={onClick}>Start</Button>);

    fireEvent.click(screen.getByRole('button'));

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('prevents clicks when disabled', () => {
    const onClick = vi.fn();

    render(
      <Button disabled onClick={onClick}>
        Next Level
      </Button>
    );

    const button = screen.getByRole('button');

    expect(button.disabled).toBe(true);

    fireEvent.click(button);

    expect(onClick).not.toHaveBeenCalled();
  });

  it('prevents clicks while loading', () => {
    const onClick = vi.fn();

    render(
      <Button loading onClick={onClick}>
        Saving
      </Button>
    );

    const button = screen.getByRole('button');

    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');

    fireEvent.click(button);

    expect(onClick).not.toHaveBeenCalled();
  });

  it('renders an optional icon', () => {
    render(
      <Button icon={<span data-testid="test-icon" />}>
        Login
      </Button>
    );

    expect(screen.getByTestId('test-icon')).toBeTruthy();
  });

  it.each([
    'parchment',
    'teal',
    'navy',
    'charcoal',
    'gold',
    'burgundy',
  ])('supports the %s variant', (variant) => {
    render(<Button variant={variant}>Continue</Button>);

    expect(
      screen.getByRole('button').getAttribute('data-variant')
    ).toBe(variant);
  });

  it('uses the default variant and size', () => {
    render(<Button>Continue</Button>);

    const button = screen.getByRole('button');

    expect(button.getAttribute('data-variant')).toBe('parchment');
    expect(button.getAttribute('data-size')).toBe('medium');
  });

  it('supports a custom size', () => {
    render(<Button size="large">Continue</Button>);

    expect(
      screen.getByRole('button').getAttribute('data-size')
    ).toBe('large');
  });

  it('defaults to button type', () => {
    render(<Button>Continue</Button>);

    expect(screen.getByRole('button').type).toBe('button');
  });

  it('supports submit type for forms', () => {
    render(<Button type="submit">Register</Button>);

    expect(screen.getByRole('button').type).toBe('submit');
  });

  it('forwards accessibility attributes', () => {
    render(<Button aria-label="Close panel">X</Button>);

    expect(
      screen.getByRole('button', { name: 'Close panel' })
    ).toBeTruthy();
  });
});
