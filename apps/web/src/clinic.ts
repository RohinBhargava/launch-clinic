import { auth } from './auth';
import { forgetToken } from './api';

/* A clinic is an IAM organization. The services read the active one from the
   sign-in token, so the token is thrown away whenever it changes. */

export type ClinicChoice = { id: string; name: string };

export function useClinics() {
  const session = auth.useSession();
  const list = auth.useListOrganizations();
  // Anything that is not the expected shape (a wrong address answers with a web page) counts as signed out.
  const clinics: ClinicChoice[] = (Array.isArray(list.data) ? list.data : []).map(({ id, name }) => ({ id, name }));
  const user = session.data?.user?.email ? session.data.user : null;
  const activeId = (user && session.data?.session?.activeOrganizationId) || null;
  return {
    user,
    sessionPending: session.isPending,
    sessionError: session.error,
    retrySession: session.refetch,
    clinics,
    clinicsPending: list.isPending,
    clinicsError: list.error ? 'We couldn’t load your clinics.' : '',
    activeId,
    active: clinics.find(clinic => clinic.id === activeId) ?? null,
  };
}

export async function switchClinic(organizationId: string) {
  const result = await auth.organization.setActive({ organizationId });
  if (result.error) throw new Error(result.error.message || 'We couldn’t switch clinics. Try again.');
  forgetToken();
}

export async function createClinic(name: string) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'clinic';
  const slug = `${base}-${Math.random().toString(36).slice(2, 7)}`;
  const result = await auth.organization.create({ name, slug });
  if (result.error || !result.data) throw new Error(result.error?.message || 'We couldn’t create that clinic. Try again.');
  await switchClinic(result.data.id);
}

export async function signOut() {
  const result = await auth.signOut();
  forgetToken();
  if (result.error) throw new Error('You could not be signed out. Try again.');
}
