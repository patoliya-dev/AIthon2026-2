import type { DatabaseSync } from 'node:sqlite';
import type { JsonObject } from '../body.ts';
import { inTransaction } from '../db.ts';
import { ApiError } from '../errors.ts';
import type { Tag, TagsRepository } from './repository.ts';
import { validateTagName } from './validation.ts';

export type TagsService = ReturnType<typeof createTagsService>;

const tagExists = () => new ApiError(409, 'Tag already exists.');

export function createTagsService(db: DatabaseSync, tags: TagsRepository) {
  return {
    create(body: JsonObject): Tag {
      const name = validateTagName(body);
      // SQLite ignores case only for ASCII and compares encodings byte by byte, so the key is made here.
      const nameKey = name.normalize('NFC').toLowerCase().normalize('NFC');
      return inTransaction(db, () => {
        if (tags.nameKeyExists(nameKey)) throw tagExists();
        const tag = tags.insert(name, nameKey);
        if (tag === undefined) throw tagExists();
        return tag;
      });
    },
  };
}
