// @vitest-environment jsdom

import {
  afterEach,
  describe,
  expect,
  it,
} from 'vitest';

import {
  cleanup,
  render,
  screen,
} from '@testing-library/react';

import PerformanceSummary from './PerformanceSummary';

afterEach(cleanup);

describe('PerformanceSummary', () => {
  it('displays metrics for the selected level', () => {
    render(
      <PerformanceSummary
        levelId={1}
        metrics={{ score: 150, stones: 3 }}
      />
    );

    expect(screen.getByText('Score')).toBeTruthy();
    expect(screen.getByText('150')).toBeTruthy();
    expect(screen.getByText('Stones')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
  });

  it('renders percentage metrics as progress bars', () => {
    render(
      <PerformanceSummary
        levelId={3}
        metrics={{ shipIntegrity: 75 }}
      />
    );

    const progress = screen.getByRole('progressbar', {
      name: 'Ship Integrity',
    });

    expect(progress.value).toBe(75);
    expect(progress.max).toBe(100);
    expect(screen.getByText('75%')).toBeTruthy();
  });

  it('preserves zero percentage values', () => {
    render(
      <PerformanceSummary
        levelId={3}
        metrics={{ shipIntegrity: 0 }}
      />
    );

    expect(screen.getByText('0%')).toBeTruthy();

    expect(
      screen.getByRole('progressbar').value
    ).toBe(0);
  });

  it('does not render a progress bar for missing values', () => {
    render(
      <PerformanceSummary
        levelId={3}
        metrics={{}}
      />
    );

    expect(
      screen.getByText('Unavailable')
    ).toBeTruthy();

    expect(
      screen.queryByRole('progressbar')
    ).toBeNull();
  });

  it('displays boolean metrics correctly', () => {
    render(
      <PerformanceSummary
        levelId={4}
        metrics={{ mapCollected: true }}
      />
    );

    expect(
      screen.getByText('Map Fragment Recovered')
    ).toBeTruthy();

    expect(screen.getByText('Yes')).toBeTruthy();
  });

  it('does not render a summary for an invalid level', () => {
    const { container } = render(
      <PerformanceSummary
        levelId={6}
        metrics={{ score: 100 }}
      />
    );

    expect(container.firstChild).toBeNull();
  });
});
