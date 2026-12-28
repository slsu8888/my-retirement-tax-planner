import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { App } from '../App';

// Mock ResizeObserver for Recharts ResponsiveContainer in jsdom
class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', MockResizeObserver);

describe('App UI Integration & Navigation', () => {
  it('renders header, disclaimer, Profile & Income tab, and navigates across all calculator modules', () => {
    render(<App />);

    expect(screen.getByText(/US Retirement Tax Planning Calculator/i)).toBeTruthy();
    expect(screen.getByText(/Personal Profile & Annual Income Inputs/i)).toBeTruthy();
    expect(screen.getByText(/Not Professional Tax Advice/i)).toBeTruthy();

    // Navigate to Federal Tax tab
    fireEvent.click(screen.getByRole('button', { name: /Federal Tax/i }));
    expect(screen.getByText(/Form 1040 Tax Computation Breakdown/i)).toBeTruthy();

    // Navigate to Roth Conversion tab
    fireEvent.click(screen.getByRole('button', { name: /Roth Conversion/i }));
    expect(screen.getByText(/Proposed Roth Conversion Amount/i)).toBeTruthy();

    // Navigate to Medicare IRMAA tab
    fireEvent.click(screen.getByRole('button', { name: /Medicare IRMAA/i }));
    expect(screen.getByText(/Medicare IRMAA Calculator/i)).toBeTruthy();

    // Navigate to RMD Calculator tab
    fireEvent.click(screen.getByRole('button', { name: /RMD Calculator/i }));
    expect(screen.getByText(/Required Minimum Distribution/i)).toBeTruthy();

    // Navigate to Multi-Year Planner tab
    fireEvent.click(screen.getByRole('button', { name: /Multi-Year/i }));
    expect(screen.getByText(/Multi-Year Retirement Planner/i)).toBeTruthy();

    // Navigate to Scenario Comparison tab
    fireEvent.click(screen.getByRole('button', { name: /Scenarios A \/ B \/ C/i }));
    expect(screen.getByText(/Scenario Comparison \(A vs\. B vs\. C\)/i)).toBeTruthy();
  });
});
