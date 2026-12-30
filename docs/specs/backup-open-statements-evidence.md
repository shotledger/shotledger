# EVIDENCE — backup and restore work with the app's own queries

Spec: [`backup-open-statements-spec.md`](./backup-open-statements-spec.md).

- **Spec approval:** not obtained (autonomous run).
- **Source state:** `fix/1001-backup-vacuum`, from `origin/main` at `ec5377fa`.
- **Tier:** 2 (bug fix; touches the sync apply path).
- **Reproduce:** `pnpm check && node scripts/manual-mutation-foreign-keys.mjs`.

## 1. Behaviors → evidence

`ES` = `app/src/db/expo-statements.test.ts`, which runs Drizzle's real
expo-sqlite session over better-sqlite3 with expo's statement behaviour.

| #   | Evidence                                                               |
| --- | ---------------------------------------------------------------------- |
| B1  | ES "opening the database leaves VACUUM INTO possible"                  |
| B2  | ES "applying a pulled row whose parent is here…"                       |
| B3  | ES "holding a row whose parent is missing…"                            |
| B4  | ES "sweeping an orphan row…"                                           |
| B5  | `eslint` on a probe file with both call shapes reported two errors     |
| B6  | No test; the two `console.warn` calls in `use-backup-export-import.ts` |

**RED observed:** with `foreign-keys.ts` and `sync-store.ts` as on `main`, B1
to B4 failed with `This database connection is busy executing a query`. The
fifth ES test, the premise that a raw `.get()` blocks `VACUUM INTO`, passes
both ways.

## 2. Gauntlet

- `pnpm check`: passed (exit 0). vitest: 4923 passed, 1 skipped; jest: 1188 passed.
- `node scripts/manual-mutation-foreign-keys.mjs`: 23/23 mutants killed, four
  of them new and each putting one raw `.get()` back.
- No dependency change, so no supply-chain layer.

## 3. Real execution

A release APK on a Samsung Galaxy S26+ (Android), installed over the previous
build:

- Before: Back Up failed, with and without photos, share sheet and folder;
  logcat showed `cannot VACUUM - SQL statements in progress`.
- After: Back Up saved a bundle; `integrity_check` was `ok` and
  `foreign_key_check` empty on its database.
- Restore From Backup of that bundle succeeded and the app reloaded. A second
  backup taken afterwards had every table identical to the first.

## 4. Known limits

- The fake driver models expo-sqlite's behaviour from its Kotlin module; it is
  not expo-sqlite. §3 is the check on the real one. iOS was not run.
- The lint rule matches a tagged `sql` or an `sql.…()` call passed straight to
  `.get()`. A query built in a variable first is not caught.
