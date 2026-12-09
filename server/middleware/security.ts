import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import type { RequestHandler } from 'express';

export function createSecurityHeaders(): RequestHandler {
  return helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: [
          "'self'",
          'https://identitytoolkit.googleapis.com',
          'https://securetoken.googleapis.com',
          'https://www.googleapis.com',
        ],
      },
    },
    crossOriginEmbedderPolicy: false,
  });
}

export function createApiRateLimiter(max = 120): RequestHandler {
  return rateLimit({
    windowMs: 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: 'Too many requests. Please slow down and try again shortly.',
    },
  });
}

export function createVerificationRateLimiter(max = 15): RequestHandler {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: 'Too many verification attempts. Please wait before trying again.',
    },
  });
}

/**
 * Neutralize prompt-injection patterns in untrusted user text before passing to Gemini.
 */
export function sanitizeForPrompt(input: string, maxLength = 800): string {
  const withoutControls = Array.from(input, (ch) => {
    const code = ch.charCodeAt(0);
    return code < 32 || code === 127 ? ' ' : ch;
  }).join('');
  const cleaned = withoutControls
    .replace(/(ignore\s+(all\s+)?previous\s+instructions|system\s*:|assistant\s*:|developer\s*:)/gi, '[filtered]')
    .trim();
  return cleaned.slice(0, maxLength);
}
