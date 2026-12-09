// @vitest-environment jsdom
import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter } from 'react-router-dom';
import { BrandMark } from '../src/components/BrandMark';
import { StatusBadge } from '../src/components/StatusBadge';
import { AuthProvider } from '../src/context/AuthContext';
import { AuthPage } from '../src/pages/AuthPage';
import { LandingPage } from '../src/pages/LandingPage';

describe('ReclaimAI Frontend Component & Accessibility Suite', () => {
  it('renders BrandMark and accessible StatusBadge text without relying on color alone', () => {
    render(
      <div>
        <BrandMark />
        <StatusBadge status="code_issued" />
        <StatusBadge status="recovered" />
      </div>
    );
    expect(screen.getByText(/reclaim/i)).toBeInTheDocument();
    expect(screen.getByText('Ready for pickup')).toBeInTheDocument();
    expect(screen.getByText('recovered')).toBeInTheDocument();
  });

  it('renders LandingPage with primary landmarks, heading hierarchy, and action links', () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    );
    expect(
      screen.getByRole('heading', { level: 1, name: /Lost doesn't mean gone/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Report a lost item/i })).toHaveAttribute(
      'href',
      '/report-lost'
    );
    expect(screen.getByRole('link', { name: /I found something/i })).toHaveAttribute(
      'href',
      '/report-found'
    );
    expect(
      screen.getByRole('button', { name: /Explore an interactive demo/i })
    ).toBeInTheDocument();
  });

  it('renders AuthPage with accessible mode switches and campus personas', () => {
    render(
      <AuthProvider>
        <MemoryRouter>
          <AuthPage />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(
      screen.getByRole('heading', { level: 1, name: /Sign in to your workspace/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign in/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Create account/i })).toBeInTheDocument();
  });
});
