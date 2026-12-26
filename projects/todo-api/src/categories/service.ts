import type { DatabaseSync } from 'node:sqlite';
import type { JsonObject } from '../body.ts';
import { inTransaction } from '../db.ts';
import { ApiError } from '../errors.ts';
import type { CategoriesRepository, Category } from './repository.ts';
import { validateCategoryName } from './validation.ts';

export type CategoriesService = ReturnType<typeof createCategoriesService>;

export function createCategoriesService(db: DatabaseSync, categories: CategoriesRepository) {
  return {
    list(): Category[] {
      return categories.list();
    },

    create(body: JsonObject): Category {
      const name = validateCategoryName(body);
      // SQLite ignores case only for ASCII and compares encodings byte by byte, so the key is made here.
      const nameKey = name.normalize('NFC').toLowerCase().normalize('NFC');
      return inTransaction(db, () => {
        if (categories.nameKeyExists(nameKey)) throw new ApiError(409, 'Category already exists');
        return categories.insert(name, nameKey);
      });
    },

    delete(id: string): void {
      inTransaction(db, () => {
        if (!categories.exists(id)) throw new ApiError(404, 'Category not found');
        if (categories.isInUse(id)) throw new ApiError(409, 'Category is in use');
        categories.delete(id);
      });
    },
  };
}
