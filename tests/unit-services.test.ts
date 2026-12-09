import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import sharp from 'sharp';
import { createApp } from '../server/app.js';
import { LiveGeminiGateway, setGeminiGatewayForTests } from '../server/services/gemini.js';
import { FirestoreDataStore } from '../server/services/firestoreStore.js';
import { resetMemoryStoreForTests } from '../server/services/store.js';
import { containsPrivateEvidenceLeak, initiateVerificationClaim } from '../server/agents/verificationAgent.js';
import { storageService } from '../server/services/storage.js';

function createMockFirestore() {
  const collections = new Map<string, Map<string, Record<string, unknown>>>();

  const getCol = (name: string) => {
    let col = collections.get(name);
    if (!col) {
      col = new Map();
      collections.set(name, col);
    }
    return col;
  };

  const makeDocRef = (colName: string, id: string) => ({
    id,
    path: `${colName}/${id}`,
    get: async () => {
      const data = getCol(colName).get(id);
      return {
        exists: Boolean(data),
        data: () => (data ? structuredClone(data) : undefined),
        ref: makeDocRef(colName, id),
      };
    },
    set: async (data: Record<string, unknown>, opts?: { merge?: boolean }) => {
      const col = getCol(colName);
      const prev = opts?.merge ? col.get(id) || {} : {};
      col.set(id, { ...prev, ...structuredClone(data) });
    },
    update: async (patch: Record<string, unknown>) => {
      const col = getCol(colName);
      const prev = col.get(id) || {};
      col.set(id, { ...prev, ...structuredClone(patch) });
    },
  });

  const makeQuery = (
    colName: string,
    filters: Array<{ field: string; value: unknown }> = [],
    sortDescField?: string,
    maxCount?: number
  ) => ({
    where: (field: string, _op: string, value: unknown) =>
      makeQuery(colName, [...filters, { field, value }], sortDescField, maxCount),
    orderBy: (field: string) => makeQuery(colName, filters, field, maxCount),
    limit: (n: number) => makeQuery(colName, filters, sortDescField, n),
    get: async () => {
      let rows = Array.from(getCol(colName).entries()).map(([id, data]) => ({
        id,
        data: () => structuredClone(data),
        ref: makeDocRef(colName, id),
      }));
      for (const f of filters) {
        rows = rows.filter((r) => r.data()[f.field] === f.value);
      }
      if (sortDescField) {
        rows.sort((a, b) =>
          String(b.data()[sortDescField] || '').localeCompare(String(a.data()[sortDescField] || ''))
        );
      }
      if (maxCount !== undefined) {
        rows = rows.slice(0, maxCount);
      }
      return { empty: rows.length === 0, docs: rows };
    },
  });

  const db = {
    settings: vi.fn(),
    collection: (colName: string) => ({
      doc: (id: string) => makeDocRef(colName, id),
      where: (field: string, _op: string, value: unknown) =>
        makeQuery(colName, [{ field, value }]),
      orderBy: (field: string) => makeQuery(colName, [], field),
      limit: (n: number) => makeQuery(colName, [], undefined, n),
      get: () => makeQuery(colName).get(),
    }),
    batch: () => {
      const ops: Array<() => Promise<void>> = [];
      return {
        set: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) => {
          ops.push(() => ref.set(data));
        },
        update: (ref: ReturnType<typeof makeDocRef>, patch: Record<string, unknown>) => {
          ops.push(() => ref.update(patch));
        },
        commit: async () => {
          for (const op of ops) await op();
        },
      };
    },
    runTransaction: async <T>(fn: (tx: unknown) => Promise<T>) => {
      const tx = {
        get: (ref: ReturnType<typeof makeDocRef>) => ref.get(),
        set: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) => ref.set(data),
        update: (ref: ReturnType<typeof makeDocRef>, patch: Record<string, unknown>) => ref.update(patch),
      };
      return fn(tx);
    },
  };

  return db;
}

describe('LiveGeminiGateway & Verification Anti-Leak Guard', () => {
  it('parses structured perception JSON, normalizes 0..1 scores, generates non-leaky questions, and handles failures safely', async () => {
    const generateContent = vi
      .fn()
      .mockResolvedValueOnce({
        text: JSON.stringify({
          itemType: 'Backpack',
          primaryColor: 'Navy',
          secondaryColors: ['Black'],
          brand: 'Fjallraven',
          shape: 'Rectangular',
          material: 'Canvas',
          visibleText: ['Kanken'],
          accessories: ['Carabiner'],
          distinctiveCharacteristics: ['Slight scuff on corner'],
          visualAttributes: ['Navy', 'Canvas'],
          uncertainOrMissing: [],
          confidence: 0.94,
        }),
      })
      .mockResolvedValueOnce({
        text: JSON.stringify({
          questions: [
            { id: 'q_ai_1', prompt: 'What distinctive keychain or charm is attached inside?', category: 'accessory' },
            { id: 'q_ai_2', prompt: 'Which department tag ends near the barcode?', category: 'identifier' },
          ],
        }),
      })
      .mockResolvedValueOnce({
        text: JSON.stringify({
          score: 0.88,
          verdict: 'likely_owner',
          reasoning: 'Claimant accurately recalled inside items.',
          matchedSignals: ['Keychain detail'],
          discrepancies: [],
        }),
      });

    const mockClient = { models: { generateContent } };
    const gateway = new LiveGeminiGateway(mockClient as never);

    const perception = await gateway.analyzeItem({
      itemName: 'Navy Backpack',
      category: 'Bags & Apparel',
      description: 'Canvas backpack left near library desk',
      color: 'Navy',
      brand: 'Fjallraven',
      distinguishingAttributes: 'Slight scuff',
      imageBuffer: Buffer.from('fake-webp'),
      imageMimeType: 'image/webp',
    });
    expect(perception.itemType).toBe('Backpack');
    expect(perception.confidence).toBe(0.94);

    const questions = await gateway.generateVerificationQuestions({
      itemName: 'Navy Backpack',
      category: 'Bags & Apparel',
      confidentialEvidence: 'Silver brass compass charm and library slip 204',
    });
    expect(questions).toHaveLength(2);
    expect(questions[0].category).toBe('accessory');

    const assessment = await gateway.assessOwnershipAnswers({
      itemSummary: 'Navy Backpack (Bags & Apparel, Navy)',
      confidentialEvidence: 'Silver brass compass charm',
      questions,
      answers: [{ questionId: 'q_ai_1', answer: 'Silver compass charm' }],
    });
    expect(assessment.score).toBe(88);
    expect(assessment.verdict).toBe('likely_owner');

    // Error / malformed response fallback checks
    generateContent.mockRejectedValue(new Error('Simulated network failure'));
    const fallbackPerception = await gateway.analyzeItem({
      itemName: 'Wallet',
      category: 'Wallet & Keys',
      description: 'Brown leather bifold wallet',
      color: 'Brown',
      brand: '',
      distinguishingAttributes: 'Embossed corner',
    });
    expect(fallbackPerception.modelUsed).toContain('fallback');
    expect(await gateway.generateVerificationQuestions({
      itemName: 'Wallet',
      category: 'Wallet & Keys',
      confidentialEvidence: 'Metro card',
    })).toEqual([]);
    const fallbackAssess = await gateway.assessOwnershipAnswers({
      itemSummary: 'Wallet (Wallet & Keys, Brown)',
      confidentialEvidence: 'Blue metro pass inside slot',
      questions: [],
      answers: [{ questionId: 'q_1', answer: 'Blue metro pass in slot' }],
    });
    expect(fallbackAssess.modelUsed).toBe('deterministic-fallback');
  });

  it('rejects verification questions that leak confidential tokens from finder evidence', async () => {
    const store = resetMemoryStoreForTests();
    const now = new Date().toISOString();
    const evidence = {
      reportId: 'rpt_f_leak',
      ownerId: 'finder-1',
      confidentialDetails: 'Silver compass keyring inside front zip',
      hiddenMarkings: 'Initials XQ7 on inner seam',
      serialOrIdHint: 'Ends with 7492',
      createdAt: now,
      updatedAt: now,
    };

    expect(containsPrivateEvidenceLeak('Is the compass inside the zip?', evidence)).toBe(true);
    expect(
      containsPrivateEvidenceLeak('Describe any non-public object kept in the storage pocket.', evidence)
    ).toBe(false);

    await store.createReport({
      id: 'rpt_l_leak',
      type: 'lost',
      ownerId: 'student-1',
      ownerName: 'Student One',
      itemName: 'Canvas Pouch',
      category: 'Accessories',
      description: 'Lost small olive pouch',
      color: 'Olive',
      brand: 'Muji',
      campusLocation: 'Central Library',
      eventTime: now,
      distinguishingAttributes: '',
      hasImage: false,
      imageStorageKey: null,
      imageMimeType: null,
      perception: null,
      status: 'matched',
      isDemo: false,
      createdAt: now,
      updatedAt: now,
    });
    await store.createReport(
      {
        id: 'rpt_f_leak',
        type: 'found',
        ownerId: 'finder-1',
        ownerName: 'Finder One',
        itemName: 'Olive Zipper Pouch',
        category: 'Accessories',
        description: 'Found olive pouch at library',
        color: 'Olive',
        brand: 'Muji',
        campusLocation: 'Central Library',
        eventTime: now,
        distinguishingAttributes: '',
        hasImage: false,
        imageStorageKey: null,
        imageMimeType: null,
        perception: null,
        status: 'matched',
        isDemo: false,
        createdAt: now,
        updatedAt: now,
      },
      evidence
    );
    const leakMatch = {
      id: 'mtc_leak',
      lostReportId: 'rpt_l_leak',
      foundReportId: 'rpt_f_leak',
      lostOwnerId: 'student-1',
      foundOwnerId: 'finder-1',
      status: 'candidate' as const,
      isDemo: false,
      createdAt: now,
      updatedAt: now,
      breakdown: {
        visualScore: 80,
        semanticScore: 82,
        locationScore: 95,
        timestampScore: 90,
        contradictionPenalty: 0,
        overallScore: 85,
        weightsUsed: { visual: 0.4, semantic: 0.3, location: 0.2, timestamp: 0.1 },
        matchedFactors: ['Same location'],
        contradictions: [],
        uncertaintyNotes: [],
        explanation: 'High confidence match',
      },
    };
    await store.upsertMatch(leakMatch);

    setGeminiGatewayForTests({
      analyzeItem: vi.fn(),
      assessOwnershipAnswers: vi.fn(),
      generateVerificationQuestions: async () => [
        { id: 'q_leaky', prompt: 'Does it have the compass and 7492 tag?', category: 'marking' },
        { id: 'q_safe', prompt: 'Describe any non-public charm or inside item.', category: 'contents' },
      ],
    });

    const claim = await initiateVerificationClaim(leakMatch, 'student-1');
    expect(claim.questions.some((q) => q.id === 'q_leaky')).toBe(false);
    expect(claim.questions.some((q) => q.id === 'q_safe')).toBe(true);
  });
});

describe('FirestoreDataStore Unit Persistence & Atomic Handover', () => {
  it('performs CRUD, deduplication, bulk mark-all-read, and atomic recovery redemption on Firestore mock', async () => {
    const db = createMockFirestore();
    const fsStore = new FirestoreDataStore(db as never);
    const now = new Date().toISOString();

    expect(fsStore.isFirestoreBacked()).toBe(true);
    await fsStore.upsertUser({
      uid: 'u1',
      email: 'u1@aurora.edu.in',
      displayName: 'User One',
      role: 'student',
      createdAt: now,
    });
    expect((await fsStore.getUser('u1'))?.displayName).toBe('User One');

    const lost = {
      id: 'l_fs_1',
      type: 'lost' as const,
      ownerId: 'u1',
      ownerName: 'User One',
      itemName: 'Laptop Charger',
      category: 'Electronics' as const,
      description: '65W USB-C charger',
      color: 'Black',
      brand: 'Anker',
      campusLocation: 'Block B',
      eventTime: now,
      distinguishingAttributes: '',
      hasImage: false,
      imageStorageKey: null,
      imageMimeType: null,
      perception: null,
      status: 'open' as const,
      isDemo: false,
      createdAt: now,
      updatedAt: now,
    };
    const found = { ...lost, id: 'f_fs_1', type: 'found' as const, ownerId: 'u2', ownerName: 'Finder Two' };
    await fsStore.createReport(lost);
    await fsStore.createReport(found, {
      reportId: 'f_fs_1',
      ownerId: 'u2',
      confidentialDetails: 'Braided tip',
      hiddenMarkings: 'Tape mark',
      serialOrIdHint: '9911',
      createdAt: now,
      updatedAt: now,
    });

    expect(await fsStore.getReport('l_fs_1')).not.toBeNull();
    expect((await fsStore.getPrivateEvidence('f_fs_1'))?.serialOrIdHint).toBe('9911');
    await fsStore.updateReport('l_fs_1', { status: 'matched' });
    expect((await fsStore.listReports({ ownerId: 'u1' })).length).toBe(1);

    await fsStore.upsertMatch({
      id: 'm_fs_1',
      lostReportId: 'l_fs_1',
      foundReportId: 'f_fs_1',
      lostOwnerId: 'u1',
      foundOwnerId: 'u2',
      status: 'candidate',
      isDemo: false,
      createdAt: now,
      updatedAt: now,
      breakdown: {
        visualScore: 85,
        semanticScore: 80,
        locationScore: 90,
        timestampScore: 95,
        contradictionPenalty: 0,
        overallScore: 86,
        weightsUsed: { visual: 0.4, semantic: 0.3, location: 0.2, timestamp: 0.1 },
        matchedFactors: [],
        contradictions: [],
        uncertaintyNotes: [],
        explanation: 'Match 86%',
      },
    });
    await fsStore.updateMatch('m_fs_1', { status: 'approved' });
    expect((await fsStore.getMatch('m_fs_1'))?.status).toBe('approved');
    expect((await fsStore.listMatches({ userId: 'u1' })).length).toBe(1);

    await fsStore.createClaim({
      id: 'c_fs_1',
      matchId: 'm_fs_1',
      lostReportId: 'l_fs_1',
      foundReportId: 'f_fs_1',
      claimantId: 'u1',
      finderId: 'u2',
      questions: [],
      answers: [],
      aiAssessment: null,
      attempts: 0,
      maxAttempts: 3,
      status: 'approved',
      reviewerNote: null,
      isDemo: false,
      createdAt: now,
      updatedAt: now,
    });
    expect((await fsStore.getClaim('c_fs_1'))?.status).toBe('approved');
    expect((await fsStore.listClaims({ userId: 'u1' })).length).toBe(1);

    await fsStore.createRecovery({
      id: 'rec_fs_1',
      claimId: 'c_fs_1',
      matchId: 'm_fs_1',
      lostReportId: 'l_fs_1',
      foundReportId: 'f_fs_1',
      claimantId: 'u1',
      finderId: 'u2',
      pickupLocation: 'Library Desk',
      status: 'code_issued',
      codeHash: 'hash_valid',
      codeIssuedAt: now,
      codeExpiresAt: new Date(Date.now() + 60_000).toISOString(),
      redeemedAt: null,
      redeemedBy: null,
      isDemo: false,
      createdAt: now,
      updatedAt: now,
    });
    expect((await fsStore.listRecoveries({ userId: 'u2' })).length).toBe(1);

    const badRedeem = await fsStore.redeemRecoveryTransactional('rec_fs_1', 'u2', now, () => false);
    expect(badRedeem.ok).toBe(false);

    const okRedeem = await fsStore.redeemRecoveryTransactional('rec_fs_1', 'u2', now, (r) => r.codeHash === 'hash_valid');
    expect(okRedeem.ok).toBe(true);
    expect((await fsStore.getReport('l_fs_1'))?.status).toBe('recovered');
    expect((await fsStore.getMatch('m_fs_1'))?.status).toBe('recovered');

    // Notifications dedupe + markAllRead
    const n1 = await fsStore.createNotificationIfNotExists({
      id: 'n_fs_1',
      userId: 'u1',
      type: 'match_found',
      title: 'Match',
      message: 'Test',
      deepLink: '/matches',
      dedupeKey: 'dedupe_1',
      read: false,
      isDemo: false,
      createdAt: now,
    });
    const n2 = await fsStore.createNotificationIfNotExists({
      id: 'n_fs_2',
      userId: 'u1',
      type: 'match_found',
      title: 'Match',
      message: 'Test',
      deepLink: '/matches',
      dedupeKey: 'dedupe_1',
      read: false,
      isDemo: false,
      createdAt: now,
    });
    expect(n1).toBe(true);
    expect(n2).toBe(false);
    expect(await fsStore.markAllNotificationsRead('u1')).toBe(1);
    expect((await fsStore.listNotifications('u1'))[0].read).toBe(true);

    await fsStore.addAgentLog({
      id: 'log_fs_1',
      agentName: 'Recovery Agent',
      trigger: 'redeem',
      entityId: 'rec_fs_1',
      status: 'completed',
      resultSummary: 'Handover complete',
      error: null,
      durationMs: 12,
      isDemo: false,
      createdAt: now,
    });
    expect((await fsStore.listAgentLogs(10)).length).toBe(1);
  });
});

describe('Additional API Route Coverage (PATCH, DELETE, dismiss, read-all, image auth)', () => {
  const OWNER_TOKEN = 'Bearer demo-user:owner-1:owner@aurora.edu.in:Owner User';
  const OTHER_TOKEN = 'Bearer demo-user:other-2:other@aurora.edu.in:Other User';

  it('supports PATCH report editing, DELETE withdrawal, match dismiss, bulk read-all, and private image auth', async () => {
    const app = createApp();
    resetMemoryStoreForTests();
    setGeminiGatewayForTests(new LiveGeminiGateway(null));

    const pngBuf = await sharp({
      create: { width: 48, height: 48, channels: 3, background: { r: 30, g: 80, b: 60 } },
    })
      .png()
      .toBuffer();

    const created = await request(app)
      .post('/api/reports')
      .set('Authorization', OWNER_TOKEN)
      .field('type', 'found')
      .field('itemName', 'Canvas Folio')
      .field('category', 'Books & Notes')
      .field('description', 'Forest green zipper folio')
      .field('color', 'Green')
      .field('campusLocation', 'Library Desk')
      .field('eventTime', new Date().toISOString())
      .field('confidentialDetails', 'Graph pad inside sleeve')
      .attach('image', pngBuf, { filename: 'folio.png', contentType: 'image/png' });

    expect(created.status).toBe(201);
    const reportId = created.body.data.report.id;

    // Unauthorized image access returns 403, owner gets 200 image/webp
    const unauthImg = await request(app).get(`/api/reports/${reportId}/image`).set('Authorization', OTHER_TOKEN);
    expect(unauthImg.status).toBe(403);
    const ownerImg = await request(app).get(`/api/reports/${reportId}/image`).set('Authorization', OWNER_TOKEN);
    expect(ownerImg.status).toBe(200);
    expect(ownerImg.headers['cache-control']).toContain('private');

    // Non-owner cannot edit or delete
    const forbiddenPatch = await request(app)
      .patch(`/api/reports/${reportId}`)
      .set('Authorization', OTHER_TOKEN)
      .send({ description: 'Tampered description' });
    expect(forbiddenPatch.status).toBe(403);

    const forbiddenDelete = await request(app)
      .delete(`/api/reports/${reportId}`)
      .set('Authorization', OTHER_TOKEN);
    expect(forbiddenDelete.status).toBe(403);

    // Owner updates report -> triggers re-matching pipeline
    const patched = await request(app)
      .patch(`/api/reports/${reportId}`)
      .set('Authorization', OWNER_TOKEN)
      .send({ description: 'Forest green canvas zipper folio with brass pull', color: 'Forest Green' });
    expect(patched.status).toBe(200);
    expect(patched.body.data.report.color).toBe('Forest Green');

    // Matching lost report creates candidate match -> test dismiss
    const foundRes = await request(app)
      .post('/api/reports')
      .set('Authorization', OTHER_TOKEN)
      .send({
        type: 'lost',
        itemName: 'Zipper Folio',
        category: 'Books & Notes',
        description: 'Forest green canvas zipper folio lost by reading table',
        color: 'Forest Green',
        campusLocation: 'Library Desk',
        eventTime: new Date().toISOString(),
      });
    expect(foundRes.status).toBe(201);
    const matchId = foundRes.body.data.matches[0]?.id;
    expect(matchId).toBeTruthy();

    const dismissRes = await request(app)
      .post(`/api/matches/${matchId}/dismiss`)
      .set('Authorization', OWNER_TOKEN);
    expect(dismissRes.status).toBe(200);
    expect(dismissRes.body.data.status).toBe('rejected');

    // Notification read-all
    const readAllRes = await request(app)
      .post('/api/notifications/read-all')
      .set('Authorization', OWNER_TOKEN);
    expect(readAllRes.status).toBe(200);
    expect(readAllRes.body.data.updatedCount).toBeGreaterThanOrEqual(1);

    // Withdraw report
    const delRes = await request(app)
      .delete(`/api/reports/${reportId}`)
      .set('Authorization', OWNER_TOKEN);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.status).toBe('closed');

    // Missing auth returns 401
    const noAuth = await request(app).get('/api/reports');
    expect(noAuth.status).toBe(401);

    // Storage service interface sanity
    expect(typeof storageService.getImageBuffer).toBe('function');
  });
});
