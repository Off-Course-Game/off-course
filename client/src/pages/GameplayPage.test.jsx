// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

import GameplayPage from './GameplayPage.jsx';

vi.mock('../mocks/mockProgress.js', () => ({
  MOCK_LEVEL_STATUSES: {
    1: 'completed',
    2: 'completed',
    3: 'completed',
    4: 'available',
    5: 'locked',
  },
}));

afterEach(cleanup);

function renderGameplay(levelId) {
  return render(
    <MemoryRouter initialEntries={[`/gameplay/${levelId}`]}>
      <Routes>
        <Route path="/gameplay/:levelId" element={<GameplayPage />} />
        <Route path="/status" element={<h1>Player Status</h1>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('GameplayPage', () => {
  it('renders the available stage', () => {
    renderGameplay(4);

    expect(
      screen.getByRole('heading', { name: 'Behind Enemy Lines' })
    ).toBeTruthy();
  });

  it.each([1, 2, 3, 5, 99, 'invalid'])(
    'redirects unavailable or invalid stage %s to player status',
    async (levelId) => {
      renderGameplay(levelId);

      expect(
        await screen.findByRole('heading', { name: 'Player Status' })
      ).toBeTruthy();

      expect(
        screen.queryByRole('button', { name: 'BACK TO MAP' })
      ).toBeNull();
    }
  );

  it('returns to the player status screen when clicking Back to Map', async () => {
    renderGameplay(4);

    fireEvent.click(
      screen.getByRole('button', { name: 'BACK TO MAP' })
    );

    expect(
      await screen.findByRole('heading', { name: 'Player Status' })
    ).toBeTruthy();
  });
});