/**
 * Security headers for every response a service sends: no MIME sniffing, no
 * framing by other sites, no referrer leakage, HSTS when served over HTTPS,
 * and a content security policy that allows nothing for API responses.
 * Routes that serve their own HTML set a stricter, nonce-based policy on top.
 */
type HeaderResponse = {
  setHeader: (name: string, value: string) => unknown;
  getHeader?: (name: string) => unknown;
};
type HeaderRequest = {
  path?: string;
  url?: string;
  secure?: boolean;
  headers?: Record<string, string | string[] | undefined>;
};

export const API_CONTENT_SECURITY_POLICY =
  "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

export function securityHeaders(options: {
  /** Path prefixes that serve their own HTML (the API reference) and keep their own policy. */
  htmlPaths?: string[];
} = {}) {
  const htmlPaths = options.htmlPaths ?? [];
  return (req: HeaderRequest, res: HeaderResponse, next: () => void) => {
    const path = req.path ?? req.url ?? '';
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    if (!htmlPaths.some((prefix) => path.startsWith(prefix))) {
      res.setHeader('Content-Security-Policy', API_CONTENT_SECURITY_POLICY);
    }
    const forwardedProto = req.headers?.['x-forwarded-proto'];
    const https =
      req.secure === true ||
      (Array.isArray(forwardedProto)
        ? forwardedProto[0]
        : forwardedProto
      )?.split(',')[0]?.trim() === 'https';
    if (https) {
      res.setHeader(
        'Strict-Transport-Security',
        'max-age=31536000; includeSubDomains'
      );
    }
    next();
  };
}
