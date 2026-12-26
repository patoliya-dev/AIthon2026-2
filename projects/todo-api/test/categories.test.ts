import assert from 'node:assert/strict';
import { test } from 'node:test';
import { expectError, expectNoContent, expectStatus, messages, startApp } from './helpers.ts';
import type { Category } from './helpers.ts';

test('KAN-6 AC1: creating a category trims the name and returns id and name', async (t) => {
  const app = await startApp(t);
  const reply = await app.post<Category>('/categories', { name: ' Work ' });
  const category = expectStatus(reply, 201);
  assert.equal(typeof category.id, 'string');
  assert.notEqual(category.id, '');
  assert.deepEqual(category, { id: category.id, name: 'Work' });
});

test('KAN-6 AC1: a category name keeps its case, inner spaces, long length and NUL characters', async (t) => {
  const app = await startApp(t);
  for (const name of ['My  WoRk', 'x'.repeat(5000), 'a\u0000b']) {
    assert.equal((await app.newCategory(name)).name, name);
  }
  const { data } = expectStatus(await app.get<{ data: Category[] }>('/categories'), 200);
  assert.deepEqual(data.map(({ name }) => name), ['My  WoRk', 'x'.repeat(5000), 'a\u0000b']);
});

test('KAN-6 AC5: a missing, null, non-text, empty or blank category name is rejected', async (t) => {
  const app = await startApp(t);
  for (const body of [{}, { name: null }, { name: 5 }, { name: ['Work'] }, { name: '' }, { name: '   ' }]) {
    await app.rejects('POST', '/categories', body, 400, messages.nameRequired);
  }
});

const duplicates = [
  ['another case with spaces', 'work', ' Work '],
  ['non-English letters', '\u00c9cole', '\u00e9cole'],
  ['Cyrillic letters', '\u0420\u0430\u0431\u043e\u0442\u0430', '\u0420\u0410\u0411\u041e\u0422\u0410'],
  ['a decomposed encoding', '\u00c9cole', 'E\u0301cole'],
  ['a decomposed encoding in another case', '\u00c9cole', 'e\u0301cole'],
  ['a letter whose capital has no single code point', '\u01f0', 'J\u030c'],
] as const;
for (const [label, first, second] of duplicates) {
  test(`KAN-6 AC5: a duplicate category name in ${label} is rejected`, async (t) => {
    for (const [existing, sent] of [[first, second], [second, first]]) {
      const app = await startApp(t);
      await app.newCategory(existing);
      await app.rejects('POST', '/categories', { name: sent }, 409, messages.nameTaken);
    }
  });
}

test('KAN-6 AC1: names that differ by more than case are separate categories', async (t) => {
  const app = await startApp(t);
  for (const name of ['Ecole', '\u00c9cole', 'Work', 'Work 2']) await app.newCategory(name);
});

test('KAN-6 AC1: the name of a deleted category can be used again', async (t) => {
  const app = await startApp(t);
  const { id } = await app.newCategory('Work');
  expectNoContent(await app.delete(`/categories/${id}`));
  assert.notEqual((await app.newCategory('Work')).id, id);
});

test('KAN-6 AC1: categories are listed in creation order', async (t) => {
  const app = await startApp(t);
  assert.deepEqual(expectStatus(await app.get('/categories'), 200), { data: [] });
  const work = await app.newCategory('Work');
  const home = await app.newCategory('Home');
  assert.deepEqual(expectStatus(await app.get('/categories'), 200), {
    data: [{ id: work.id, name: 'Work' }, { id: home.id, name: 'Home' }],
  });
});

test('KAN-6 AC1: deleting an unused category returns 204 and removes only that one', async (t) => {
  const app = await startApp(t);
  const work = await app.newCategory('Work');
  const home = await app.newCategory('Home');
  expectNoContent(await app.delete(`/categories/${work.id}`));
  assert.deepEqual((await app.get('/categories')).body, { data: [home] });
});

test('KAN-6 AC5: deleting an unknown or already deleted category returns 404', async (t) => {
  const app = await startApp(t);
  const { id } = await app.newCategory('Work');
  await app.newCategory('Home');
  expectNoContent(await app.delete(`/categories/${id}`));
  for (const unknown of [id, '999999', 'abc', '02', '2.0', '2abc', '99999999999999999999']) {
    await app.rejects('DELETE', `/categories/${unknown}`, undefined, 404, messages.noCategory);
  }
});

test('KAN-6 AC4: a category used by a todo of any status cannot be deleted', async (t) => {
  const app = await startApp(t);
  for (const status of ['TODO', 'IN_PROGRESS', 'DONE']) {
    const { id } = await app.newCategory(status);
    await app.newTodo({ status, categoryId: id });
    await app.rejects('DELETE', `/categories/${id}`, undefined, 409, messages.inUse);
  }
});

test('KAN-6 AC4: a category given to a todo by PATCH cannot be deleted', async (t) => {
  const app = await startApp(t);
  const { id } = await app.newCategory('Work');
  const todo = await app.newTodo();
  expectStatus(await app.patch(`/todos/${todo.id}`, { categoryId: id }), 200);
  await app.rejects('DELETE', `/categories/${id}`, undefined, 409, messages.inUse);
});

test('KAN-6 AC4: a category can be deleted once no todo uses it', async (t) => {
  const app = await startApp(t);
  const other = await app.newCategory('Other');
  const release = {
    deleted: (id: string) => app.delete(`/todos/${id}`),
    cleared: (id: string) => app.patch(`/todos/${id}`, { categoryId: null }),
    changed: (id: string) => app.patch(`/todos/${id}`, { categoryId: other.id }),
  };
  for (const [name, action] of Object.entries(release)) {
    const category = await app.newCategory(name);
    const first = await app.newTodo({ categoryId: category.id });
    const second = await app.newTodo({ categoryId: category.id });
    await action(first.id);
    expectError(await app.delete(`/categories/${category.id}`), 409, messages.inUse);
    await action(second.id);
    expectNoContent(await app.delete(`/categories/${category.id}`));
  }
});
