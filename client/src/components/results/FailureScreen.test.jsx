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

import FailureScreen from './FailureScreen';

afterEach(cleanup);

function createProps(overrides = {}) {
  return {
    levelId: 3,
    reason: 'SHIP_DESTROYED',
    onRetry: vi.fn(),
    onReturnToStatus: vi.fn(),
    ...overrides,
  };
}

describe('FailureScreen', () => {
  it.each([
    [
      1,
      'PIRATES_ESCAPED',
      'The Burning Trail',
      'The pirates escaped!',
    ],
    [
      2,
      'SHIP_FLOODED',
      'Ready to Sail',
      'Your ship was flooded!',
    ],
    [
      2,
      'SHIP_CRITICAL_DAMAGE',
      'Ready to Sail',
      'Your ship suffered critical damage!',
    ],
    [
      3,
      'SHIP_DESTROYED',
      'Into the Unknown',
      'Your ship was destroyed!',
    ],
    [
      4,
      'PLAYER_DETECTED',
      'Behind Enemy Lines',
      'You were detected by the guards!',
    ],
  ])(
    'displays the correct failure message for level %i: %s',
    (levelId, reason, title, message) => {
      render(
        <FailureScreen
          {...createProps({ levelId, reason })}
        />
      );

      expect(
        screen.getByRole('heading', {
          name: 'Level Failed',
        })
      ).toBeTruthy();

      expect(screen.getByText(title)).toBeTruthy();
      expect(screen.getByText(message)).toBeTruthy();
    }
  );

  it.each([
    'UNKNOWN',
    'UNRECOGNIZED_REASON',
    undefined,
  ])(
    'displays a fallback for reason %s',
    (reason) => {
      render(
        <FailureScreen
          {...createProps({
            levelId: 5,
            reason,
          })}
        />
      );

      expect(
        screen.getByText(
          'Level failed. Please try again.'
        )
      ).toBeTruthy();
    }
  );

  it('requests a new attempt when Try Again is clicked', () => {
    const props = createProps();

    render(<FailureScreen {...props} />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Try Again',
      })
    );

    expect(props.onRetry).toHaveBeenCalledTimes(1);

    expect(props.onReturnToStatus)
      .not.toHaveBeenCalled();
  });

  it('requests navigation back to the map', () => {
    const props = createProps();

    render(<FailureScreen {...props} />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Back to Map',
      })
    );

    expect(props.onReturnToStatus)
      .toHaveBeenCalledTimes(1);

    expect(props.onRetry).not.toHaveBeenCalled();
  });

  it('does not display performance metrics', () => {
    render(<FailureScreen {...createProps()} />);

    expect(
      screen.queryByRole('region', {
        name: 'Performance summary',
      })
    ).toBeNull();
  });

  it('does not offer continuation or save retry', () => {
    render(<FailureScreen {...createProps()} />);

    expect(
      screen.queryByRole('button', {
        name: 'Next Level',
      })
    ).toBeNull();

    expect(
      screen.queryByRole('button', {
        name: 'Retry Save',
      })
    ).toBeNull();
  });

  it('disables retry when the callback is missing', () => {
    render(
      <FailureScreen
        {...createProps({ onRetry: undefined })}
      />
    );

    expect(
      screen.getByRole('button', {
        name: 'Try Again',
      }).disabled
    ).toBe(true);
  });

  it('disables returning when the callback is missing', () => {
    render(
      <FailureScreen
        {...createProps({
          onReturnToStatus: undefined,
        })}
      />
    );

    expect(
      screen.getByRole('button', {
        name: 'Back to Map',
      }).disabled
    ).toBe(true);
  });

  it('handles an invalid level safely', () => {
    render(
      <FailureScreen
        {...createProps({ levelId: 6 })}
      />
    );

    expect(screen.getByRole('alert')).toBeTruthy();

    expect(
      screen.queryByRole('button', {
        name: 'Try Again',
      })
    ).toBeNull();
  });
});


describe('Failure reason and level consistency', () => {
  it.each([
    [2, 'PIRATES_ESCAPED'],
    [3, 'SHIP_FLOODED'],
    [4, 'SHIP_CRITICAL_DAMAGE'],
    [1, 'SHIP_DESTROYED'],
    [5, 'PLAYER_DETECTED'],
  ])(
    'uses a fallback for level %i and reason %s',
    (levelId, reason) => {
      render(
        <FailureScreen
          {...createProps({ levelId, reason })}
        />
      );

      expect(
        screen.getByText(
          'Level failed. Please try again.'
        )
      ).toBeTruthy();

      expect(
        screen.getByRole('button', {
          name: 'Try Again',
        }).disabled
      ).toBe(false);
    }
  );

  it.each(['constructor', 'toString', null])(
    'handles an unsupported reason safely: %s',
    (reason) => {
      render(
        <FailureScreen
          {...createProps({ reason })}
        />
      );

      expect(
        screen.getByText(
          'Level failed. Please try again.'
        )
      ).toBeTruthy();
    }
  );
});
