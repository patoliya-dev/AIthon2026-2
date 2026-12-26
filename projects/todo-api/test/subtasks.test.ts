import assert from 'node:assert/strict';
import { test } from 'node:test';
import { expectNoContent, expectStatus, messages, startApp, tick } from './helpers.ts';
import type { Subtask, TestApp, Todo } from './helpers.ts';

interface Fixture {
  todo: Todo;
  first: Subtask;
  second: Subtask;
  path: string;
}

/** A todo with two done subtasks, moved to the given status. */
async function todoWithDoneSubtasks(app: TestApp, status: string): Promise<Fixture> {
  const { id } = await app.newTodo();
  const first = await app.newSubtask(id, 'First', true);
  const second = await app.newSubtask(id, 'Second', true);
  const todo = expectStatus(await app.patch<Todo>(`/todos/${id}`, { status }), 200);
  return { todo, first, second, path: `/todos/${id}/subtasks` };
}

test('KAN-6 AC1: adding subtasks returns the whole todo with them in creation order', async (t) => {
  const app = await startApp(t);
  const todo = await app.newTodo({ description: 'Slides' });
  const path = `/todos/${todo.id}/subtasks`;
  const one = expectStatus(await app.post<Todo>(path, { title: 'First' }), 201);
  const two = expectStatus(await app.post<Todo>(path, { title: ' Second ' }), 201);
  const [first, second] = two.subtasks;
  assert.equal(typeof first.id, 'string');
  assert.equal(typeof second.id, 'string');
  assert.notEqual(first.id, second.id);
  assert.deepEqual(one, { ...todo, updatedAt: one.updatedAt, subtasks: [first] });
  assert.deepEqual(two, {
    ...todo,
    updatedAt: two.updatedAt,
    subtasks: [{ id: first.id, title: 'First', done: false }, { id: second.id, title: 'Second', done: false }],
  });
  assert.deepEqual(await app.getTodo(todo.id), two);
});

test('KAN-6 AC2: a new subtask is not done, whatever is sent for done', async (t) => {
  const app = await startApp(t);
  const { id } = await app.newTodo();
  for (const extra of [{}, { done: true }, { done: 'yes' }, { done: null }]) {
    const todo = expectStatus(await app.post<Todo>(`/todos/${id}/subtasks`, { title: 'A', ...extra }), 201);
    assert.equal(todo.subtasks.at(-1)?.done, false);
  }
  await app.rejects('PATCH', `/todos/${id}`, { status: 'DONE' }, 409, messages.openSubtasks);
});

test('KAN-6 AC5: a missing, null, non-text, empty or blank subtask title is rejected', async (t) => {
  const app = await startApp(t);
  const { id } = await app.newTodo();
  const subtask = await app.newSubtask(id, 'Step');
  await app.rejects('POST', `/todos/${id}/subtasks`, {}, 400, messages.titleRequired);
  for (const title of [null, 123, '', '   ']) {
    await app.rejects('POST', `/todos/${id}/subtasks`, { title }, 400, messages.titleRequired);
    await app.rejects('PATCH', `/todos/${id}/subtasks/${subtask.id}`, { title }, 400, messages.titleRequired);
  }
});

test('KAN-6 AC5: a subtask title of 101 characters is rejected', async (t) => {
  const app = await startApp(t);
  const { id } = await app.newTodo();
  const subtask = await app.newSubtask(id, 'Step');
  for (const title of ['x'.repeat(101), '\u{1F600}'.repeat(101)]) {
    await app.rejects('POST', `/todos/${id}/subtasks`, { title }, 400, messages.titleLong);
    await app.rejects('PATCH', `/todos/${id}/subtasks/${subtask.id}`, { title }, 400, messages.titleLong);
  }
});

test('KAN-6 AC1: a subtask title may have 100 characters after trimming', async (t) => {
  const app = await startApp(t);
  const { id } = await app.newTodo();
  const target = await app.newSubtask(id, 'Step');
  for (const title of ['x'.repeat(100), '\u{1F600}'.repeat(100), 'a\u0000b']) {
    assert.equal((await app.newSubtask(id, `  ${title}  `)).title, title);
    const changed = await app.patch<Todo>(`/todos/${id}/subtasks/${target.id}`, { title: `  ${title}  ` });
    assert.equal(expectStatus(changed, 200).subtasks[0].title, title);
    const saved = await app.getTodo(id);
    assert.deepEqual([saved.subtasks[0].title, saved.subtasks.at(-1)?.title], [title, title]);
  }
});

test('KAN-6 AC3: changing a subtask changes only the field sent', async (t) => {
  const app = await startApp(t);
  const { id } = await app.newTodo();
  const target = await app.newSubtask(id, 'Target');
  const other = await app.newSubtask(id, 'Other');
  const todo = await app.getTodo(id);
  const steps: [object, Subtask][] = [
    [{ done: true }, { ...target, done: true }],
    [{ title: 'New' }, { ...target, title: 'New', done: true }],
    [{ done: false }, { ...target, title: 'New', done: false }],
    [{ title: 'Both', done: true, id: '999' }, { ...target, title: 'Both', done: true }],
  ];
  for (const [body, expected] of steps) {
    const changed = expectStatus(await app.patch<Todo>(`/todos/${id}/subtasks/${target.id}`, body), 200);
    assert.deepEqual(changed, { ...todo, updatedAt: changed.updatedAt, subtasks: [expected, other] });
    assert.deepEqual(await app.getTodo(id), changed);
  }
});

test('KAN-6 AC5: a done that is not true or false is rejected', async (t) => {
  const app = await startApp(t);
  const { id } = await app.newTodo();
  const subtask = await app.newSubtask(id, 'Step');
  for (const done of ['true', 1, 0, null, []]) {
    await app.rejects('PATCH', `/todos/${id}/subtasks/${subtask.id}`, { title: 'New', done }, 400, messages.body);
  }
});

test('KAN-6 AC1: deleting a subtask returns 204 and leaves the others', async (t) => {
  const app = await startApp(t);
  const { id } = await app.newTodo();
  const first = await app.newSubtask(id, 'First');
  const second = await app.newSubtask(id, 'Second');
  expectNoContent(await app.delete(`/todos/${id}/subtasks/${first.id}`));
  assert.deepEqual((await app.getTodo(id)).subtasks, [second]);
  await app.rejects('DELETE', `/todos/${id}/subtasks/${first.id}`, undefined, 404, messages.noSubtask);
});

test('KAN-6 AC4: deleting the last open subtask lets the todo be DONE', async (t) => {
  const app = await startApp(t);
  const { id } = await app.newTodo();
  const subtask = await app.newSubtask(id, 'Step');
  expectNoContent(await app.delete(`/todos/${id}/subtasks/${subtask.id}`));
  assert.equal(expectStatus(await app.patch<Todo>(`/todos/${id}`, { status: 'DONE' }), 200).status, 'DONE');
});

test('KAN-6 AC5: a subtask request under an unknown todo returns Todo not found', async (t) => {
  const app = await startApp(t);
  const { id } = await app.newTodo();
  const subtask = await app.newSubtask(id, 'Step');
  for (const unknown of ['999999', 'abc', `0${id}`]) {
    const path = `/todos/${unknown}/subtasks`;
    await app.rejects('POST', path, { title: 'A' }, 404, messages.noTodo);
    await app.rejects('PATCH', `${path}/${subtask.id}`, { done: true }, 404, messages.noTodo);
    await app.rejects('DELETE', `${path}/${subtask.id}`, undefined, 404, messages.noTodo);
  }
});

test('KAN-6 AC5: a subtask that is unknown or belongs to another todo returns Subtask not found', async (t) => {
  const app = await startApp(t);
  const { id } = await app.newTodo();
  const own = await app.newSubtask(id, 'Own');
  const other = await app.newTodo();
  const foreign = await app.newSubtask(other.id, 'Foreign');
  for (const unknown of [foreign.id, '999999', 'abc', `0${own.id}`]) {
    const path = `/todos/${id}/subtasks/${unknown}`;
    await app.rejects('PATCH', path, { done: true }, 404, messages.noSubtask);
    await app.rejects('DELETE', path, undefined, 404, messages.noSubtask);
  }
});

test('KAN-6 AC3: adding, changing and deleting a subtask update the updatedAt of its todo only', async (t) => {
  const app = await startApp(t);
  const other = await app.newTodo();
  const { id, createdAt } = await app.newTodo();
  const step = await app.newSubtask(id, 'Step');
  const path = `/todos/${id}/subtasks`;
  let previous = await app.getTodo(id);
  const requests = [
    () => app.post(path, { title: 'Another' }),
    () => app.patch(`${path}/${step.id}`, { title: 'New' }),
    () => app.patch(`${path}/${step.id}`, { done: true }),
    () => app.delete(`${path}/${step.id}`),
  ];
  for (const request of requests) {
    await tick();
    await request();
    const current = await app.getTodo(id);
    assert.ok(current.updatedAt > previous.updatedAt, 'updatedAt must be later');
    assert.equal(current.createdAt, createdAt);
    previous = current;
  }
  assert.deepEqual(await app.getTodo(other.id), other);
});

test('KAN-6 AC3: a subtask PATCH with nothing to change succeeds and updates updatedAt', async (t) => {
  const app = await startApp(t);
  for (const status of ['TODO', 'DONE']) {
    const { todo, first, path } = await todoWithDoneSubtasks(app, status);
    await tick();
    const changed = expectStatus(await app.patch<Todo>(`${path}/${first.id}`, {}), 200);
    assert.ok(changed.updatedAt > todo.updatedAt);
    assert.deepEqual(changed, { ...todo, updatedAt: changed.updatedAt });
  }
});

test('KAN-6 AC4: a subtask cannot be added to a DONE todo', async (t) => {
  const app = await startApp(t);
  const { path } = await todoWithDoneSubtasks(app, 'DONE');
  const createdDone = await app.newTodo({ status: 'DONE' });
  await app.rejects('POST', path, { title: 'A' }, 409, messages.alreadyDone);
  await app.rejects('POST', path, { title: 'A', done: true }, 409, messages.alreadyDone);
  await app.rejects('POST', `/todos/${createdDone.id}/subtasks`, { title: 'A' }, 409, messages.alreadyDone);
});

test('KAN-6 AC4: a subtask of a DONE todo cannot be reopened', async (t) => {
  const app = await startApp(t);
  const { first, path } = await todoWithDoneSubtasks(app, 'DONE');
  await app.rejects('PATCH', `${path}/${first.id}`, { title: 'New', done: false }, 409, messages.alreadyDone);
  await app.rejects('PATCH', `${path}/${first.id}`, { done: false }, 409, messages.alreadyDone);
});

test('KAN-6 AC4: renaming, completing and deleting a subtask of a DONE todo are allowed', async (t) => {
  const app = await startApp(t);
  const { todo, first, second, path } = await todoWithDoneSubtasks(app, 'DONE');
  const renamed = expectStatus(await app.patch<Todo>(`${path}/${first.id}`, { title: 'New' }), 200);
  assert.deepEqual(renamed.subtasks, [{ ...first, title: 'New' }, second]);
  expectStatus(await app.patch(`${path}/${first.id}`, { done: true }), 200);
  expectNoContent(await app.delete(`${path}/${first.id}`));
  const { status, subtasks } = await app.getTodo(todo.id);
  assert.deepEqual({ status, subtasks }, { status: 'DONE', subtasks: [second] });
});

test('KAN-6 AC4: after a todo leaves DONE its subtasks can be added and reopened', async (t) => {
  const app = await startApp(t);
  for (const status of ['IN_PROGRESS', 'TODO']) {
    const { todo, first, path } = await todoWithDoneSubtasks(app, 'DONE');
    expectStatus(await app.patch(`/todos/${todo.id}`, { status }), 200);
    expectStatus(await app.post(path, { title: 'A' }), 201);
    const reopened = expectStatus(await app.patch<Todo>(`${path}/${first.id}`, { done: false }), 200);
    assert.deepEqual(reopened.subtasks.map(({ done }) => done), [false, true, false]);
  }
});
