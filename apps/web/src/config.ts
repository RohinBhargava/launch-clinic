// Public service addresses only. Never put a key or secret in a VITE_ variable:
// everything here ships to the browser.
const address = (setting: string | undefined, fallback: string) => (setting || fallback).replace(/\/+$/, '');

export const services = {
  visits: { name: 'visits', url: address(import.meta.env.VITE_VISITS_URL, 'http://localhost:8003') },
  pricing: { name: 'pricing', url: address(import.meta.env.VITE_PRICING_URL, 'http://localhost:8004') },
  assistant: { name: 'assistant', url: address(import.meta.env.VITE_AGENT_URL, 'http://localhost:8006') },
  shop: { name: 'shop', url: address(import.meta.env.VITE_ECOMMERCE_URL, 'http://localhost:8001') },
} as const;

export type ServiceName = keyof typeof services;
