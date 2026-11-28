export const VisitType = {
  NEW_PATIENT: 'new-patient',
  FOLLOW_UP: 'follow-up',
  TELEHEALTH: 'telehealth',
  PROCEDURE: 'procedure'
} as const;
export type VisitType = (typeof VisitType)[keyof typeof VisitType];
