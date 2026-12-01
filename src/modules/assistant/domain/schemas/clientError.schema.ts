import { array, enum_, optional, string } from '@forklaunch/validator/zod';

/** What the web app sends about an error it caught; bounded so a report stays small. */
export const ClientErrorReportSchema = {
  kind: enum_({ render: 'render', uncaught: 'uncaught', rejection: 'rejection' }),
  name: string.max(120),
  message: string.max(1000),
  stack: optional(string.max(4000)),
  componentStack: optional(string.max(4000)),
  route: string.max(200),
  release: optional(string.max(64)),
  tags: optional(array(string.max(64)).max(10))
};
