# SPEC — backup and restore work with the app's own queries (#1001)

On the phone, `VACUUM INTO` fails with `cannot VACUUM - SQL statements in
progress` while any statement on the connection has not finished. Drizzle's
expo-sqlite session runs a raw-SQL `.get()` as one step and never resets or
finalizes the statement, so `enableForeignKeys`, run at every app start,
left one in progress. Back Up failed, and so did Restore, which writes a
backup first.

## Behaviors

| #   | Behavior                                                                                          |
| --- | ------------------------------------------------------------------------------------------------- |
| B1  | After the database is opened (`enableForeignKeys`), `VACUUM INTO` on the same connection succeeds |
| B2  | After a pulled row whose parent is here is applied, `VACUUM INTO` succeeds                        |
| B3  | After a pulled row whose parent is missing is handled, `VACUUM INTO` succeeds                     |
| B4  | After the orphan sweep moves a row, `VACUUM INTO` succeeds                                        |
| B5  | A raw `.get()` in `app/src` fails lint                                                            |
| B6  | A backup or restore that fails logs its error                                                     |

## Must not change

- What `enableForeignKeys`, the sync apply path and the orphan sweep write
  (`phone-foreign-keys-spec.md`).
- No schema change, no new dependency, no new string.

## Rejected

- **A second connection for `VACUUM INTO`.** It hides the open statements
  instead of closing them, and they also hold a read transaction open.
- **Patching Drizzle.** The lint rule covers the one call shape that leaves
  a statement open.
