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

import SuccessScreen from './SuccessScreen';

afterEach(cleanup);

function createProps(overrides = {}) {
  return {
    levelId: 3,

    result: {
      metrics: {
        shipIntegrity: 70,
      },
    },

    saveStatus: 'SAVED',

    progress: {
      currentLevel: 4,
      completedLevels: [1, 2, 3],
      gameCompleted: false,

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
      ],
    },

    canRetrySave: false,

    onNextLevel: vi.fn(),
    onRetrySave: vi.fn(),
    onReturnToStatus: vi.fn(),

    ...overrides,
  };
}

describe('SuccessScreen', () => {
  it.each(['IDLE', 'SAVING'])(
    'disables navigation during %s',
    (saveStatus) => {
      const props = createProps({ saveStatus });

      render(<SuccessScreen {...props} />);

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

      expect(props.onNextLevel).not.toHaveBeenCalled();
      expect(props.onReturnToStatus)
        .not.toHaveBeenCalled();
    }
  );

  it('displays the saving message', () => {
    render(
      <SuccessScreen
        {...createProps({ saveStatus: 'SAVING' })}
      />
    );

    expect(
      screen.getByText('Saving your progress...')
    ).toBeTruthy();
  });

  it('enables the next level after server confirmation', () => {
    const props = createProps();

    render(<SuccessScreen {...props} />);

    const next = screen.getByRole('button', {
      name: 'Next Level',
    });

    expect(next.disabled).toBe(false);

    fireEvent.click(next);

    expect(props.onNextLevel).toHaveBeenCalledTimes(1);
  });

  it('allows returning after server confirmation', () => {
    const props = createProps();

    render(<SuccessScreen {...props} />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Back to Map',
      })
    );

    expect(props.onReturnToStatus)
      .toHaveBeenCalledTimes(1);
  });

  it('displays the saved confirmation message', () => {
    render(<SuccessScreen {...createProps()} />);

    expect(
      screen.getByText('Progress saved successfully.')
    ).toBeTruthy();
  });

  it('uses the saved metrics after confirmation', () => {
    render(<SuccessScreen {...createProps()} />);

    expect(screen.getByText('75%')).toBeTruthy();

    expect(screen.queryByText('70%')).toBeNull();
    expect(screen.queryByText('85%')).toBeNull();
  });

  it('uses the mission result while saving', () => {
    render(
      <SuccessScreen
        {...createProps({ saveStatus: 'SAVING' })}
      />
    );

    expect(screen.getByText('70%')).toBeTruthy();

    expect(screen.queryByText('75%')).toBeNull();
  });

  it('blocks continuation when progress is missing', () => {
    render(
      <SuccessScreen
        {...createProps({ progress: undefined })}
      />
    );

    expect(
      screen.getByRole('button', {
        name: 'Next Level',
      }).disabled
    ).toBe(true);

    expect(
      screen.getByText(
        'Progress confirmation is unavailable.'
      )
    ).toBeTruthy();
  });

  it('blocks continuation when the level is not completed', () => {
    const props = createProps();

    props.progress.completedLevels = [1, 2];

    render(<SuccessScreen {...props} />);

    expect(
      screen.getByRole('button', {
        name: 'Next Level',
      }).disabled
    ).toBe(true);
  });

  it('blocks continuation when the saved result is missing', () => {
    const props = createProps();

    props.progress.levelResults =
      props.progress.levelResults.filter(
        (entry) => entry.levelId !== 3
      );

    render(<SuccessScreen {...props} />);

    expect(
      screen.getByRole('button', {
        name: 'Next Level',
      }).disabled
    ).toBe(true);
  });

  it('blocks continuation when currentLevel is incorrect', () => {
    const props = createProps();

    props.progress.currentLevel = 3;

    render(<SuccessScreen {...props} />);

    expect(
      screen.getByRole('button', {
        name: 'Next Level',
      }).disabled
    ).toBe(true);
  });

  it('updates navigation when server confirmation arrives', () => {
    const props = createProps();

    const { rerender } = render(
      <SuccessScreen
        {...props}
        saveStatus="SAVING"
      />
    );

    expect(
      screen.getByRole('button', {
        name: 'Next Level',
      }).disabled
    ).toBe(true);

    rerender(
      <SuccessScreen
        {...props}
        saveStatus="SAVED"
      />
    );

    expect(
      screen.getByRole('button', {
        name: 'Next Level',
      }).disabled
    ).toBe(false);
  });

  it('allows retrying a failed save when permitted', () => {
    const props = createProps({
      saveStatus: 'SAVE_FAILED',
      canRetrySave: true,
    });

    render(<SuccessScreen {...props} />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Retry Save',
      })
    );

    expect(props.onRetrySave)
      .toHaveBeenCalledTimes(1);

    expect(
      screen.queryByRole('button', {
        name: 'Next Level',
      })
    ).toBeNull();
  });

  it('does not offer retry when retry is forbidden', () => {
    render(
      <SuccessScreen
        {...createProps({
          saveStatus: 'SAVE_FAILED',
          canRetrySave: false,
        })}
      />
    );

    expect(
      screen.queryByRole('button', {
        name: 'Retry Save',
      })
    ).toBeNull();

    expect(
      screen.getByRole('button', {
        name: 'Next Level',
      }).disabled
    ).toBe(true);
  });

  it('shows a warning before leaving after a failed save', () => {
    const props = createProps({
      saveStatus: 'SAVE_FAILED',
    });

    render(<SuccessScreen {...props} />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Back to Map',
      })
    );

    expect(
      screen.getByRole('region', {
        name: 'Exit confirmation',
      })
    ).toBeTruthy();

    expect(props.onReturnToStatus)
      .not.toHaveBeenCalled();
  });

  it('cancels the exit when Stay Here is clicked', () => {
    const props = createProps({
      saveStatus: 'SAVE_FAILED',
    });

    render(<SuccessScreen {...props} />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Back to Map',
      })
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Stay Here',
      })
    );

    expect(
      screen.queryByRole('region', {
        name: 'Exit confirmation',
      })
    ).toBeNull();

    expect(props.onReturnToStatus)
      .not.toHaveBeenCalled();
  });

  it('allows leaving after explicit confirmation', () => {
    const props = createProps({
      saveStatus: 'SAVE_FAILED',
    });

    render(<SuccessScreen {...props} />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Back to Map',
      })
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Leave Anyway',
      })
    );

    expect(props.onReturnToStatus)
      .toHaveBeenCalledTimes(1);
  });

  it.each(['IDLE', 'SAVING', 'SAVED', 'SAVE_FAILED'])(
    'never offers a sixth level during %s',
    (saveStatus) => {
      render(
        <SuccessScreen
          {...createProps({
            levelId: 5,
            saveStatus,
          })}
        />
      );

      expect(
        screen.queryByRole('button', {
          name: 'Next Level',
        })
      ).toBeNull();
    }
  );

  it('disables continuation without a callback', () => {
    render(
      <SuccessScreen
        {...createProps({ onNextLevel: undefined })}
      />
    );

    expect(
      screen.getByRole('button', {
        name: 'Next Level',
      }).disabled
    ).toBe(true);
  });

  it('handles an invalid level safely', () => {
    render(
      <SuccessScreen
        {...createProps({ levelId: 6 })}
      />
    );

    expect(
      screen.getByRole('alert')
    ).toBeTruthy();

    expect(
      screen.queryByRole('button', {
        name: 'Next Level',
      })
    ).toBeNull();
  });
});


describe('SuccessScreen edge cases', () => {
  it('handles null entries in saved results safely', () => {
    const props = createProps();

    props.progress.levelResults.unshift(null);

    render(<SuccessScreen {...props} />);

    expect(screen.getByText('75%')).toBeTruthy();

    expect(
      screen.getByRole('button', {
        name: 'Next Level',
      }).disabled
    ).toBe(false);
  });

  it('blocks continuation when saved results contain no valid match', () => {
    const props = createProps();

    props.progress.levelResults = [null, undefined];

    render(<SuccessScreen {...props} />);

    expect(
      screen.getByRole('button', {
        name: 'Next Level',
      }).disabled
    ).toBe(true);

    expect(
      screen.getByRole('button', {
        name: 'Back to Map',
      }).disabled
    ).toBe(true);

    expect(
      screen.getByText(
        'Progress confirmation is unavailable.'
      )
    ).toBeTruthy();
  });

  it('resets the exit warning when the save status changes', () => {
    const props = createProps({
      saveStatus: 'SAVE_FAILED',
    });

    const { rerender } = render(
      <SuccessScreen {...props} />
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Back to Map',
      })
    );

    expect(
      screen.getByRole('region', {
        name: 'Exit confirmation',
      })
    ).toBeTruthy();

    rerender(
      <SuccessScreen
        {...props}
        saveStatus="SAVING"
      />
    );

    expect(
      screen.queryByRole('region', {
        name: 'Exit confirmation',
      })
    ).toBeNull();

    expect(
      screen.getByRole('button', {
        name: 'Back to Map',
      }).disabled
    ).toBe(true);

    rerender(
      <SuccessScreen
        {...props}
        saveStatus="SAVE_FAILED"
      />
    );

    expect(
      screen.queryByRole('region', {
        name: 'Exit confirmation',
      })
    ).toBeNull();

    expect(
      screen.getByRole('button', {
        name: 'Back to Map',
      }).disabled
    ).toBe(false);

    expect(props.onReturnToStatus)
      .not.toHaveBeenCalled();
  });

  it('resets the exit warning when the level changes', () => {
    const props = createProps({
      saveStatus: 'SAVE_FAILED',
    });

    const { rerender } = render(
      <SuccessScreen {...props} />
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Back to Map',
      })
    );

    expect(
      screen.getByRole('region', {
        name: 'Exit confirmation',
      })
    ).toBeTruthy();

    rerender(
      <SuccessScreen
        {...props}
        levelId={4}
      />
    );

    expect(
      screen.queryByRole('region', {
        name: 'Exit confirmation',
      })
    ).toBeNull();
  });

  it('disables confirmed exit if the callback becomes invalid', () => {
    const props = createProps({
      saveStatus: 'SAVE_FAILED',
    });

    const { rerender } = render(
      <SuccessScreen {...props} />
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Back to Map',
      })
    );

    rerender(
      <SuccessScreen
        {...props}
        onReturnToStatus="invalid"
      />
    );

    const leave = screen.getByRole('button', {
      name: 'Leave Anyway',
    });

    expect(leave.disabled).toBe(true);

    fireEvent.click(leave);

    expect(props.onReturnToStatus)
      .not.toHaveBeenCalled();
  });

  it.each([
    'UNKNOWN',
    'constructor',
    'toString',
    null,
  ])(
    'handles an unsupported save status safely: %s',
    (saveStatus) => {
      render(
        <SuccessScreen
          {...createProps({ saveStatus })}
        />
      );

      expect(
        screen.getByText(
          'Progress confirmation is unavailable.'
        )
      ).toBeTruthy();

      expect(
        screen.getByRole('button', {
          name: 'Next Level',
        }).disabled
      ).toBe(true);

      expect(
        screen.getByRole('button', {
          name: 'Back to Map',
        }).disabled
      ).toBe(true);

      expect(
        screen.queryByRole('button', {
          name: 'Retry Save',
        })
      ).toBeNull();
    }
  );

  function createFinalLevelProps() {
    const props = createProps({
      levelId: 5,
      result: {
        metrics: {
          puzzlesSolved: 3,
          puzzleProgress: 75,
          treasureReady: false,
        },
      },
    });

    props.progress.currentLevel = 5;
    props.progress.gameCompleted = true;
    props.progress.completedLevels = [1, 2, 3, 4, 5];

    props.progress.levelResults.push(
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
      }
    );

    return props;
  }

  it('confirms the final level using saved progress', () => {
    const props = createFinalLevelProps();

    render(<SuccessScreen {...props} />);

    expect(
      screen.getByText('Progress saved successfully.')
    ).toBeTruthy();

    expect(screen.getByText('100%')).toBeTruthy();
    expect(screen.queryByText('75%')).toBeNull();

    expect(
      screen.queryByRole('button', {
        name: 'Next Level',
      })
    ).toBeNull();

    const back = screen.getByRole('button', {
      name: 'Back to Map',
    });

    expect(back.disabled).toBe(false);

    fireEvent.click(back);

    expect(props.onReturnToStatus)
      .toHaveBeenCalledTimes(1);
  });

  it('does not confirm level 5 without game completion', () => {
    const props = createFinalLevelProps();

    props.progress.gameCompleted = false;

    render(<SuccessScreen {...props} />);

    expect(
      screen.getByText(
        'Progress confirmation is unavailable.'
      )
    ).toBeTruthy();

    expect(
      screen.getByRole('button', {
        name: 'Back to Map',
      }).disabled
    ).toBe(true);

    expect(
      screen.queryByRole('button', {
        name: 'Next Level',
      })
    ).toBeNull();
  });

  it('does not confirm a final level with currentLevel 6', () => {
    const props = createFinalLevelProps();

    props.progress.currentLevel = 6;

    render(<SuccessScreen {...props} />);

    expect(
      screen.getByText(
        'Progress confirmation is unavailable.'
      )
    ).toBeTruthy();

    expect(
      screen.getByRole('button', {
        name: 'Back to Map',
      }).disabled
    ).toBe(true);

    expect(
      screen.queryByRole('button', {
        name: 'Next Level',
      })
    ).toBeNull();
  });
  it('handles NaN levelId without a render loop', () => {
    render(
      <SuccessScreen
        {...createProps({ levelId: NaN })}
      />
    );

    expect(screen.getByRole('alert').textContent).toBe(
      'The mission result could not be displayed.'
    );
  });

  it('handles NaN saveStatus without a render loop', () => {
    render(
      <SuccessScreen
        {...createProps({ saveStatus: NaN })}
      />
    );

    expect(
      screen.getByText('Progress confirmation is unavailable.')
    ).toBeTruthy();

    expect(
      screen.getByRole('button', { name: /next level/i })
        .disabled
    ).toBe(true);

    expect(
      screen.getByRole('button', { name: /back to map/i })
        .disabled
    ).toBe(true);
  });
});
