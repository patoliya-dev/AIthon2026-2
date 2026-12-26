import assert from 'node:assert/strict';
import { test } from 'node:test';
import { expectError, expectNoContent, messages, openApp, tempDatabasePath } from './helpers.ts';

test('KAN-6 AC6: categories, todos and subtasks are unchanged after a restart', async (t) => {
  const path = tempDatabasePath(t);
  const app = await openApp(path);
  t.after(() => app.close());
  const category = await app.newCategory('\u00c9cole');
  const todo = await app.newTodo({ description: 'a\u0000b', dueDate: '2026-12-31', categoryId: category.id });
  await app.newSubtask(todo.id, 'Done', true);
  await app.newSubtask(todo.id, 'Open');
  const before = await app.snapshot();
  await app.close();

  const restarted = await openApp(path);
  t.after(() => restarted.close());
  assert.deepEqual(await restarted.snapshot(), before);
  expectError(await restarted.post('/categories', { name: 'e\u0301cole' }), 409, messages.nameTaken);
  expectError(await restarted.delete(`/categories/${category.id}`), 409, messages.inUse);
  expectError(await restarted.patch(`/todos/${todo.id}`, { status: 'DONE' }), 409, messages.openSubtasks);
});

test('KAN-6 AC6: ids of deleted items are not reused after a restart', async (t) => {
  const path = tempDatabasePath(t);
  const app = await openApp(path);
  t.after(() => app.close());
  const parent = await app.newTodo();
  const subtask = await app.newSubtask(parent.id, 'Step');
  const todo = await app.newTodo();
  const category = await app.newCategory('Work');
  expectNoContent(await app.delete(`/todos/${parent.id}/subtasks/${subtask.id}`));
  expectNoContent(await app.delete(`/todos/${todo.id}`));
  expectNoContent(await app.delete(`/categories/${category.id}`));
  await app.close();

  const restarted = await openApp(path);
  t.after(() => restarted.close());
  assert.notEqual((await restarted.newTodo()).id, todo.id);
  assert.notEqual((await restarted.newCategory('Work')).id, category.id);
  assert.notEqual((await restarted.newSubtask(parent.id, 'Step')).id, subtask.id);
});
