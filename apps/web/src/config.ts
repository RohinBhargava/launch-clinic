// Public service addresses only. Never put a key or secret in a VITE_ variable:
// everything here ships to the browser.
//
// A VITE_ address always wins. Left unset:
// - `pnpm dev` uses the services ./dev.sh runs on this machine;
// - a production build uses paths on the website's own address, which is how
//   a published ForkLaunch website reaches its services: `/api/*` is the IAM
//   service, and `/services/<name>/*` is the service of that name with the
//   prefix removed. Nothing has to be known at build time, the session cookie
//   stays same-origin, and no service needs to allow another origin.
const address = (setting: string | undefined, fallback: string) => (setting || fallback).replace(/\/+$/, '');
// Written out per service so a production build does not carry the local addresses at all.
const dev = import.meta.env.DEV;

export const services = {
  visits: { name: 'visits', url: address(import.meta.env.VITE_VISITS_URL, dev ? 'http://localhost:8003' : '/services/visits') },
  pricing: { name: 'pricing', url: address(import.meta.env.VITE_PRICING_URL, dev ? 'http://localhost:8004' : '/services/pricing') },
  assistant: { name: 'assistant', url: address(import.meta.env.VITE_AGENT_URL, dev ? 'http://localhost:8006' : '/services/assistant') },
  shop: { name: 'shop', url: address(import.meta.env.VITE_ECOMMERCE_URL, dev ? 'http://localhost:8001' : '/services/ecommerce') },
} as const;

export type ServiceName = keyof typeof services;

// true on the public demo: accounts and clinics cannot be created there, so
// the website does not offer to. Every production build is the public demo
// unless VITE_DEMO_LOCKED=false is set for the build; development builds are
// not locked. IAM enforces the same thing with DEMO_LOCKED; this only hides
// what would not work.
export const demoLocked =
  (import.meta.env.VITE_DEMO_LOCKED ?? (import.meta.env.PROD ? 'true' : 'false')) === 'true';
