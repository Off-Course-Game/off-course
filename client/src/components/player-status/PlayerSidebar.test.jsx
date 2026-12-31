// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';

import PlayerSidebar from './PlayerSidebar.jsx';
import { AUTH_RULES } from '../../config/authConfig.js';
import { STAGES } from './stageData.js';

afterEach(cleanup);

const MID_PROGRESS = {
  1: 'completed',
  2: 'completed',
  3: 'completed',
  4: 'available',
  5: 'locked',
};

function renderSidebar(props = {}) {
  return render(
    <PlayerSidebar
      characterName="Marina"
      levelStatuses={MID_PROGRESS}
      selectedStage={4}
      {...props}
    />,
  );
}

function startEditing() {
  fireEvent.click(screen.getByRole('button', { name: /edit profile/i }));
  return screen.getByRole('textbox', { name: 'Character name' });
}

function enterName(value) {
  const input = startEditing();
  fireEvent.change(input, { target: { value } });
  return input;
}

function saveName() {
  fireEvent.click(screen.getByRole('button', { name: /^save$/i }));
}

describe('PlayerSidebar', () => {
  it.each([
    [{}, 0, 'Progress Unavailable'],
    [{ 1: 'available' }, 0, 'The Burning Trail'],
    [MID_PROGRESS, 3, 'Behind Enemy Lines'],
    [
      Object.fromEntries(STAGES.map(({ id }) => [id, 'completed'])),
      STAGES.length,
      'Journey Complete',
    ],
  ])('shows correct journey progress for %j', (levelStatuses, completed, worldName) => {
    renderSidebar({ levelStatuses });

    expect(screen.getByText(`${completed} of ${STAGES.length}`)).toBeTruthy();
    expect(screen.getByText(worldName)).toBeTruthy();
  });

  it('allows only an available stage to be launched from the sidebar', () => {
    const onStageSelect = vi.fn();
    renderSidebar({ onStageSelect });

    const completed = screen.getByRole('button', {
      name: 'Stage 1: The Burning Trail, completed',
    });
    const available = screen.getByRole('button', {
      name: 'Stage 4: Behind Enemy Lines, available',
    });
    const locked = screen.getByRole('button', {
      name: 'Stage 5: More Than Gold, locked',
    });

    expect(completed.disabled).toBe(true);
    expect(locked.disabled).toBe(true);
    expect(available.disabled).toBe(false);
    expect(available.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(completed);
    fireEvent.click(locked);
    fireEvent.click(available);

    expect(onStageSelect).toHaveBeenCalledTimes(1);
    expect(onStageSelect).toHaveBeenCalledWith(4);
  });

  it.each(['Save button', 'Enter key'])(
    'trims and saves the character name using the %s',
    async (method) => {
      const onSaveCharacterName = vi.fn().mockResolvedValue({ success: true });
      renderSidebar({ onSaveCharacterName });

      const input = enterName('  Captain  ');

      if (method === 'Enter key') {
        fireEvent.keyDown(input, { key: 'Enter', repeat: false });
      } else {
        saveName();
      }

      await waitFor(() => {
        expect(onSaveCharacterName).toHaveBeenCalledTimes(1);
        expect(onSaveCharacterName).toHaveBeenCalledWith('Captain');
        expect(screen.queryByRole('textbox', { name: 'Character name' })).toBeNull();
      });

      expect(screen.getByRole('button', { name: /edit profile/i })).toBeTruthy();
    },
  );

  it.each(['', '   '])('rejects an empty or whitespace-only name %j', (name) => {
    const onSaveCharacterName = vi.fn();
    renderSidebar({ onSaveCharacterName });

    enterName(name);
    saveName();

    expect(screen.getByRole('alert').textContent).toContain('Name must contain');
    expect(onSaveCharacterName).not.toHaveBeenCalled();
  });

  it('enforces the shared character name length limit', () => {
    const onSaveCharacterName = vi.fn();
    renderSidebar({ onSaveCharacterName });

    const input = startEditing();
    fireEvent.change(input, {
      target: { value: 'a'.repeat(AUTH_RULES.characterNameMax + 1) },
    });

    expect([...input.value].length).toBeLessThanOrEqual(AUTH_RULES.characterNameMax);
    expect(onSaveCharacterName).not.toHaveBeenCalled();
  });

  it('cancels editing with Escape without saving the draft', () => {
    const onSaveCharacterName = vi.fn();
    renderSidebar({ onSaveCharacterName });

    const input = enterName('New captain');
    fireEvent.keyDown(input, { key: 'Escape' });

    expect(screen.queryByRole('textbox', { name: 'Character name' })).toBeNull();
    expect(screen.getByText('Marina')).toBeTruthy();
    expect(onSaveCharacterName).not.toHaveBeenCalled();
  });

  it('keeps the draft and displays the failure message when saving fails', async () => {
    const onSaveCharacterName = vi.fn().mockResolvedValue({
      success: false,
      message: 'Could not update profile',
    });
    renderSidebar({ onSaveCharacterName });

    enterName('Captain');
    saveName();

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Could not update profile',
    );
    expect(screen.getByRole('textbox', { name: 'Character name' }).value).toBe(
      'Captain',
    );
    expect(screen.getByRole('button', { name: /^save$/i }).disabled).toBe(false);
  });

  it('recovers from an unexpected rejected save request', async () => {
    const onSaveCharacterName = vi.fn().mockRejectedValue(new Error('Network failure'));
    renderSidebar({ onSaveCharacterName });

    enterName('Captain');
    saveName();

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Something went wrong',
    );
    expect(screen.getByRole('textbox', { name: 'Character name' }).disabled).toBe(
      false,
    );
  });

  it('prevents repeated save actions while the first request is pending', async () => {
    let resolveSave;
    const onSaveCharacterName = vi.fn(
      () => new Promise((resolve) => {
        resolveSave = resolve;
      }),
    );
    renderSidebar({ onSaveCharacterName });

    const input = enterName('Captain');
    const saveButton = screen.getByRole('button', { name: /^save$/i });

    fireEvent.click(saveButton);

    expect(input.disabled).toBe(true);
    expect(saveButton.disabled).toBe(true);

    fireEvent.click(saveButton);
    expect(onSaveCharacterName).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveSave({ success: true });
    });

    expect(screen.queryByRole('textbox', { name: 'Character name' })).toBeNull();
  });

  it('delegates instructions, settings and logout actions to the supplied handlers', () => {
    const onOpenInstructions = vi.fn();
    const onOpenSettings = vi.fn();
    const onLogout = vi.fn();

    renderSidebar({ onOpenInstructions, onOpenSettings, onLogout });

    fireEvent.click(screen.getByRole('button', { name: /game instructions/i }));
    fireEvent.click(screen.getByRole('button', { name: /^settings$/i }));
    fireEvent.click(screen.getByRole('button', { name: /log out/i }));

    expect(onOpenInstructions).toHaveBeenCalledTimes(1);
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
    expect(onLogout).toHaveBeenCalledTimes(1);
  });
});
