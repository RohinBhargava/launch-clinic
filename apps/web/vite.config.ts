import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// A production build carries a content security policy: scripts only from
// the site itself, API calls only to the site and any service address the
// build was given, fonts from Google Fonts, and no plugins, framing of other
// origins' forms or base-URL changes.
function contentSecurityPolicy(mode: string): Plugin {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const serviceOrigins = Object.entries(env)
    .filter(([name, value]) => name.endsWith('_URL') && /^https?:\/\//.test(value))
    .map(([, value]) => new URL(value).origin);
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data:",
    `connect-src 'self' ${[...new Set(serviceOrigins)].join(' ')}`.trim(),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'"
  ].join('; ');
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' },
      { tag: 'meta', attrs: { name: 'referrer', content: 'strict-origin-when-cross-origin' }, injectTo: 'head-prepend' }
    ]
  };
}

// Port 5199 is the origin the local services allow (CORS_ORIGINS, set by ./dev.sh).
export default defineConfig(({ mode }) => ({
  plugins: [react(), contentSecurityPolicy(mode)],
  server: { port: 5199, strictPort: true },
  preview: { port: 5199, strictPort: true }
}));
