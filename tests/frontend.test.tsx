// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter } from 'react-router-dom';
import { BrandMark } from '../src/components/BrandMark';
import { StatusBadge } from '../src/components/StatusBadge';
import { Layout } from '../src/components/Layout';
import { AuthProvider } from '../src/context/AuthContext';
import { AuthPage } from '../src/pages/AuthPage';
import { LandingPage } from '../src/pages/LandingPage';
import { DashboardPage } from '../src/pages/DashboardPage';
import { ReportFormPage } from '../src/pages/ReportFormPage';
import { MatchesPage } from '../src/pages/MatchesPage';
import { MyReportsPage } from '../src/pages/MyReportsPage';
import { NotificationsPage } from '../src/pages/NotificationsPage';
import { VerificationPage } from '../src/pages/VerificationPage';
import { RecoveryPage } from '../src/pages/RecoveryPage';
import { AgentActivityPage } from '../src/pages/AgentActivityPage';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function mockApiRoutes() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
    let data: unknown = [];

    if (url.includes('/api/config')) {
      data = { firebase: {} };
    } else if (url.includes('/api/demo')) {
      data = null;
    } else if (url.includes('/api/dashboard')) {
      data = {
        stats: {
          totalReports: 2,
          lostReports: 1,
          foundReports: 1,
          activeMatches: 1,
          pendingVerifications: 0,
          recoveredItems: 0,
          agentRuns: 2,
        },
        recentReports: [],
        recentMatches: [],
        unreadNotifications: 1,
        recentAgentLogs: [],
      };
    } else if (url.includes('/api/matches')) {
      data = [
        {
          id: 'mtc_1',
          lostReportId: 'l1',
          foundReportId: 'f1',
          lostOwnerId: 'u1',
          foundOwnerId: 'u2',
          status: 'candidate',
          isDemo: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          breakdown: {
            visualScore: 80,
            semanticScore: 85,
            locationScore: 90,
            timestampScore: 92,
            contradictionPenalty: 0,
            overallScore: 85,
            weightsUsed: { visual: 0.4, semantic: 0.3, location: 0.2, timestamp: 0.1 },
            matchedFactors: ['Same category (Electronics)'],
            contradictions: [],
            uncertaintyNotes: [],
            explanation: 'Match score 85%',
          },
          lostReport: {
            id: 'l1',
            type: 'lost',
            ownerId: 'u1',
            ownerName: 'Ananya',
            itemName: 'Sony Headphones',
            category: 'Electronics',
            description: 'Black headphones',
            color: 'Black',
            brand: 'Sony',
            campusLocation: 'Central Library',
            eventTime: new Date().toISOString(),
            distinguishingAttributes: '',
            hasImage: false,
            imageStorageKey: null,
            imageMimeType: null,
            perception: null,
            status: 'matched',
            isDemo: false,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          foundReport: {
            id: 'f1',
            type: 'found',
            ownerId: 'u2',
            ownerName: 'Rohan',
            itemName: 'Headphones in Case',
            category: 'Electronics',
            description: 'Black Sony headphones',
            color: 'Black',
            brand: 'Sony',
            campusLocation: 'Central Library',
            eventTime: new Date().toISOString(),
            distinguishingAttributes: '',
            hasImage: false,
            imageStorageKey: null,
            imageMimeType: null,
            perception: null,
            status: 'matched',
            isDemo: false,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        },
      ];
    }

    return new Response(JSON.stringify({ success: true, data }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
}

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

  it('renders LandingPage with primary landmarks, heading hierarchy, and action links', async () => {
    mockApiRoutes();
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    );
    expect(
      await screen.findByRole('heading', { level: 1, name: /Lost doesn't mean gone/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Report a lost item/i })).toHaveAttribute('href', '/report-lost');
    expect(screen.getByRole('link', { name: /Report a found item/i })).toHaveAttribute('href', '/report-found');
    expect(screen.getByRole('button', { name: /Explore an interactive demo/i })).toBeInTheDocument();
  });

  it('renders AuthPage with accessible mode switches and awaits async config cleanly', async () => {
    mockApiRoutes();
    render(
      <AuthProvider>
        <MemoryRouter>
          <AuthPage />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(screen.getByRole('heading', { level: 1, name: /Sign in to your workspace/i })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Continue as Student/i })).toBeInTheDocument();
  });

  it('renders Layout, DashboardPage, MatchesPage, ReportFormPage, VerificationPage, RecoveryPage, NotificationsPage, MyReportsPage, and AgentActivityPage cleanly', async () => {
    mockApiRoutes();
    render(
      <AuthProvider>
        <MemoryRouter>
          <Layout>
            <DashboardPage />
          </Layout>
        </MemoryRouter>
      </AuthProvider>
    );
    expect(await screen.findByRole('heading', { level: 1, name: /Your recovery workspace/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Skip to main content/i })).toBeInTheDocument();
    cleanup();

    mockApiRoutes();
    render(
      <AuthProvider>
        <MemoryRouter>
          <MatchesPage />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(await screen.findByText(/Match score — not proof of ownership/i)).toBeInTheDocument();
    expect(screen.getAllByText('85%').length).toBeGreaterThanOrEqual(1);
    cleanup();

    mockApiRoutes();
    render(
      <AuthProvider>
        <MemoryRouter>
          <ReportFormPage type="found" />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(await screen.findByRole('heading', { level: 1, name: /I found something/i })).toBeInTheDocument();
    expect(screen.getByText(/Private ownership evidence/i)).toBeInTheDocument();
    cleanup();

    mockApiRoutes();
    render(
      <AuthProvider>
        <MemoryRouter>
          <VerificationPage />
          <RecoveryPage />
          <NotificationsPage />
          <MyReportsPage />
          <AgentActivityPage />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(await screen.findByRole('heading', { level: 1, name: /Ownership verification/i })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 1, name: /Recovery center/i })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 1, name: /Notifications/i })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 1, name: /My reports/i })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 1, name: /Agent activity center/i })).toBeInTheDocument();
  });
});
