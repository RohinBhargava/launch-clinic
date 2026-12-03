import { array, enum_, optional, string } from '@forklaunch/validator/zod';

/**
 * What the web app sends about an error it caught: no message text (it can
 * quote what was on screen), only a fingerprint to group repeats, the error
 * type and the code locations. Bounded so a report stays small.
 */
export const ClientErrorReportSchema = {
  kind: enum_({ render: 'render', uncaught: 'uncaught', rejection: 'rejection' }),
  name: string.max(120),
  fingerprint: string.regex(/^[0-9a-f]{16}$/),
  stack: optional(string.max(4000)),
  componentStack: optional(string.max(4000)),
  route: string.max(200),
  release: optional(string.max(64)),
  tags: optional(array(string.max(64)).max(10))
};
