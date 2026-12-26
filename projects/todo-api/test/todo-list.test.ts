import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import { expectError, expectNoContent, expectStatus, messages, startApp } from './helpers.ts';
import type { TestApp, Todo } from './helpers.ts';

interface TodoList {
  data: Todo[];
  total: number;
  page: number;
  limit: number;
}

const emptyList: TodoList = { data: [], total: 0, page: 1, limit: 20 };

async function list(app: TestApp, query = ''): Promise<TodoList> {
  return expectStatus(await app.get<TodoList>(`/todos${query}`), 200);
}

const titlesOf = ({ data }: TodoList) => data.map(({ title }) => title);

/** Checks the titles in order, for a list that fits on its first page. */
async function expectTitles(app: TestApp, query: string, titles: string[]): Promise<void> {
  const reply = await list(app, query);
  assert.deepEqual({ titles: titlesOf(reply), total: reply.total }, { titles, total: titles.length }, query);
}

async function addTitles(app: TestApp, titles: string[]): Promise<void> {
  for (const title of titles) await app.newTodo({ title });
}

const searchFor = (text: string) => `?search=${encodeURIComponent(text)}`;

async function rejectsValues(t: TestContext, name: keyof typeof messages, values: string[]): Promise<void> {
  const app = await startApp(t);
  await app.newTodo();
  for (const value of values) {
    const path = `/todos?${name}=${value}`;
    expectError(await app.get(path), 400, messages[name], path);
  }
}

test('KAN-7 AC1: status, priority and categoryId each filter alone', async (t) => {
  const app = await startApp(t);
  const work = await app.newCategory('Work');
  const home = await app.newCategory('Home');
  await app.newTodo({ title: 'A', status: 'IN_PROGRESS', priority: 'LOW', categoryId: work.id });
  await app.newTodo({ title: 'B', status: 'TODO', priority: 'LOW', categoryId: home.id });
  await app.newTodo({ title: 'C', status: 'IN_PROGRESS', priority: 'HIGH' });
  await app.newTodo({ title: 'D', status: 'DONE', priority: 'MEDIUM', categoryId: work.id });
  await expectTitles(app, '?status=TODO', ['B']);
  await expectTitles(app, '?status=IN_PROGRESS', ['A', 'C']);
  await expectTitles(app, '?status=DONE', ['D']);
  await expectTitles(app, '?priority=LOW', ['A', 'B']);
  await expectTitles(app, '?priority=MEDIUM', ['D']);
  await expectTitles(app, '?priority=HIGH', ['C']);
  await expectTitles(app, `?categoryId=${work.id}`, ['A', 'D']);
  await expectTitles(app, `?categoryId=${home.id}`, ['B']);
});

test('KAN-7 AC1: filters together return only todos that match all of them', async (t) => {
  const app = await startApp(t);
  const work = await app.newCategory('Work');
  const home = await app.newCategory('Home');
  const match = {
    title: 'Buy milk', status: 'IN_PROGRESS', priority: 'HIGH', categoryId: work.id, dueDate: '2000-01-01',
  };
  const inTitle = await app.newTodo(match);
  const step = await app.newSubtask(inTitle.id, 'Step');
  const inDescription = await app.newTodo({ ...match, title: 'Shop', description: 'milk' });
  const misses = [
    { status: 'TODO' }, { priority: 'LOW' }, { categoryId: home.id }, { categoryId: null },
    { dueDate: '9999-12-31' }, { dueDate: null },
  ];
  // Matching in both places shows that neither half of the search escapes the other filters.
  for (const miss of misses) await app.newTodo({ ...match, description: 'milk', ...miss });
  await app.newTodo({ ...match, title: 'Shop' });

  const query = `?status=IN_PROGRESS&priority=HIGH&categoryId=${work.id}&search=milk&overdue=true`;
  const { updatedAt } = await app.getTodo(inTitle.id);
  assert.deepEqual(await list(app, query), {
    data: [{ ...inTitle, updatedAt, subtasks: [step] }, inDescription], total: 2, page: 1, limit: 20,
  });
});

test('KAN-7 AC1: filters follow later changes and deletes', async (t) => {
  const app = await startApp(t);
  const a = await app.newTodo({ title: 'A', dueDate: '2000-01-01' });
  const b = await app.newTodo({ title: 'B', dueDate: '2000-01-01' });
  await expectTitles(app, '?overdue=true', ['A', 'B']);
  expectStatus(await app.patch(`/todos/${a.id}`, { status: 'DONE' }), 200);
  await expectTitles(app, '?overdue=true', ['B']);
  await expectTitles(app, '?status=DONE', ['A']);
  expectNoContent(await app.delete(`/todos/${b.id}`));
  assert.deepEqual(await list(app, '?overdue=true'), emptyList);
});

test('KAN-7 AC1: unknown query parameters are ignored', async (t) => {
  const app = await startApp(t);
  await addTitles(app, ['A', 'B']);
  const all = await list(app);
  assert.equal(all.total, 2);
  for (const query of ['?colour=red&status[]=DONE', '?Status=DONE', '?page[]=0&limit[a]=0', '?colour=a&colour=b']) {
    assert.deepEqual(await list(app, query), all, query);
  }
});

test('KAN-7 AC2: status and priority filters ignore case', async (t) => {
  const app = await startApp(t);
  await app.newTodo({ title: 'A', status: 'IN_PROGRESS', priority: 'HIGH' });
  await app.newTodo({ title: 'B', status: 'IN_PROGRESS', priority: 'LOW' });
  await app.newTodo({ title: 'C', status: 'TODO', priority: 'HIGH' });
  await app.newTodo({ title: 'D', status: 'DONE', priority: 'MEDIUM' });
  await expectTitles(app, '?status=IN_PROGRESS&priority=HIGH', ['A']);
  await expectTitles(app, '?status=in_progress&priority=High', ['A']);
  await expectTitles(app, '?status=todo', ['C']);
  await expectTitles(app, '?status=Done', ['D']);
  await expectTitles(app, '?priority=low', ['B']);
  await expectTitles(app, '?priority=mEDIUM', ['D']);
});

test('KAN-7 AC1: search looks in title and description, not in subtasks', async (t) => {
  const app = await startApp(t);
  await app.newTodo({ title: 'Buy milk' });
  await app.newTodo({ title: 'Shop', description: 'Bread and milk.' });
  const third = await app.newTodo({ title: 'Other' });
  await app.newSubtask(third.id, 'milk');
  await app.newTodo({ title: 'mi', description: 'lk' });
  await expectTitles(app, '?search=milk', ['Buy milk', 'Shop']);
});

test('KAN-7 AC2: search ignores case in any alphabet and the Unicode encoding used', async (t) => {
  const app = await startApp(t);
  const greek = '\u039F\u0394\u039F\u03A3\u0397';
  const finalSigma = '\u03BF\u03B4\u03BF\u03C2';
  const cyrillic = '\u041C\u043E\u043B\u043E\u043A\u043E';
  await addTitles(app, ['Buy MILK', '\u00C9cole', greek, finalSigma, cyrillic, 'Cafe\u0301']);
  await app.newTodo({ title: 'Note', description: '\u00C9T\u00C9' });
  await expectTitles(app, searchFor('milk'), ['Buy MILK']);
  await expectTitles(app, searchFor('\u00E9COLE'), ['\u00C9cole']);
  await expectTitles(app, searchFor('e\u0301cole'), ['\u00C9cole']);
  await expectTitles(app, searchFor('CAF\u00C9'), ['Cafe\u0301']);
  await expectTitles(app, searchFor('\u00E9t\u00E9'), ['Note']);
  await expectTitles(app, searchFor('\u043C\u041E\u041B'), [cyrillic]);
  for (const text of [finalSigma, '\u03BF\u03B4\u03BF\u03C3', '\u039F\u0394\u039F\u03A3']) {
    await expectTitles(app, searchFor(text), [greek, finalSigma]);
  }
});

test('KAN-7 AC2: search ignores the case of a German sharp s', async (t) => {
  const app = await startApp(t);
  const titles = ['STRA\u1E9EE', 'Stra\u00DFe'];
  await addTitles(app, titles);
  for (const title of titles) await expectTitles(app, searchFor(title), titles);
});

test('KAN-7 AC1: search matches every character as itself', async (t) => {
  const app = await startApp(t);
  await addTitles(app, ['50% off', '500 off', 'a_b', 'axb', "it's", 'a*b?']);
  await expectTitles(app, '?search=50%25', ['50% off']);
  await expectTitles(app, '?search=a_b', ['a_b']);
  await expectTitles(app, searchFor('\\'), []);
  await expectTitles(app, searchFor("'"), ["it's"]);
  await expectTitles(app, searchFor('*'), ['a*b?']);
  await app.newTodo({ title: 'C:\\temp' });
  await expectTitles(app, searchFor('\\'), ['C:\\temp']);
});

test('KAN-7 AC1: search finds text after a NUL character', async (t) => {
  const app = await startApp(t);
  await app.newTodo({ title: 'a\u0000Milk' });
  await app.newTodo({ title: 'B', description: 'b\u0000milk' });
  await app.newTodo({ title: 'milk' });
  await expectTitles(app, '?search=MILK', ['a\u0000Milk', 'B', 'milk']);
  await expectTitles(app, searchFor('\u0000m'), ['a\u0000Milk', 'B']);
});

test('KAN-7 AC1: spaces around the search text are ignored and spaces inside are kept', async (t) => {
  const app = await startApp(t);
  await addTitles(app, ['Buy milk', 'Buymilk']);
  await expectTitles(app, '?search=%20buy%20milk%20', ['Buy milk']);
  await expectTitles(app, '?search=buy%20%20milk', []);
  await expectTitles(app, '?search=%20buymilk', ['Buymilk']);
});

test('KAN-7 AC1: a blank search is no filter', async (t) => {
  const app = await startApp(t);
  await addTitles(app, ['A', 'B C']);
  const all = await list(app);
  assert.equal(all.total, 2);
  for (const query of ['?search=', '?search', '?search=%20%20']) assert.deepEqual(await list(app, query), all, query);
});

test('KAN-7 AC1: a repeated search uses the first value, even if it is blank', async (t) => {
  const app = await startApp(t);
  await addTitles(app, ['apple', 'pear']);
  await expectTitles(app, '?search=apple&search=pear', ['apple']);
  await expectTitles(app, '?search=pear&search=apple&search=', ['pear']);
  const all = await list(app);
  assert.deepEqual(await list(app, '?search=&search=pear'), all);
  assert.deepEqual(await list(app, '?search=%20&search=pear'), all);
});

test('KAN-7 AC1: overdue compares the due date with today in UTC and leaves out DONE todos', async (t) => {
  const zone = process.env.TZ;
  t.after(() => {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  });
  const app = await startApp(t);
  await app.newTodo({ title: '27 Feb', dueDate: '2026-02-27' });
  await app.newTodo({ title: '28 Feb', dueDate: '2026-02-28', status: 'IN_PROGRESS' });
  await app.newTodo({ title: '1 Mar', dueDate: '2026-03-01' });
  await app.newTodo({ title: '2 Mar', dueDate: '2026-03-02' });
  await app.newTodo({ title: 'No date' });
  await app.newTodo({ title: 'Done', dueDate: '2026-02-27', status: 'DONE' });
  const all = await list(app);
  assert.equal(all.total, 6);

  t.mock.timers.enable({ apis: ['Date'] });
  // One zone is ahead of UTC and one behind, so a local date would be wrong in one of them.
  for (const timeZone of ['Pacific/Kiritimati', 'America/Los_Angeles']) {
    process.env.TZ = timeZone;
    t.mock.timers.setTime(Date.parse('2026-02-28T23:59:59.999Z'));
    await expectTitles(app, '?overdue=true', ['27 Feb']);
    t.mock.timers.setTime(Date.parse('2026-03-01T00:00:00.000Z'));
    await expectTitles(app, '?overdue=true', ['27 Feb', '28 Feb']);
    assert.deepEqual(await list(app, '?overdue=false'), all);
    assert.deepEqual(await list(app, '?overdue=true&status=DONE'), emptyList);
  }
});

test('KAN-7 AC3: priority sorts LOW, MEDIUM, HIGH, with ties in creation order both ways', async (t) => {
  const app = await startApp(t);
  for (const [title, priority] of [['A', 'HIGH'], ['B', 'LOW'], ['C', 'MEDIUM'], ['D', 'LOW']]) {
    await app.newTodo({ title, priority });
  }
  await expectTitles(app, '?sort=priority', ['B', 'D', 'C', 'A']);
  await expectTitles(app, '?sort=priority&order=asc', ['B', 'D', 'C', 'A']);
  await expectTitles(app, '?sort=priority&order=desc', ['A', 'C', 'B', 'D']);
});

test('KAN-7 AC4: todos without a due date come last both ways, with ties in creation order', async (t) => {
  const app = await startApp(t);
  const dates = { A: null, B: '2030-02-01', C: '2030-01-01', D: '2030-02-01', E: null };
  for (const [title, dueDate] of Object.entries(dates)) await app.newTodo({ title, dueDate });
  await expectTitles(app, '?sort=dueDate', ['C', 'B', 'D', 'A', 'E']);
  await expectTitles(app, '?sort=dueDate&order=desc', ['B', 'D', 'C', 'A', 'E']);
});

test('KAN-7 AC4: createdAt follows creation order exactly, even within one millisecond', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-01-01T00:00:00.000Z') });
  const app = await startApp(t);
  await addTitles(app, ['A', 'B', 'C']);
  const { data } = await list(app);
  assert.equal(new Set(data.map(({ createdAt }) => createdAt)).size, 1);
  t.mock.timers.setTime(Date.parse('2026-01-02T00:00:00.000Z'));
  expectStatus(await app.patch(`/todos/${data[0].id}`, { description: 'Changed' }), 200);
  for (const query of ['', '?sort=createdAt', '?order=asc']) await expectTitles(app, query, ['A', 'B', 'C']);
  for (const query of ['?order=desc', '?sort=createdAt&order=desc']) await expectTitles(app, query, ['C', 'B', 'A']);
});

test('KAN-7 AC5: pages split a filtered and sorted list without repeats', async (t) => {
  const app = await startApp(t);
  const todos: [string, string | null, string][] = [
    ['A', null, 'TODO'], ['B', '2030-03-01', 'TODO'], ['X', '2030-01-01', 'DONE'], ['C', '2030-01-01', 'TODO'],
    ['D', '2030-03-01', 'TODO'], ['Y', '2030-02-01', 'IN_PROGRESS'], ['E', '2030-02-01', 'TODO'],
  ];
  for (const [title, dueDate, status] of todos) await app.newTodo({ title, dueDate, status });
  for (const [index, titles] of [['C', 'E'], ['B', 'D'], ['A'], []].entries()) {
    const page = index + 1;
    const { data, ...rest } = await list(app, `?status=TODO&sort=dueDate&limit=2&page=${page}`);
    assert.deepEqual(data.map(({ title }) => title), titles);
    assert.deepEqual(rest, { total: 5, page, limit: 2 });
  }
});

test('KAN-7 AC5: a page past the end is empty and keeps the full total', async (t) => {
  const app = await startApp(t);
  await addTitles(app, ['A', 'B', 'C']);
  assert.deepEqual(await list(app, '?page=2'), { data: [], total: 3, page: 2, limit: 20 });
  const last = Number.MAX_SAFE_INTEGER;
  assert.deepEqual(await list(app, `?page=${last}&limit=100`), { data: [], total: 3, page: last, limit: 100 });
  // Three todos fill page 1 exactly, so there is no page 2.
  assert.deepEqual(await list(app, '?page=2&limit=3'), { data: [], total: 3, page: 2, limit: 3 });
});

test('KAN-7 AC5: the default limit is 20, and limits of 1 and 100 are accepted', async (t) => {
  const app = await startApp(t);
  const titles = Array.from({ length: 101 }, (_, index) => `Todo ${index + 1}`);
  const expectPage = async (query: string, expected: string[], page: number, limit: number) => {
    const { data, ...rest } = await list(app, query);
    assert.deepEqual(data.map(({ title }) => title), expected, query);
    assert.deepEqual(rest, { total: (await list(app, '?limit=1')).total, page, limit }, query);
  };
  await addTitles(app, titles.slice(0, 21));
  assert.equal((await list(app)).total, 21);
  await expectPage('', titles.slice(0, 20), 1, 20);
  await expectPage('?page=2', titles.slice(20, 21), 2, 20);
  await addTitles(app, titles.slice(21));
  assert.equal((await list(app)).total, 101);
  await expectPage('?limit=1', titles.slice(0, 1), 1, 1);
  await expectPage('?limit=100', titles.slice(0, 100), 1, 100);
  await expectPage('?limit=100&page=2', titles.slice(100), 2, 100);
});

test('KAN-7 AC5: leading zeros in page and limit are accepted', async (t) => {
  const app = await startApp(t);
  await app.newTodo();
  const { page, limit, data } = await list(app, '?page=01&limit=010');
  assert.deepEqual([page, limit, data.length], [1, 10, 1]);
});

test('KAN-7 AC6: an invalid status is rejected', async (t) => {
  await rejectsValues(t, 'status', ['OPEN', '', '%20TODO', 'TODO%20', 'TODO,DONE', '%C4%B1n_progress']);
});

test('KAN-7 AC6: an invalid priority is rejected', async (t) => {
  await rejectsValues(t, 'priority', ['URGENT', '', 'LOW,HIGH', '%20LOW', 'H%C4%B1GH']);
});

test('KAN-7 AC6: an invalid overdue is rejected', async (t) => {
  await rejectsValues(t, 'overdue', ['TRUE', 'False', '1', 'yes', '', 'true%20']);
});

test('KAN-7 AC6: an invalid sort is rejected', async (t) => {
  await rejectsValues(t, 'sort', ['title', 'duedate', '', 'id', 'constructor', 'priority%20']);
});

test('KAN-7 AC6: an invalid order is rejected', async (t) => {
  await rejectsValues(t, 'order', ['DESC', 'up', '', 'constructor', '%20asc']);
});

test('KAN-7 AC6: an invalid page is rejected', async (t) => {
  const values = ['0', '00', '-1', '1.5', '1abc', '1e1', '%2B1', '9007199254740992', '', '%201', '0x1', '%D9%A1'];
  await rejectsValues(t, 'page', [...values, '9'.repeat(400)]);
});

test('KAN-7 AC6: an invalid limit is rejected', async (t) => {
  await rejectsValues(t, 'limit', ['0', '101', '-1', '1.5', '1abc', '', '1e1', '%2B1', '10%20', '9'.repeat(400)]);
});

test('KAN-7 AC6: each of the seven parameters is rejected when repeated', async (t) => {
  const app = await startApp(t);
  const valid = {
    status: ['TODO', 'DONE'], priority: ['LOW', 'HIGH'], overdue: ['true', 'false'], sort: ['priority', 'dueDate'],
    order: ['asc', 'desc'], page: ['1', '2'], limit: ['10', '20'],
  };
  for (const [name, [first, second]] of Object.entries(valid)) {
    for (const other of [first, second]) {
      const path = `/todos?${name}=${first}&${name}=${other}`;
      expectError(await app.get(path), 400, messages[name as keyof typeof valid], path);
    }
  }
});

test('KAN-7 AC6: the first invalid parameter is reported, in the documented order', async (t) => {
  const app = await startApp(t);
  expectError(await app.get('/todos?limit=0&sort=title&priority=X'), 400, messages.priority);
  const names = ['status', 'priority', 'overdue', 'sort', 'order', 'page', 'limit'] as const;
  for (const [index, name] of names.entries()) {
    // Reversed, so that the order in the URL cannot decide.
    const query = names.slice(index).reverse().map((invalid) => `${invalid}=X`).join('&');
    const path = `/todos?categoryId=unknown&search=a&${query}`;
    expectError(await app.get(path), 400, messages[name], path);
  }
});

test('KAN-7 AC7: a categoryId that no category has returns an empty list', async (t) => {
  const app = await startApp(t);
  const deleted = await app.newCategory('Old');
  const { id } = await app.newCategory('Work');
  expectNoContent(await app.delete(`/categories/${deleted.id}`));
  await app.newTodo();
  await app.newTodo({ categoryId: id });
  await expectTitles(app, `?categoryId=${id}`, ['A']);
  for (const value of ['999999', 'abc', '', deleted.id, 'null', `0${id}`, `${id}.0`, `%20${id}`, '9'.repeat(30)]) {
    assert.deepEqual(await list(app, `?categoryId=${value}`), emptyList, value);
  }
});

test('KAN-7 AC7: a repeated categoryId uses the first value', async (t) => {
  const app = await startApp(t);
  const first = await app.newCategory('First');
  const second = await app.newCategory('Second');
  await app.newTodo({ title: 'A', categoryId: first.id });
  await app.newTodo({ title: 'B', categoryId: second.id });
  await expectTitles(app, `?categoryId=${first.id}&categoryId=${second.id}`, ['A']);
  for (const value of ['unknown', '']) {
    assert.deepEqual(await list(app, `?categoryId=${value}&categoryId=${first.id}`), emptyList);
  }
});
