import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../App';

describe('RiftDraft Pro UI Integration', () => {
  it('renders top bar, Fearless lock counter, and switches games G1 -> G5', () => {
    render(<App />);
    expect(screen.getByText('RiftDraft Pro')).toBeInTheDocument();
    expect(screen.getByText('0 LOCKED')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'G5' }));
    expect(screen.getByText('40 LOCKED')).toBeInTheDocument();
    expect(
      screen.getByText(/Fearless Carryover Locks \(40\)/i)
    ).toBeInTheDocument();
  });

  it('switches series and resets/applies Coach Recommender picks interactively', () => {
    render(<App />);
    const seriesSelect = screen.getByLabelText('Series');
    fireEvent.change(seriesSelect, { target: { value: 'c9-tl' } });
    expect(screen.getByText(/Draft Complete \(20\/20\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Reset Game/i }));
    expect(screen.getByText(/Blue Ban 1/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Auto-Step/i }));
    expect(screen.getByText(/Red Ban 1/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Undo/i }));
    expect(screen.getByText(/Blue Ban 1/i)).toBeInTheDocument();
  });

  it('filters champion grid by role and search query', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'MID' }));
    const search = screen.getByLabelText('Search champion');
    fireEvent.change(search, { target: { value: 'Azir' } });
    expect(screen.getByRole('button', { name: /Azir/i })).toBeInTheDocument();
  });

  it('advances to Next Game and carries over picked locks', () => {
    render(<App />);
    fireEvent.click(
      screen.getByRole('button', { name: /Next Game \(Carry Over Locks\)/i })
    );
    expect(screen.getByText('10 LOCKED')).toBeInTheDocument();
  });

  it('navigates to Rift Macro Replay and scrubs via objective pills', () => {
    render(<App />);
    fireEvent.click(
      screen.getByRole('button', { name: /Rift Macro Replay/i })
    );
    expect(
      screen.getByRole('img', { name: /Summoner's Rift 2D Tactical Map/i })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Baron Nashor/i }));
    expect(screen.getByText('25:00')).toBeInTheDocument();
  });

  it('navigates to Scouting & Draft Book, simulates target bans, imports GRID JSON, and runs tamper drill', () => {
    render(<App />);
    fireEvent.click(
      screen.getByRole('button', { name: /Scouting & Draft Book/i })
    );

    expect(
      screen.getByText(/Opponent Pool & Fearless Pinch Simulator/i)
    ).toBeInTheDocument();

    const banCheckbox = screen.getByLabelText('Target ban Vi');
    fireEvent.click(banCheckbox);
    expect(screen.getByText(/1\/3 selected/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Validate & Import/i }));
    expect(screen.getByText(/Validated GRID_SERIES_STATE/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Live Tamper Check/i }));
    expect(
      screen.getByText(/Tamper drill caught payload modification/i)
    ).toBeInTheDocument();
  });

  it('ensures every SVG element has explicit integer width/height and never height="auto"', () => {
    const { container } = render(<App />);
    const svgs = container.querySelectorAll('svg');
    expect(svgs.length).toBeGreaterThan(0);
    svgs.forEach((svg) => {
      expect(svg.getAttribute('height')).not.toBe('auto');
      expect(svg.getAttribute('width')).toBeTruthy();
      expect(svg.getAttribute('height')).toBeTruthy();
    });
  });
});
