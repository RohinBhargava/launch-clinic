// The error type is kept only when it is an identifier (TypeError,
// ChunkLoadError); free text sent in its place is reported as 'Error'.
export function errorTypeName(name: string): string {
  return /^[A-Za-z_$][\w$]{0,63}$/.test(name) ? name : 'Error';
}

// Same for the release label: a version or commit, otherwise 'unknown'.
export function releaseLabel(release: string | undefined): string | undefined {
  if (release === undefined) return undefined;
  return /^[\w.+-]{1,64}$/.test(release) ? release : 'unknown';
}
