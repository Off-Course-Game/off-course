// @vitest-environment jsdom

import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

import ResultLayout from './ResultLayout';

afterEach(cleanup);

describe('ResultLayout', () => {
  it('automatically displays performance metrics on success', () => {
    render(
      <ResultLayout
        outcome="success"
        levelId={3}
        missionName="Into the Unknown"
        metrics={{ shipIntegrity: 75 }}
      />
    );

    expect(
      screen.getByRole('heading', {
        name: 'Level Complete',
      })
    ).toBeTruthy();

    expect(
      screen.getByRole('region', {
        name: 'Performance summary',
      })
    ).toBeTruthy();

    expect(screen.getByText('75%')).toBeTruthy();
  });

  it('does not display performance metrics on failure', () => {
    render(
      <ResultLayout
        outcome="failure"
        levelId={3}
        missionName="Into the Unknown"
        metrics={{ shipIntegrity: 0 }}
      />
    );

    expect(
      screen.getByRole('heading', {
        name: 'Level Failed',
      })
    ).toBeTruthy();

    expect(
      screen.queryByRole('region', {
        name: 'Performance summary',
      })
    ).toBeNull();
  });

  it('disables navigation by default', () => {
    const onNextLevel = vi.fn();
    const onReturnToStatus = vi.fn();

    render(
      <ResultLayout
        outcome="success"
        levelId={3}
        missionName="Into the Unknown"
        onNextLevel={onNextLevel}
        onReturnToStatus={onReturnToStatus}
      />
    );

    const next = screen.getByRole('button', {
      name: 'Next Level',
    });

    const back = screen.getByRole('button', {
      name: 'Back to Map',
    });

    expect(next.disabled).toBe(true);
    expect(back.disabled).toBe(true);

    fireEvent.click(next);
    fireEvent.click(back);

    expect(onNextLevel).not.toHaveBeenCalled();
    expect(onReturnToStatus).not.toHaveBeenCalled();
  });

  it('renders custom content', () => {
    render(
      <ResultLayout
        outcome="success"
        levelId={3}
        missionName="Into the Unknown"
      >
        <p>Custom result content</p>
      </ResultLayout>
    );

    expect(
      screen.getByText('Custom result content')
    ).toBeTruthy();
  });

  it('supports custom actions instead of default actions', () => {
    const onConfirm = vi.fn();

    render(
      <ResultLayout
        outcome="success"
        levelId={3}
        missionName="Into the Unknown"
        actions={
          <button onClick={onConfirm}>
            Confirm Exit
          </button>
        }
      />
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Confirm Exit',
      })
    );

    expect(onConfirm).toHaveBeenCalledTimes(1);

    expect(
      screen.queryByRole('button', {
        name: 'Next Level',
      })
    ).toBeNull();

    expect(
      screen.queryByRole('button', {
        name: 'Back to Map',
      })
    ).toBeNull();
  });

  it('handles an unsupported outcome safely', () => {
    const { container } = render(
      <ResultLayout
        outcome="invalid"
        levelId={3}
      />
    );

    expect(container.firstChild).toBeNull();
  });
});
