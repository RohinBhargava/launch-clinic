/**
 * The demo seed/reset routes exist for local development and for the public
 * demo deployment only (DEMO_LOCKED=true, where accounts cannot be created
 * and the demo data is the product). Any other production deployment never
 * mounts them.
 */
export function demoRoutesEnabled(
  env: { NODE_ENV?: string; DEMO_LOCKED?: string } = process.env
): boolean {
  if (env.NODE_ENV !== 'production') return true;
  return (env.DEMO_LOCKED ?? '').trim().toLowerCase() === 'true';
}
