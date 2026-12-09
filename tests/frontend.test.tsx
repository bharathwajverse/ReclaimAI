// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter } from 'react-router-dom';
import { BrandMark } from '../src/components/BrandMark';
import { StatusBadge } from '../src/components/StatusBadge';
import { Layout } from '../src/components/Layout';
import { ImageDropzone } from '../src/components/ImageDropzone';
import { AuthorizedImage } from '../src/components/AuthorizedImage';
import { DemoWalkthrough } from '../src/components/DemoWalkthrough';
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
  localStorage.clear();
  vi.restoreAllMocks();
});

function setDevUser(uid = 'u1', displayName = 'Ananya') {
  localStorage.setItem(
    'reclaimai_dev_session',
    JSON.stringify({ uid, email: `${uid}@aurora.edu.in`, displayName, mode: 'local-dev' })
  );
}

const sampleReportLost = {
  id: 'l1',
  type: 'lost' as const,
  ownerId: 'u1',
  ownerName: 'Ananya',
  itemName: 'Sony Headphones',
  category: 'Electronics' as const,
  description: 'Black Sony noise cancelling headphones in matte pouch',
  color: 'Black',
  brand: 'Sony',
  campusLocation: 'Central Library',
  eventTime: new Date().toISOString(),
  distinguishingAttributes: 'Tiny silver sticker near hinge',
  hasImage: true,
  imageStorageKey: 'k1',
  imageMimeType: 'image/webp',
  perception: {
    itemType: 'Headphones',
    primaryColor: 'Black',
    secondaryColors: ['Silver'],
    brand: 'Sony',
    shape: 'Over-ear',
    material: 'Matte Plastic',
    visibleText: ['SONY'],
    accessories: ['Case'],
    distinctiveCharacteristics: ['Silver hinge dot'],
    visualAttributes: ['Over-ear', 'Black'],
    uncertainOrMissing: [],
    confidence: 0.92,
    modelUsed: 'gemini-3.5-flash-lite',
    cachedAt: new Date().toISOString(),
  },
  status: 'matched' as const,
  isDemo: false,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const sampleReportFound = {
  ...sampleReportLost,
  id: 'f1',
  type: 'found' as const,
  ownerId: 'u2',
  ownerName: 'Rohan',
  itemName: 'Headphones in Case',
};

function mockApiRoutes() {
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
    const method = init?.method || 'GET';

    if (url.endsWith('/image')) {
      return new Response(new Blob([new Uint8Array([82, 73, 70, 70])], { type: 'image/webp' }), {
        status: 200,
        headers: { 'Content-Type': 'image/webp' },
      });
    }

    let data: unknown = [];

    if (url.includes('/api/config')) {
      data = { firebase: {} };
    } else if (url.includes('/api/demo')) {
      data = {
        isDemo: true,
        stats: {
          totalReports: 2,
          lostReports: 1,
          foundReports: 1,
          activeMatches: 1,
          pendingVerifications: 0,
          recoveredItems: 0,
          agentRuns: 4,
        },
        reports: [sampleReportLost, sampleReportFound],
        matches: [
          {
            id: 'mtc_demo',
            lostReportId: 'l1',
            foundReportId: 'f1',
            lostOwnerId: 'u1',
            foundOwnerId: 'u2',
            status: 'candidate',
            isDemo: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            breakdown: {
              visualScore: 70,
              semanticScore: 65,
              locationScore: 60,
              timestampScore: 55,
              contradictionPenalty: 0,
              overallScore: 63,
              weightsUsed: { visual: 0.4, semantic: 0.3, location: 0.2, timestamp: 0.1 },
              matchedFactors: ['Similar bag color'],
              contradictions: [],
              uncertaintyNotes: ['No lost image uploaded'],
              explanation: 'Match score 63%',
            },
          },
        ],
        agentLogs: [
          {
            id: 'log_1',
            agentName: 'Perception Agent',
            trigger: 'demo',
            entityId: 'f1',
            status: 'completed',
            resultSummary: 'Extracted visual attributes',
            error: null,
            durationMs: 24,
            isDemo: true,
            createdAt: new Date().toISOString(),
          },
        ],
      };
    } else if (url.includes('/api/dashboard')) {
      data = {
        stats: {
          totalReports: 2,
          lostReports: 1,
          foundReports: 1,
          activeMatches: 1,
          pendingVerifications: 1,
          recoveredItems: 0,
          agentRuns: 4,
        },
        recentReports: [sampleReportLost],
        recentMatches: [],
        unreadNotifications: 1,
        recentAgentLogs: [],
      };
    } else if (url.match(/\/api\/reports\/[^/]+$/) && method === 'PATCH') {
      const body = JSON.parse(String(init?.body || '{}'));
      data = { report: { ...sampleReportLost, ...body }, matches: [] };
    } else if (url.match(/\/api\/reports\/[^/]+$/) && method === 'DELETE') {
      data = { ...sampleReportLost, status: 'closed' };
    } else if (url.includes('/api/reports') && method === 'POST') {
      data = { report: sampleReportLost, matches: [] };
    } else if (url.includes('/api/reports')) {
      data = [sampleReportLost, sampleReportFound];
    } else if (url.endsWith('/dismiss')) {
      data = { id: 'mtc_1', status: 'rejected' };
    } else if (url.endsWith('/claim') && method === 'POST') {
      data = { id: 'clm_1', status: 'pending_answers' };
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
            uncertaintyNotes: ['Moderate brand confidence'],
            explanation: 'Match score 85%',
          },
          lostReport: sampleReportLost,
          foundReport: sampleReportFound,
        },
      ];
    } else if (url.includes('/answers') && method === 'POST') {
      data = {
        id: 'clm_1',
        matchId: 'mtc_1',
        lostReportId: 'l1',
        foundReportId: 'f1',
        claimantId: 'u1',
        finderId: 'u2',
        questions: [{ id: 'q_1', prompt: 'What is inside the pouch?', category: 'contents' }],
        answers: [{ questionId: 'q_1', answer: 'USB-C cable' }],
        aiAssessment: {
          score: 90,
          verdict: 'likely_owner',
          reasoning: 'Matched inner pouch cable',
          matchedSignals: ['Matched detail'],
          discrepancies: [],
          modelUsed: 'gemini-3.5-flash-lite',
        },
        attempts: 1,
        maxAttempts: 3,
        status: 'under_review',
        reviewerNote: null,
        isDemo: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    } else if (url.includes('/decide') && method === 'POST') {
      data = {
        id: 'clm_2',
        matchId: 'mtc_1',
        lostReportId: 'l1',
        foundReportId: 'f1',
        claimantId: 'u1',
        finderId: 'u2',
        questions: [],
        answers: [],
        aiAssessment: null,
        attempts: 1,
        maxAttempts: 3,
        status: 'approved',
        reviewerNote: null,
        isDemo: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    } else if (url.includes('/api/claims')) {
      data = [
        {
          id: 'clm_1',
          matchId: 'mtc_1',
          lostReportId: 'l1',
          foundReportId: 'f1',
          claimantId: 'u1',
          finderId: 'u2',
          questions: [{ id: 'q_1', prompt: 'What is inside the pouch?', category: 'contents' }],
          answers: [],
          aiAssessment: null,
          attempts: 0,
          maxAttempts: 3,
          status: 'pending_answers',
          reviewerNote: null,
          isDemo: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: 'clm_2',
          matchId: 'mtc_2',
          lostReportId: 'l1',
          foundReportId: 'f1',
          claimantId: 'u1',
          finderId: 'u2',
          questions: [],
          answers: [{ questionId: 'q_1', answer: 'Seat slip' }],
          aiAssessment: {
            score: 92,
            verdict: 'likely_owner',
            reasoning: 'Strong evidence alignment',
            matchedSignals: ['Slip'],
            discrepancies: [],
            modelUsed: 'gemini-3.5-flash-lite',
          },
          attempts: 1,
          maxAttempts: 3,
          status: 'under_review',
          reviewerNote: null,
          isDemo: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: 'clm_3',
          matchId: 'mtc_3',
          lostReportId: 'l1',
          foundReportId: 'f1',
          claimantId: 'u1',
          finderId: 'u2',
          questions: [],
          answers: [],
          aiAssessment: null,
          attempts: 1,
          maxAttempts: 3,
          status: 'approved',
          reviewerNote: null,
          isDemo: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];
    } else if (url.includes('/redeem')) {
      data = { status: 'recovered' };
    } else if (url.includes('/api/recoveries') && method === 'POST') {
      data = {
        recovery: {
          id: 'rec_1',
          claimId: 'clm_3',
          matchId: 'mtc_3',
          lostReportId: 'l1',
          foundReportId: 'f1',
          claimantId: 'u1',
          finderId: 'u2',
          pickupLocation: 'Main Campus Security Desk (Block A Lobby)',
          status: 'code_issued',
          codeExpiresAt: new Date(Date.now() + 86400000).toISOString(),
          codeIssuedAt: new Date().toISOString(),
          redeemedAt: null,
          redeemedBy: null,
          isDemo: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        oneTimeCode: 'RCL-ABC123',
      };
    } else if (url.includes('/api/recoveries')) {
      data = [
        {
          id: 'rec_existing',
          claimId: 'clm_3',
          matchId: 'mtc_3',
          lostReportId: 'l1',
          foundReportId: 'f1',
          claimantId: 'u1',
          finderId: 'u2',
          pickupLocation: 'Main Campus Security Desk (Block A Lobby)',
          status: 'code_issued',
          codeExpiresAt: new Date(Date.now() + 86400000).toISOString(),
          codeIssuedAt: new Date().toISOString(),
          redeemedAt: null,
          redeemedBy: null,
          isDemo: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];
    } else if (url.includes('/api/notifications/read-all')) {
      data = { updatedCount: 1 };
    } else if (url.includes('/api/notifications/') && url.endsWith('/read')) {
      data = { id: 'ntf_1', read: true };
    } else if (url.includes('/api/notifications')) {
      data = [
        {
          id: 'ntf_1',
          userId: 'u1',
          type: 'match_found',
          title: 'Potential match (85%) found',
          message: 'A found Headphones case may match your lost item.',
          deepLink: '/matches',
          dedupeKey: 'dk1',
          read: false,
          isDemo: false,
          createdAt: new Date().toISOString(),
        },
      ];
    } else if (url.includes('/api/agent-logs')) {
      data = [
        {
          id: 'alg_1',
          agentName: 'Matching Agent',
          trigger: 'report_created',
          entityId: 'l1',
          status: 'completed',
          resultSummary: 'Ranked 1 candidate',
          error: null,
          durationMs: 14,
          isDemo: false,
          createdAt: new Date().toISOString(),
        },
      ];
    }

    return new Response(JSON.stringify({ success: true, data }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });

  return fetchMock;
}

describe('ReclaimAI Frontend Component, Interactive Flow & Accessibility Suite', () => {
  it('renders BrandMark and accessible StatusBadge labels', () => {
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

  it('renders LandingPage and navigates the 5-stage DemoWalkthrough stepper', async () => {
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

    const demoBtn = screen.getByRole('button', { name: /Explore an interactive demo/i });
    fireEvent.click(demoBtn);

    expect(await screen.findByText(/5-Agent Investigation Walkthrough/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /2\. 63% Fusion/i }));
    expect(screen.getByText(/Explainable Multimodal Fusion/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /4\. Claim Check/i }));
    fireEvent.click(screen.getByRole('button', { name: /Guessing \/ false claim/i }));
    expect(screen.getByText(/Rejected \/ Insufficient Evidence/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /5\. Handover/i }));
    expect(screen.getByText(/Atomic Single-Use Campus Handover/i)).toBeInTheDocument();
  });

  it('exercises DemoWalkthrough stage 3 notifications', () => {
    render(
      <MemoryRouter>
        <DemoWalkthrough
          demo={{
            isDemo: true,
            stats: {
              totalReports: 2,
              lostReports: 1,
              foundReports: 1,
              activeMatches: 1,
              pendingVerifications: 0,
              recoveredItems: 0,
              agentRuns: 1,
            },
            reports: [sampleReportLost, sampleReportFound],
            matches: [],
            agentLogs: [],
          }}
        />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole('tab', { name: /3\. Alerting/i }));
    expect(screen.getByText(/Deduplicated Match Alert/i)).toBeInTheDocument();
  });

  it('validates AuthPage mode switch and password visibility toggle', async () => {
    mockApiRoutes();
    render(
      <AuthProvider>
        <MemoryRouter>
          <AuthPage />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(screen.getByRole('heading', { level: 1, name: /Sign in to your workspace/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Create account/i }));
    expect(screen.getByRole('heading', { level: 1, name: /Create your campus account/i })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Continue as Student/i })).toBeInTheDocument();
  });

  it('validates ImageDropzone MIME/size errors and AuthorizedImage authenticated blob rendering', async () => {
    const onSelect = vi.fn();
    const onErr = vi.fn();
    if (!URL.createObjectURL) {
      Object.defineProperty(URL, 'createObjectURL', { value: vi.fn(() => 'blob:preview'), writable: true });
      Object.defineProperty(URL, 'revokeObjectURL', { value: vi.fn(), writable: true });
    }
    const { container } = render(
      <ImageDropzone isFound={true} imageFile={null} onSelectFile={onSelect} onValidationError={onErr} />
    );
    const input = container.querySelector('#image') as HTMLInputElement;
    const badFile = new File(['bad'], 'note.txt', { type: 'text/plain' });
    fireEvent.change(input, { target: { files: [badFile] } });
    expect(onErr).toHaveBeenCalledWith(expect.stringContaining('JPEG, PNG, or WebP'));

    const goodFile = new File(['ok'], 'photo.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [goodFile] } });
    expect(onSelect).toHaveBeenCalledWith(goodFile);

    mockApiRoutes();
    setDevUser('u1');
    render(
      <AuthProvider>
        <AuthorizedImage reportId="l1" alt="Protected preview" className="h-20 w-20" />
      </AuthProvider>
    );
    expect(await screen.findByAltText('Protected preview')).toBeInTheDocument();
  });

  it('exercises MyReportsPage filters, editing, and withdrawal + NotificationsPage mark-all-read', async () => {
    setDevUser('u1');
    mockApiRoutes();
    render(
      <AuthProvider>
        <MemoryRouter>
          <MyReportsPage />
          <NotificationsPage />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText('Sony Headphones')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^lost$/i }));
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Sony' } });
    fireEvent.click(screen.getAllByRole('button', { name: /Edit details/i })[0]);
    fireEvent.click(screen.getByRole('button', { name: /Save & re-match/i }));
    await waitFor(() => expect(screen.getByText(/Report updated and re-evaluated/i)).toBeInTheDocument());

    fireEvent.click(screen.getAllByRole('button', { name: /Withdraw/i })[0]);
    await waitFor(() => expect(screen.getByText(/Report withdrawn cleanly/i)).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /Mark read/i }));
    await waitFor(() => expect(screen.getByText('Potential match (85%) found')).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: /Mark all read/i })).not.toBeInTheDocument();
  });

  it('exercises MatchesPage dismiss, VerificationPage answers/approval, RecoveryPage code issue/redeem, Dashboard, Layout, and AgentActivityPage', async () => {
    setDevUser('u1');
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

    setDevUser('u1');
    mockApiRoutes();
    render(
      <AuthProvider>
        <MemoryRouter>
          <MatchesPage />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(await screen.findByText(/Match score — not proof of ownership/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Not a match/i }));
    expect(await screen.findByText(/marked as not a match/i)).toBeInTheDocument();
    cleanup();

    // Claimant view submits private verification answers
    setDevUser('u1');
    mockApiRoutes();
    render(
      <AuthProvider>
        <MemoryRouter>
          <VerificationPage />
        </MemoryRouter>
      </AuthProvider>
    );
    const qInput = await screen.findByLabelText(/What is inside the pouch\?/i);
    fireEvent.change(qInput, { target: { value: 'USB-C cable' } });
    fireEvent.click(screen.getAllByRole('button', { name: /Submit answers/i })[0]);
    expect(await screen.findByText(/Answers evaluated for claim clm_1/i)).toBeInTheDocument();
    cleanup();

    // Reviewer view approves claim + redeems recovery code
    setDevUser('u2', 'Rohan');
    mockApiRoutes();
    render(
      <AuthProvider>
        <MemoryRouter>
          <VerificationPage />
          <RecoveryPage />
          <ReportFormPage type="found" />
          <AgentActivityPage />
        </MemoryRouter>
      </AuthProvider>
    );
    const approveBtn = await screen.findByRole('button', { name: /Approve ownership/i });
    fireEvent.click(approveBtn);
    expect(await screen.findByText(/Claim clm_2 marked as approved/i)).toBeInTheDocument();

    const issueBtn = screen.getByRole('button', { name: /Issue handover code/i });
    fireEvent.click(issueBtn);
    expect(await screen.findByText('RCL-ABC123')).toBeInTheDocument();

    const codeInput = screen.getByPlaceholderText(/Enter claimant handover code/i);
    fireEvent.change(codeInput, { target: { value: 'RCL-ABC123' } });
    fireEvent.click(screen.getByRole('button', { name: /Verify & complete handover/i }));
    expect(await screen.findByText(/verified and completed/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: /I found something/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: /Agent activity center/i })).toBeInTheDocument();
  });
});

