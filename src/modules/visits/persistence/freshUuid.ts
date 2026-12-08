import { randomUUID } from 'node:crypto';

// A restored VM can inherit the snapshot's buffered UUID bytes.
export function freshUuid() {
  return randomUUID({ disableEntropyCache: true });
}
