# 0002. Field-level encryption for personal and health data

Status: Accepted

## Context

The app stores patient names, contact details, visit reasons, clinician
notes and assistant messages. Disk or snapshot encryption alone leaves this
readable to anyone with database access, in backups and in exports.

## Decision

Every stored field is classified where its entity is defined
(`.compliance('none' | 'pii' | 'phi' | 'pci')`). Classified fields are
encrypted by the framework on flush with AES-256-GCM under a key derived per
organization (HKDF from `ENCRYPTION_KEY`), and read only through `.deanon`
(plaintext, audited) or `.anon` (de-identified). Fields that must be looked
up by value are declared `queryable` and get a keyed blind index
(`<column>_idx`). Changing a field's classification ships with a migration
that seals existing rows (`reencryptEncryptedColumns`).

## Consequences

- Equality lookups only; no `LIKE`, ranges or sorting on encrypted fields.
- A row read under the wrong organization fails rather than returning
  ciphertext; every read path binds the tenant first.
- Key rotation is a sweep (`.claude/skills/encryption-key-rotation`).
