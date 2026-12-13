
// @vitest-environment jsdom

import { afterEach, describe, expect, it } from 'vitest';
import {
  cleanup,
  render,
  screen,
} from '@testing-library/react';

import Panel from './Panel';
import Button from './Button';

afterEach(cleanup);

describe('Panel', () => {
  it('renders its children', () => {
    render(
      <Panel>
        <h2>Mission Briefing</h2>
        <p>Complete your mission.</p>
      </Panel>
    );

    expect(
      screen.getByRole('heading', {
        name: 'Mission Briefing',
      })
    ).toBeTruthy();

    expect(
      screen.getByText('Complete your mission.')
    ).toBeTruthy();
  });

  it('uses the result variant by default', () => {
    render(<Panel data-testid="panel" />);

    expect(
      screen.getByTestId('panel')
        .getAttribute('data-variant')
    ).toBe('result');
  });

  it.each([
    'result',
    'nautical',
    'nautical-vertical',
    'about',
    'parchment',
    'pause',
    'profile',
  ])('supports the %s variant', (variant) => {
    render(
      <Panel
        variant={variant}
        data-testid="panel"
      />
    );

    expect(
      screen.getByTestId('panel')
        .getAttribute('data-variant')
    ).toBe(variant);
  });

  it('supports custom CSS classes', () => {
    render(
      <Panel
        className="custom-panel"
        data-testid="panel"
      />
    );

    expect(
      screen.getByTestId('panel')
        .classList.contains('custom-panel')
    ).toBe(true);
  });

  it('forwards accessibility attributes', () => {
    render(
      <Panel
        role="region"
        aria-label="Mission instructions"
      />
    );

    expect(
      screen.getByRole('region', {
        name: 'Mission instructions',
      })
    ).toBeTruthy();
  });

  it('supports shared Button components', () => {
    render(
      <Panel>
        <Button>Start Mission</Button>
      </Panel>
    );

    expect(
      screen.getByRole('button', {
        name: 'Start Mission',
      })
    ).toBeTruthy();
  });

  it('supports a custom content class', () => {
  render(
    <Panel contentClassName="custom-content">
      <span>Mission content</span>
    </Panel>
  );

  expect(
    screen.getByText('Mission content')
      .parentElement.classList.contains('custom-content')
  ).toBe(true);
});
});
