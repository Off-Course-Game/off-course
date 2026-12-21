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
  within,
} from '@testing-library/react';

import VictoryScreen from './VictoryScreen';

afterEach(cleanup);

function createProgress() {
  return {
    currentLevel: 5,
    completedLevels: [1, 2, 3, 4, 5],
    gameCompleted: true,

    shipState: {
      shipIntegrity: 85,
    },

    levelResults: [
      {
        levelId: 1,
        metrics: {
          score: 150,
          stones: 3,
        },
      },
      {
        levelId: 2,
        metrics: {
          shipIntegrity: 85,
          waterLevel: 10,
          shipReady: true,
        },
      },
      {
        levelId: 3,
        metrics: {
          shipIntegrity: 75,
        },
      },
      {
        levelId: 4,
        metrics: {
          mapCollected: true,
        },
      },
      {
        levelId: 5,
        metrics: {
          puzzlesSolved: 4,
          puzzleProgress: 100,
          treasureReady: true,
        },
      },
    ],
  };
}

function createProps(overrides = {}) {
  return {
    progress: createProgress(),
    onReturnToStatus: vi.fn(),
    ...overrides,
  };
}

describe('VictoryScreen', () => {
  it('displays victory immediately after confirmed completion', () => {
    render(<VictoryScreen {...createProps()} />);

    expect(
      screen.getByRole('heading', {
        name: 'Journey Complete',
      })
    ).toBeTruthy();
  });

  it('displays the completion message', () => {
    render(<VictoryScreen {...createProps()} />);

    expect(
      screen.getByText(
        'You uncovered the truth beyond the treasure.'
      )
    ).toBeTruthy();
  });

  it('displays all confirmed achievements', () => {
    render(<VictoryScreen {...createProps()} />);

    expect(
      screen.getByText('All 5 Levels Completed')
    ).toBeTruthy();

    expect(
      screen.getByText('Map Fragment Recovered')
    ).toBeTruthy();

    expect(
      screen.getByText('Treasure Discovered')
    ).toBeTruthy();
  });

  it('displays the saved final metrics', () => {
    render(<VictoryScreen {...createProps()} />);

    expect(screen.getByText('5/5')).toBeTruthy();
    expect(screen.getByText('150')).toBeTruthy();
    expect(screen.getByText('75%')).toBeTruthy();
    expect(screen.getByText('4')).toBeTruthy();
  });

  it('displays level 3 integrity instead of level 2 shipState', () => {
    render(<VictoryScreen {...createProps()} />);

    expect(
      screen.getByText('Ship Integrity (Level 3)')
    ).toBeTruthy();

    expect(screen.getByText('75%')).toBeTruthy();
    expect(screen.queryByText('85%')).toBeNull();
  });

  it('updates the displayed metrics from progress', () => {
    const props = createProps();

    const { rerender } = render(
      <VictoryScreen {...props} />
    );

    const updatedProgress = createProgress();

    updatedProgress.levelResults[0].metrics.score = 275;

    updatedProgress.levelResults[2].metrics.shipIntegrity = 90;

    updatedProgress.levelResults[4].metrics.puzzlesSolved = 6;

    rerender(
      <VictoryScreen
        {...props}
        progress={updatedProgress}
      />
    );

    expect(screen.getByText('275')).toBeTruthy();
    expect(screen.getByText('90%')).toBeTruthy();
    expect(screen.getByText('6')).toBeTruthy();

    expect(screen.queryByText('150')).toBeNull();
    expect(screen.queryByText('75%')).toBeNull();
  });

  it('does not display victory for an unfinished game', () => {
    const progress = createProgress();

    progress.gameCompleted = false;

    render(
      <VictoryScreen
        {...createProps({ progress })}
      />
    );

    expect(
      screen.queryByRole('heading', {
        name: 'Journey Complete',
      })
    ).toBeNull();

    expect(
      screen.queryByRole('button', {
        name: 'Return to Map',
      })
    ).toBeNull();
  });

  it('does not display victory without progress', () => {
    render(
      <VictoryScreen
        {...createProps({ progress: undefined })}
      />
    );

    expect(
      screen.queryByRole('heading', {
        name: 'Journey Complete',
      })
    ).toBeNull();
  });

  it('does not display victory with incomplete level results', () => {
    const progress = createProgress();

    progress.levelResults.pop();

    render(
      <VictoryScreen
        {...createProps({ progress })}
      />
    );

    expect(
      screen.queryByRole('heading', {
        name: 'Journey Complete',
      })
    ).toBeNull();
  });

  it('requests navigation when Return to Map is clicked', () => {
    const props = createProps();

    render(<VictoryScreen {...props} />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Return to Map',
      })
    );

    expect(
      props.onReturnToStatus
    ).toHaveBeenCalledTimes(1);
  });

  it('disables returning when the callback is missing', () => {
    render(
      <VictoryScreen
        {...createProps({
          onReturnToStatus: undefined,
        })}
      />
    );

    expect(
      screen.getByRole('button', {
        name: 'Return to Map',
      }).disabled
    ).toBe(true);
  });

  it('does not display the removed final letter flow', () => {
    render(<VictoryScreen {...createProps()} />);

    expect(
      screen.queryByText('The Final Letter')
    ).toBeNull();

    expect(
      screen.queryByRole('button', {
        name: 'Read Final Letter',
      })
    ).toBeNull();

    expect(
      screen.queryByRole('button', {
        name: 'Continue',
      })
    ).toBeNull();
  });

  it('only offers returning to the map', () => {
    render(<VictoryScreen {...createProps()} />);

    const victory = screen.getByRole('region', {
      name: 'Victory screen',
    });

    const buttons = within(victory).getAllByRole('button');

    expect(buttons).toHaveLength(1);

    expect(buttons[0].textContent).toContain(
      'Return to Map'
    );
  });

  it('does not display a next level or replay button', () => {
    render(<VictoryScreen {...createProps()} />);

    expect(
      screen.queryByRole('button', {
        name: 'Next Level',
      })
    ).toBeNull();

    expect(
      screen.queryByRole('button', {
        name: 'Try Again',
      })
    ).toBeNull();
  });

  it('displays the discovered treasure', () => {
    render(<VictoryScreen {...createProps()} />);

    const treasure = screen.getByRole('img', {
      name: 'The discovered treasure',
    });

    expect(
      treasure.getAttribute('src')
    ).toBe('/assets/ui/victory/treasure-open.webp');
  });
});
