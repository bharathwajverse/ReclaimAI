# ReclaimAI Requirement Coverage Matrix

| Official Requirement | Implementation File(s) | Automated Test Evidence | Browser / Live Verification | Current Limitation |
|---|---|---|---|---|
| Image analysis (AI Item Fingerprint) | `server/services/gemini.ts`, `server/agents/perceptionAgent.ts`, `server/services/storage.ts` | `tests/reclaimai.test.ts` (image validation, caching, multimodal mock) | Verified locally via `gemini-3.5-flash-lite` (real PNG test + live browser form) | Private GCS bucket upload awaits GCP auth |
| Description, timestamp & location analysis | `server/agents/matchingAgent.ts` | `tests/reclaimai.test.ts`, `tests/ai-benchmark.test.ts` | Verified locally on Landing Demo & `/agents` | Heuristic synonym dictionary (no vector DB) |
| Autonomous bidirectional matching | `server/agents/matchingAgent.ts`, `server/agents/orchestrator.ts`, `src/pages/MatchesPage.tsx` | `tests/reclaimai.test.ts` (lost->found & found->lost, dismissal, contradiction penalty) | Verified UI 3-column comparison locally | Live Cloud Run verification pending |
| Ownership verification questions | `server/agents/verificationAgent.ts`, `src/pages/VerificationPage.tsx` | `tests/reclaimai.test.ts` (non-leaking questions, wrong answer rejection, 3-attempt cap, finder approval, 403 guards) | Verified route & component rendering locally | Live multi-user Firebase session pending |
| User notifications | `server/agents/notificationAgent.ts`, `src/pages/NotificationsPage.tsx` | `tests/reclaimai.test.ts` (deduplication) | Verified route & empty/alert states locally | In-app only (no email/SMS) |
| Coordinated recovery | `server/agents/recoveryAgent.ts`, `src/pages/RecoveryPage.tsx` | `tests/reclaimai.test.ts` (code issuance, expiry, wrong code, concurrent redemption, replay block) | Verified route & custody timeline locally | Live Firestore transaction pending |
| Multi-agent collaboration & audit trail | `server/agents/orchestrator.ts`, `server/agents/logger.ts`, `src/pages/AgentActivityPage.tsx` | `tests/reclaimai.test.ts` | Verified real Perception & Matching logs in `/agents` | Live Cloud Run persistence pending |
