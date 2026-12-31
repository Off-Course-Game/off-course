// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import WorldMap from './WorldMap.jsx';
import { STAGES } from './stageData.js';

afterEach(cleanup);

function stageButton(stage, status) {
  return screen.getByRole('button', { name: `${stage.name}, ${status}` });
}

function makeProgress(availableId) {
  return Object.fromEntries(
    STAGES.map(({ id }) => [
      id,
      id < availableId ? 'completed' : id === availableId ? 'available' : 'locked',
    ]),
  );
}

describe('WorldMap', () => {
  it.each(STAGES.map(({ id }) => id))(
    'shows the correct progression and launches only available stage %s',
    (availableId) => {
      const statuses = makeProgress(availableId);
      const onStageSelect = vi.fn();

      render(
        <WorldMap
          levelStatuses={statuses}
          selectedStage={availableId}
          onStageSelect={onStageSelect}
        />,
      );

      expect(screen.getAllByRole('button')).toHaveLength(STAGES.length);

      for (const stage of STAGES) {
        const button = stageButton(stage, statuses[stage.id]);
        const isAvailable = stage.id === availableId;

        expect(button.disabled).toBe(!isAvailable);
        expect(button.getAttribute('aria-pressed')).toBe(String(isAvailable));

        fireEvent.click(button);
      }

      expect(onStageSelect).toHaveBeenCalledTimes(1);
      expect(onStageSelect).toHaveBeenCalledWith(availableId);
    },
  );

  it('treats missing and unsupported status values as locked', () => {
    const onStageSelect = vi.fn();

    render(
      <WorldMap
        levelStatuses={{ 1: 'unsupported' }}
        onStageSelect={onStageSelect}
      />,
    );

    for (const stage of STAGES) {
      const button = stageButton(stage, 'locked');
      expect(button.disabled).toBe(true);
      fireEvent.click(button);
    }

    expect(onStageSelect).not.toHaveBeenCalled();
  });

  it('does not launch any stage when the journey is complete', () => {
    const levelStatuses = Object.fromEntries(
      STAGES.map(({ id }) => [id, 'completed']),
    );
    const onStageSelect = vi.fn();

    render(
      <WorldMap
        levelStatuses={levelStatuses}
        onStageSelect={onStageSelect}
      />,
    );

    for (const stage of STAGES) {
      const button = stageButton(stage, 'completed');
      expect(button.disabled).toBe(true);
      fireEvent.click(button);
    }

    expect(onStageSelect).not.toHaveBeenCalled();
  });
});
