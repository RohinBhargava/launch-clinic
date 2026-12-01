// The roles the framework surfaced for a request, kept with that request so a
// handler can shape its answer by role without asking IAM a second time.
const surfaced = new WeakMap<object, Set<string>>();

type SurfaceRoles = (payload: never, req?: never) => Promise<Set<string>>;

export function rememberCallerRoles<T extends { surfaceRoles?: SurfaceRoles }>(
  auth: T
): T {
  const surface = auth.surfaceRoles;
  if (!surface) return auth;
  return {
    ...auth,
    surfaceRoles: async (payload: never, req?: never) => {
      const roles = await surface(payload, req);
      if (req && typeof req === 'object') surfaced.set(req, roles);
      return roles;
    }
  };
}

const FULL_RECORD_ROLES = ['editor', 'admin', 'owner', 'system'];

/**
 * Minimum necessary: only staff who change records (editor and above) see a
 * patient's contact details, date of birth, notes and the clinical note.
 * A viewer, or a request whose roles are unknown, gets the limited view.
 */
export function seesFullHealthRecord(req: object): boolean {
  const roles = surfaced.get(req);
  return !!roles && FULL_RECORD_ROLES.some((role) => roles.has(role));
}
