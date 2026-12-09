# ReclaimAI Architecture

## Overview
ReclaimAI is a single-deployable full-stack TypeScript application combining a React + Vite + Tailwind CSS frontend with an Express API and five coordinated server-side agents.

## Collaborative Agent Pipeline
```
Report Submitted
  -> Perception Agent (Gemini multimodal structured extraction, cached on report)
  -> Matching Agent (Weighted bidirectional scoring: Visual 40%, Semantic 30%, Location 20%, Timeline 10%)
  -> Notification Agent (Deduplicated in-app alerts with deep links)
  -> Ownership Verification Agent (Non-leaking questions from privateEvidence, AI assessment, max 3 attempts, finder/staff approval)
  -> Recovery Agent (Safe campus pickup desk, SHA-256 hashed expiring one-time handover code, transactional redemption)
```

## Security & Privacy Boundaries
- **Private Evidence Isolation**: `privateEvidence` is stored in a separate collection/map and is never returned to claimants or public endpoints.
- **Image Protection**: Uploaded images are validated via `sharp` (JPEG/PNG/WebP, <= 5 MB), resized, EXIF-stripped, and stored in private Cloud Storage; found-item images are restricted to the finder, staff, or matched claimants.
- **Secret Handling**: `GEMINI_API_KEY` is strictly server-side (`.env` locally, Secret Manager on Cloud Run) and never bundled into `VITE_` client variables.
- **Prompt Injection Resistance**: Untrusted user inputs are sanitized and framed as data, not instructions, with Zod schema validation on Gemini outputs.
