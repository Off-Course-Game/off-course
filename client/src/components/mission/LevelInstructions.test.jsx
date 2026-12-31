
// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

import LevelInstructions from './LevelInstructions';
import { getLevelContent } from './levelContent';

afterEach(cleanup);

describe('LevelInstructions', () => {
  it.each([1, 2, 3, 4, 5])(
    'renders mission content for level %i',
    (levelId) => {
      const content = getLevelContent(levelId);

      render(<LevelInstructions levelId={levelId} />);

      expect(
        screen.getByRole('heading', {
          name: content.title,
        })
      ).toBeTruthy();

      expect(
        screen.getByText(content.briefing)
      ).toBeTruthy();

      expect(
        screen.getByText(content.objective)
      ).toBeTruthy();

      for (const instruction of content.instructions) {
        expect(
          screen.getByText(instruction)
        ).toBeTruthy();
      }
    }
  );

  it('disables start while the mission is not ready', () => {
    const onStart = vi.fn();

    render(
      <LevelInstructions
        levelId={1}
        isReady={false}
        onStart={onStart}
      />
    );

    const button = screen.getByRole('button', {
      name: 'Start Mission',
    });

    expect(button.disabled).toBe(true);

    fireEvent.click(button);

    expect(onStart).not.toHaveBeenCalled();
  });

  it('displays a loading message while preparing', () => {
    render(<LevelInstructions levelId={1} />);

    expect(
      screen.getByRole('status').textContent
    ).toBe('Preparing mission...');
  });

  it('enables start when the mission is ready', () => {
    const onStart = vi.fn();

    render(
      <LevelInstructions
        levelId={2}
        isReady
        onStart={onStart}
      />
    );

    const button = screen.getByRole('button', {
      name: 'Start Mission',
    });

    expect(button.disabled).toBe(false);

    fireEvent.click(button);

    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('enables start after readiness changes', () => {
    const onStart = vi.fn();

    const { rerender } = render(
      <LevelInstructions
        levelId={3}
        isReady={false}
        onStart={onStart}
      />
    );

    rerender(
      <LevelInstructions
        levelId={3}
        isReady
        onStart={onStart}
      />
    );

    expect(
      screen.getByRole('button', {
        name: 'Start Mission',
      }).disabled
    ).toBe(false);

    expect(
      screen.queryByRole('status')
    ).toBeNull();
  });

  it('does not enable start without a handler', () => {
    render(
      <LevelInstructions
        levelId={1}
        isReady
      />
    );

    expect(
      screen.getByRole('button', {
        name: 'Start Mission',
      }).disabled
    ).toBe(true);
  });

  it('calls onBack when returning to the menu', () => {
    const onBack = vi.fn();

    render(
      <LevelInstructions
        levelId={4}
        onBack={onBack}
      />
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Return to Menu',
      })
    );

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('renders the provided controls', () => {
    render(
      <LevelInstructions
        levelId={1}
        controls={[
          { key: 'Arrow Keys', action: 'Move' },
          { key: 'E', action: 'Interact' },
        ]}
      />
    );

    expect(
      screen.getByRole('heading', {
        name: 'Controls',
      })
    ).toBeTruthy();

    expect(screen.getByText('Arrow Keys')).toBeTruthy();
    expect(screen.getByText('Move')).toBeTruthy();

    expect(screen.getByText('E')).toBeTruthy();
    expect(screen.getByText('Interact')).toBeTruthy();
  });

  it('does not display an empty controls section', () => {
    render(<LevelInstructions levelId={1} controls={[]} />);

    expect(
      screen.queryByRole('heading', {
        name: 'Controls',
      })
    ).toBeNull();
  });

  it('prevents starting an invalid mission', () => {
    const onStart = vi.fn();

    render(
      <LevelInstructions
        levelId={6}
        isReady
        onStart={onStart}
      />
    );

    expect(screen.getByRole('alert')).toBeTruthy();

    expect(
      screen.queryByRole('button', {
        name: 'Start Mission',
      })
    ).toBeNull();

    expect(onStart).not.toHaveBeenCalled();
  });

  it('allows returning from an invalid mission', () => {
    const onBack = vi.fn();

    render(
      <LevelInstructions
        levelId={0}
        onBack={onBack}
      />
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Return to Menu',
      })
    );

    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
