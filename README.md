# ReclaimAI (`reclaim.`) — The Agentic Lost & Found Detective

**Lost doesn't mean gone.** *Find smarter. Verify securely. Recover confidently.*

ReclaimAI is an AI-powered campus Lost & Found investigation and recovery platform built for **PromptWars × NIAT Aurora University**. Instead of a passive bulletin board, ReclaimAI orchestrates five specialized agents that extract structured AI item fingerprints with Google Gemini, score bidirectional matches with explainable factor fusion, protect confidential ownership evidence, verify claimants without leaking secrets, and complete handovers using SHA-256 hashed one-time codes.

## Repository & Deployment

- **GitHub Repository**: https://github.com/bharathwajverse/ReclaimAI.git (branch: `main`)
- **Live Production Deployment (Vercel + Firestore + Gemini)**: https://reclaim-ai-lilac.vercel.app
- **Google Cloud Run**: *Deployment config (`Dockerfile`, `.gcloudignore`) ready; blocked on `reclaimai-ce8b1` billing enablement (`UREQ_PROJECT_BILLING_NOT_FOUND`).*

## Five Collaborative Agents

```
Report Submitted
  -> 1. Perception Agent (Gemini multimodal AI Item Fingerprint, SHA-256 contentHash cached)
  -> 2. Matching Agent (40% Visual / 30% Semantic / 20% Location / 10% Timeline + contradiction penalty)
  -> 3. Notification Agent (Deduplicated persistent in-app alerts with deep links)
  -> 4. Ownership Verification Agent (Non-leaking questions from privateEvidence, max 3 attempts, finder/staff approval)
  -> 5. Recovery Agent (Safe campus pickup desk, SHA-256 hashed expiring RCL-XXXXXX code, transactional redemption)
```

## Technology Stack

- **Frontend**: React 19, Vite, TypeScript, Tailwind CSS (Forest & Ivory editorial design system), Lucide React, React Router, Firebase Auth Web SDK
- **Backend**: Node.js 20, Express, TypeScript, Zod, Helmet, Express Rate Limit, Multer, Sharp (EXIF/GPS stripping + WebP normalization)
- **AI & Google Services**: `@google/genai` (`gemini-3.5-flash-lite`), Firebase Authentication, Cloud Firestore, Private Cloud Storage, Secret Manager, Cloud Run
- **Testing**: Vitest, Supertest, Testing Library (`tests/reclaimai.test.ts`, `tests/ai-benchmark.test.ts`, `tests/unit-services.test.ts`, `tests/frontend.test.tsx`) — 20 passing tests, 85.67% measured v8 coverage
- **Linting**: ESLint 9 + `typescript-eslint` + `eslint-plugin-react-hooks` + `eslint-plugin-jsx-a11y`

## Local Setup & Verification

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and set server-side `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `GCP_PROJECT_ID`, `GCS_BUCKET_NAME`, and public `VITE_FIREBASE_*` keys.
3. Run checks:
   ```bash
   npm run lint
   npm run build
   npx vitest run --coverage
   ```
4. Start locally:
   ```bash
   npm run dev
   ```

## Security Protections

- **Private Evidence Isolation**: Confidential finder details (`privateEvidence`) are stored separately and never returned to claimants or public endpoints.
- **Image Privacy**: Uploaded images are validated via `sharp`, resized, stripped of EXIF/GPS metadata, and restricted on `found` reports to the finder, staff, or matched claimants.
- **Secret Isolation**: `GEMINI_API_KEY` stays strictly server-side (`.env` locally, Secret Manager on Cloud Run) and is never placed in `VITE_` variables or client bundles.
- **Prompt-Injection & Brute-Force Guards**: Untrusted user inputs are sanitized, Gemini responses are Zod-validated, verification claims cap at 3 attempts, handover code redemptions cap at 5 attempts, and recovery transitions are atomic/replay-safe.

## Known Limitations

- Notification delivery is in-app (no external email or SMS gateway is claimed or enabled).
- Cloud Run deployment and Firebase Identity Platform (`Email/Password`) await billing linkage on `reclaimai-ce8b1`; production currently runs on Vercel Serverless (`https://reclaim-ai-lilac.vercel.app`) backed persistently by Cloud Firestore (`reclaimai-ce8b1`, `asia-south1`) and live Gemini (`gemini-3.5-flash-lite`).
