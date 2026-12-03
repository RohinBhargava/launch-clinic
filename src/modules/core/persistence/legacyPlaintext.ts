import type { EventArgs, EventSubscriber } from '@mikro-orm/core';
import { isCompliantField } from '@forklaunch/core/persistence';

/**
 * Expand/contract for a column that became encrypted.
 *
 * The release before the change reads and writes the old column as
 * plaintext. This release keeps the sealed value in a new column (the
 * entity property maps there with `.fieldName('<column>_sealed')`) and keeps
 * the old column up to date as well, through a plain "legacy" property
 * mapped to it, so the old release still running during a rolling deploy
 * keeps working against every row. The contract step, once no instance of the
 * old release is left, re-runs the backfill for rows the old release wrote,
 * drops the legacy columns and their constraints, and removes the legacy
 * properties (docs/runbooks/database-migrations.md).
 *
 * `copies` maps an entity name to { sealedProperty: legacyProperty }, or to
 * { property, date: true } for a date kept in a timestamp column.
 * Writes through the unit of work (create, assign + flush) are copied;
 * native bulk updates bypass entity events and are not.
 */
export type LegacyPlaintextCopies = Record<
  string,
  Record<string, string | { property: string; date: true }>
>;

function plaintextOf(value: unknown): unknown {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return isCompliantField(value) ? value.deanon : value;
}

export class LegacyPlaintextSubscriber implements EventSubscriber {
  constructor(private readonly copies: LegacyPlaintextCopies) {}

  private copy(args: EventArgs<object>): void {
    const pairs = this.copies[args.meta.className];
    if (!pairs) return;
    const entity = args.entity as Record<string, unknown>;
    for (const [sealed, target] of Object.entries(pairs)) {
      let plain = plaintextOf(entity[sealed]);
      // A partially loaded entity does not carry the field: leave it.
      if (plain === undefined) continue;
      // Null is copied only when this write cleared the field (erasure,
      // retention). A row the previous release wrote and the backfill has not
      // sealed yet is null here too, and keeps its plaintext.
      if (plain === null) {
        const payload = (args.changeSet?.payload ?? {}) as Record<
          string,
          unknown
        >;
        if (!(sealed in payload)) continue;
      }
      const legacy = typeof target === 'string' ? target : target.property;
      if (
        typeof target !== 'string' &&
        (typeof plain === 'string' || typeof plain === 'number')
      )
        plain = new Date(plain);
      const current = entity[legacy];
      const same =
        current instanceof Date && plain instanceof Date
          ? current.getTime() === plain.getTime()
          : current === plain;
      if (!same) entity[legacy] = plain;
    }
  }

  beforeCreate(args: EventArgs<object>): void {
    this.copy(args);
  }

  beforeUpdate(args: EventArgs<object>): void {
    this.copy(args);
  }
}

/**
 * Reads a sealed field during the expand/contract window: the sealed value
 * when the row has one, otherwise the plaintext the previous release wrote
 * (a row it created during the rollout, before the backfill sealed it).
 */
export function readSealed<T>(
  sealed: { deanon: T } | null | undefined,
  legacy: T | null | undefined
): T | null {
  if (sealed !== null && sealed !== undefined) return sealed.deanon;
  return legacy ?? null;
}
