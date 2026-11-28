export const VisitCodeKind = {
  DIAGNOSIS: 'diagnosis',
  PROCEDURE: 'procedure'
} as const;
export type VisitCodeKind = (typeof VisitCodeKind)[keyof typeof VisitCodeKind];
