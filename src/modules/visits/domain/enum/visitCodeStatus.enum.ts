// What the coding service said about a code a person entered.
export const VisitCodeStatus = {
  VALID: 'valid',
  INVALID: 'invalid'
} as const;
export type VisitCodeStatus =
  (typeof VisitCodeStatus)[keyof typeof VisitCodeStatus];
