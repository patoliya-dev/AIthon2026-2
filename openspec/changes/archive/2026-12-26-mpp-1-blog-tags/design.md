# Design

## Context

Categories already solve most of this problem: a trimmed name that is unique ignoring case, kept in a `name_key TEXT NOT NULL UNIQUE` column that the service computes and checks inside `inTransaction` (BEGIN IMMEDIATE). Tags follow that pattern as a separate feature folder, `src/tags/`.

## Goals / Non-Goals

**Goals:** a case-folded unique key in the database (AC7), and a duplicate that always returns 409, even if the database is the one that refuses it.

**Non-Goals:** sharing code with categories by refactoring them. Categories stay as they are.

## Decisions

- **Migration 2 appended to `migrations` in `src/db.ts`:** `CREATE TABLE tags (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE) STRICT;`. Migration 1 is not edited. AUTOINCREMENT keeps ids from being reused, as for the other tables.
- **Normalising the name (validation):** `name.trim().replace(/\s+/gu, ' ')`. JavaScript's `\s` matches exactly the characters `trim()` removes (checked over every code point), so trimming and collapsing agree on what whitespace is. Then check blank (`Tag name is required`), then `[...name].length > 50` (`Tag name must be 50 characters or fewer.`). Spreading the string counts code points, where `.length` would count UTF-16 units and reject 26 emoji as 52. The normalised name is what gets saved, returned and keyed.
- **Name key:** `name.normalize('NFC').toLowerCase().normalize('NFC')`, the same as categories, computed from the normalised name, so `École` written two ways and in any case, or `Web  Development` and `web development`, give one key. SQLite's `NOCASE` was rejected because it folds ASCII only.
- **Check and insert in one `inTransaction`:** BEGIN IMMEDIATE serialises writers, so the check sees every committed tag. In addition, the repository's insert catches a SQLite unique-constraint error on `tags.name_key` (`errcode` 2067, `SQLITE_CONSTRAINT_UNIQUE`) and the service turns it into 409 `Tag already exists.`. This is a safety net in case the pre-check ever misses a duplicate. A second process holding the write lock gets SQLITE_BUSY (no busy timeout is set), which is a 500; that is out of scope for this change. Any other database error stays a 500.
- **Reading the name:** select `CAST(name AS BLOB)` and decode it with `decodeText`, as categories do, so a name holding a NUL character is returned whole. Only the insert returns a name today, but the repository should not hold a read path that cuts text.
- **Messages:** `Tag name is required`, `Tag name must be 50 characters or fewer.` and `Tag already exists.` (the last two with the full stop) are constants in the tags feature and must match the spec byte for byte.

## Risks / Trade-offs

- [The full stops in `Tag already exists.` and `Tag name must be 50 characters or fewer.` differ from the category messages] → They are what the ticket and the engineer quote, and the proposal records them. The tests check the whole body.
- [Tags and categories now treat inner whitespace differently] → The engineer asked for tags only. Categories are a contract and stay unchanged.
- [Testing concurrency within one Node process cannot interleave synchronous `node:sqlite` calls] → The concurrent HTTP test still proves one 201 and the rest 409. A separate test inserts a duplicate key straight into the table to prove the database constraint exists.
