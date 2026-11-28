export const VisitStatus = {
  SCHEDULED: 'scheduled',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled'
} as const;
export type VisitStatus = (typeof VisitStatus)[keyof typeof VisitStatus];
