export const SummaryJobStatus = {
  PENDING: 'pending',
  RUNNING: 'running',
  DONE: 'done',
  FAILED: 'failed'
} as const;
export type SummaryJobStatus =
  (typeof SummaryJobStatus)[keyof typeof SummaryJobStatus];
