// How much of its AI allowance each demo sandbox has used in this service:
// a short sandbox id, the kind of use and a count, no personal data. Defined
// once in @launch-clinic/core (demo/aiAllowance.ts), where the counting and
// the sandbox sweep's delete live; registered here so this service's ORM and
// migrations know the table.
export { DemoSandboxAiUsage } from '@launch-clinic/core';
