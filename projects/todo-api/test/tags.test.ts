import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openDatabase } from '../src/db.ts';
import { ApiError } from '../src/errors.ts';
import { createTagsRepository } from '../src/tags/repository.ts';
import { createTagsService } from '../src/tags/service.ts';
import { expectError, expectStatus, messages, startApp } from './helpers.ts';
import type { Reply, TestApp } from './helpers.ts';

interface Tag {
  id: string;
  name: string;
}

const tagMessages = {
  required: 'Tag name is required',
  tooLong: 'Tag name must be 50 characters or fewer.',
  exists: 'Tag already exists.',
};

const emoji = '\u{1F600}';

function postTag(app: TestApp, name: unknown): Promise<Reply<Tag>> {
  return app.post<Tag>('/tags', { name });
}

async function newTag(app: TestApp, name: unknown): Promise<Tag> {
  return expectStatus(await postTag(app, name), 201);
}

/** Checks that the reply is exactly { id, name } with a text id set by the app. */
function expectTag(reply: Reply<Tag>, name: string): Tag {
  const tag = expectStatus(reply, 201);
  assert.equal(typeof tag.id, 'string');
  assert.notEqual(tag.id, '');
  assert.deepEqual(tag, { id: tag.id, name });
  return tag;
}

/** There is no GET /tags, so the table is read to prove that a rejected request saved nothing. */
function tagCount(app: TestApp): number {
  const row = app.db.prepare('SELECT COUNT(*) AS count FROM tags').get() as { count: number };
  return row.count;
}

/** Checks the error body and that the request saved no tag. */
async function rejectsTag(app: TestApp, body: unknown, status: number, message: string): Promise<void> {
  const before = tagCount(app);
  expectError(await app.post('/tags', body), status, message, `POST /tags ${JSON.stringify(body)}`);
  assert.equal(tagCount(app), before, 'a rejected request must save no tag');
}

// AC1, AC6: creating a tag

test('MPP-1 AC1: creating a tag returns 201 with only a text id and the name', async (t) => {
  const app = await startApp(t);
  const reply = await postTag(app, 'Technology');
  assert.match(reply.contentType ?? '', /^application\/json/);
  expectTag(reply, 'Technology');
  assert.equal(tagCount(app), 1);
});

test('MPP-1 AC6: a tag keeps the casing the client sent and each tag gets its own id', async (t) => {
  const app = await startApp(t);
  const first = expectTag(await postTag(app, 'JavaScript'), 'JavaScript');
  const second = expectTag(await postTag(app, 'nodeJS'), 'nodeJS');
  assert.notEqual(first.id, second.id);
});

test('MPP-1 AC6: mixed, upper and non-English casing is saved as sent', async (t) => {
  const app = await startApp(t);
  for (const name of ['iPhone', 'NASA', 'eBay', '\u00c9COLE', '\u0420\u0430\u0431\u043e\u0442\u0430']) {
    expectTag(await postTag(app, name), name);
  }
});

test('MPP-1 AC1: unrecognised fields are ignored and the id is set by the app', async (t) => {
  const app = await startApp(t);
  const tag = expectTag(await app.post<Tag>('/tags', { name: 'News', id: '999', colour: 'red' }), 'News');
  assert.notEqual(tag.id, '999');
});

// AC2: the name is required

test('MPP-1 AC2: a missing, null, empty or blank tag name is rejected', async (t) => {
  const app = await startApp(t);
  for (const body of [{}, { name: null }, { name: '' }, { name: '   ' }, { name: ' \t\n ' }, { name: '\u00a0\u3000' }]) {
    await rejectsTag(app, body, 400, tagMessages.required);
  }
});

test('MPP-1 AC2: a tag name that is not text is rejected', async (t) => {
  const app = await startApp(t);
  for (const name of [5, 0, true, false, ['News'], { value: 'News' }]) {
    await rejectsTag(app, { name }, 400, tagMessages.required);
  }
});

test('MPP-1 AC2: an invalid tag name creates nothing and a valid one is then accepted', async (t) => {
  const app = await startApp(t);
  await rejectsTag(app, { name: '   ' }, 400, tagMessages.required);
  expectTag(await postTag(app, 'Tech'), 'Tech');
  assert.equal(tagCount(app), 1);
});

// AC3: trimming

test('MPP-1 AC3: surrounding whitespace is removed before saving', async (t) => {
  const app = await startApp(t);
  expectTag(await postTag(app, '  Machine Learning \t'), 'Machine Learning');
  expectTag(await postTag(app, '\n\u00a0Design\u3000\ufeff'), 'Design');
});

test('MPP-1 AC3 AC5: a duplicate with surrounding spaces is rejected', async (t) => {
  const app = await startApp(t);
  await newTag(app, 'Technology');
  await rejectsTag(app, { name: '  technology  ' }, 409, tagMessages.exists);
});

test('MPP-1 AC3 AC5: a tag saved trimmed is a duplicate of its trimmed name', async (t) => {
  const app = await startApp(t);
  expectTag(await postTag(app, ' Design '), 'Design');
  await rejectsTag(app, { name: 'Design' }, 409, tagMessages.exists);
});

// E2: inner whitespace

test('MPP-1 E2: repeated inner spaces are saved as one', async (t) => {
  const app = await startApp(t);
  expectTag(await postTag(app, 'Web  Development'), 'Web Development');
});

test('MPP-1 E2: tabs, line breaks and no-break spaces inside the name become one space', async (t) => {
  const app = await startApp(t);
  expectTag(await postTag(app, ' Web \t\n\u00a0 Development '), 'Web Development');
});

test('MPP-1 E2: every whitespace character that trimming removes is collapsed inside the name', async (t) => {
  const app = await startApp(t);
  const whitespace = ['\t', '\n', '\v', '\f', '\r', '\u00a0', '\u1680', '\u2003', '\u2028', '\u2029', '\u202f', '\u3000', '\ufeff'];
  for (const [index, space] of whitespace.entries()) {
    expectTag(await postTag(app, `A${index}${space}${space}B`), `A${index} B`);
  }
});

test('MPP-1 E2: a single inner space is kept', async (t) => {
  const app = await startApp(t);
  expectTag(await postTag(app, 'Web Development'), 'Web Development');
  expectTag(await postTag(app, 'a b c d'), 'a b c d');
});

test('MPP-1 E2 AC5: names that differ only in inner whitespace are duplicates in either order', async (t) => {
  // Each entry: a name as sent and the name it is saved as.
  const pairs = [
    [['Web Development', 'Web Development'], ['web   development', 'web development']],
    [['Web  Development', 'Web Development'], ['Web Development', 'Web Development']],
    [['Web Development', 'Web Development'], ['Web \t\n\u00a0 Development', 'Web Development']],
  ] as const;
  for (const [first, second] of pairs) {
    for (const [[existing, saved], [sent]] of [[first, second], [second, first]]) {
      const app = await startApp(t);
      expectTag(await postTag(app, existing), saved);
      await rejectsTag(app, { name: sent }, 409, tagMessages.exists);
    }
  }
});

test('MPP-1 AC4 E2: removing an inner space gives a distinct name', async (t) => {
  const app = await startApp(t);
  await newTag(app, 'Machine Learning');
  expectTag(await postTag(app, 'MachineLearning'), 'MachineLearning');
});

// E1: length limit

test('MPP-1 E1: a name of exactly 50 characters is accepted', async (t) => {
  const app = await startApp(t);
  const tag = expectTag(await postTag(app, 'a'.repeat(50)), 'a'.repeat(50));
  assert.equal(tag.name.length, 50);
});

test('MPP-1 E1: a name of 51 characters is rejected', async (t) => {
  const app = await startApp(t);
  await rejectsTag(app, { name: 'a'.repeat(51) }, 400, tagMessages.tooLong);
});

test('MPP-1 E1: a much longer name is rejected', async (t) => {
  const app = await startApp(t);
  await rejectsTag(app, { name: 'x'.repeat(5000) }, 400, tagMessages.tooLong);
});

test('MPP-1 E1: length is measured after trimming', async (t) => {
  const app = await startApp(t);
  expectTag(await postTag(app, `   ${'b'.repeat(50)}   `), 'b'.repeat(50));
  await rejectsTag(app, { name: `   ${'f'.repeat(51)}   ` }, 400, tagMessages.tooLong);
});

test('MPP-1 E1 E2: length is measured after collapsing inner whitespace', async (t) => {
  const app = await startApp(t);
  const name = `${'c'.repeat(25)}   ${'d'.repeat(24)}`;
  assert.equal(name.length, 52);
  const tag = expectTag(await postTag(app, name), `${'c'.repeat(25)} ${'d'.repeat(24)}`);
  assert.equal(tag.name.length, 50);
  await rejectsTag(app, { name: `${'g'.repeat(25)}   ${'h'.repeat(25)}` }, 400, tagMessages.tooLong);
});

test('MPP-1 E1: characters outside the basic plane count once', async (t) => {
  const app = await startApp(t);
  const name = emoji.repeat(50);
  assert.equal(name.length, 100);
  expectTag(await postTag(app, name), name);
});

test('MPP-1 E1: 51 characters outside the basic plane are rejected', async (t) => {
  const app = await startApp(t);
  await rejectsTag(app, { name: emoji.repeat(51) }, 400, tagMessages.tooLong);
});

test('MPP-1 E1: a letter with a combining mark counts as two characters', async (t) => {
  const app = await startApp(t);
  await rejectsTag(app, { name: `${'a'.repeat(49)}e\u0301` }, 400, tagMessages.tooLong);
  expectTag(await postTag(app, `${'a'.repeat(49)}\u00e9`), `${'a'.repeat(49)}\u00e9`);
});

test('MPP-1 E1: a name that is too long creates nothing', async (t) => {
  const app = await startApp(t);
  await rejectsTag(app, { name: 'e'.repeat(51) }, 400, tagMessages.tooLong);
  expectTag(await postTag(app, 'e'.repeat(50)), 'e'.repeat(50));
  assert.equal(tagCount(app), 1);
});

// AC4, AC5: duplicates ignoring case

test('MPP-1 AC4 AC5: a duplicate in lower case is rejected with the exact message', async (t) => {
  const app = await startApp(t);
  await newTag(app, 'Technology');
  await rejectsTag(app, { name: 'technology' }, 409, tagMessages.exists);
});

test('MPP-1 AC4 AC5: a duplicate in upper case is rejected', async (t) => {
  const app = await startApp(t);
  await newTag(app, 'Technology');
  await rejectsTag(app, { name: 'TECHNOLOGY' }, 409, tagMessages.exists);
});

test('MPP-1 AC5: a rejected duplicate is not created and the original is kept', async (t) => {
  const app = await startApp(t);
  const original = await newTag(app, 'Technology');
  await rejectsTag(app, { name: 'technology' }, 409, tagMessages.exists);
  await rejectsTag(app, { name: 'TECHNOLOGY' }, 409, tagMessages.exists);
  await rejectsTag(app, { name: 'Technology' }, 409, tagMessages.exists);
  const rows = app.db.prepare('SELECT id, name FROM tags').all();
  assert.deepEqual(rows.map((row) => ({ ...row })), [{ id: Number(original.id), name: 'Technology' }]);
});

const duplicates = [
  ['non-English letters', '\u00c9cole', '\u00e9cole'],
  ['Cyrillic letters', '\u0420\u0430\u0431\u043e\u0442\u0430', '\u0420\u0410\u0411\u041e\u0422\u0410'],
  ['Greek letters', '\u039b\u03cc\u03b3\u03bf\u03c2', '\u039b\u038c\u0393\u039f\u03a3'],
  ['another Unicode encoding', '\u00c9cole', 'E\u0301cole'],
  ['another Unicode encoding and another case', '\u00c9cole', 'e\u0301cole'],
] as const;
for (const [label, first, second] of duplicates) {
  test(`MPP-1 AC4 AC5: a duplicate tag name in ${label} is rejected in either order`, async (t) => {
    for (const [existing, sent] of [[first, second], [second, first]]) {
      const app = await startApp(t);
      await newTag(app, existing);
      await rejectsTag(app, { name: sent }, 409, tagMessages.exists);
    }
  });
}

test('MPP-1 AC4: names that differ by more than case are separate tags', async (t) => {
  const app = await startApp(t);
  for (const name of ['Ecole', '\u00c9cole', 'Tech', 'Tech 2', 'Te ch', 'Technology']) {
    expectTag(await postTag(app, name), name);
  }
});

test('MPP-1 AC4: tags are independent of categories', async (t) => {
  const app = await startApp(t);
  await app.newCategory('Work');
  expectTag(await postTag(app, 'work'), 'work');
  expectTag(await postTag(app, 'Home'), 'Home');
  assert.equal((await app.newCategory('home')).name, 'home');
});

test('MPP-1 AC4: a category duplicate keeps its own message and tags keep theirs', async (t) => {
  const app = await startApp(t);
  await app.newCategory('Work');
  await newTag(app, 'Work');
  expectError(await app.post('/categories', { name: 'work' }), 409, messages.nameTaken);
  await rejectsTag(app, { name: 'work' }, 409, tagMessages.exists);
});

// AC7: concurrency and the database constraint

test('MPP-1 AC7: simultaneous requests for one name in mixed case give one 201 and nine 409', async (t) => {
  const app = await startApp(t);
  const names = ['Tech', 'tech', 'TECH', 'Tech', 'tech', 'TECH', 'tEcH', 'Tech', 'tech', 'TECH'];
  const replies = await Promise.all(names.map((name) => postTag(app, name)));
  const statuses = replies.map((reply) => reply.status);
  assert.ok(!statuses.includes(500), `no request may fail with 500: ${statuses.join(', ')}`);
  const created = replies.filter((reply) => reply.status === 201);
  assert.equal(created.length, 1, `exactly one 201: ${statuses.join(', ')}`);
  for (const reply of replies.filter((r) => r.status !== 201)) {
    expectError(reply, 409, tagMessages.exists);
  }
  assert.equal(tagCount(app), 1);
});

test('MPP-1 AC7: a duplicate refused by the database is a 409 and the transaction is rolled back', (t) => {
  const db = openDatabase(':memory:');
  t.after(() => db.close());
  // Skipping the check lets the insert reach the unique constraint, as if the pre-check missed a duplicate.
  const service = createTagsService(db, { ...createTagsRepository(db), nameKeyExists: () => false });
  assert.deepEqual(service.create({ name: 'Tech' }), { id: '1', name: 'Tech' });
  assert.throws(() => service.create({ name: 'TECH' }), (error: unknown) => {
    assert.ok(error instanceof ApiError, String(error));
    assert.deepEqual({ status: error.status, message: error.message }, { status: 409, message: tagMessages.exists });
    return true;
  });
  const rows = db.prepare('SELECT name FROM tags').all();
  assert.deepEqual(rows.map((row) => ({ ...row })), [{ name: 'Tech' }]);
  assert.equal(db.isTransaction, false);
});

test('MPP-1 AC7: the database refuses a second row with the same name key', async (t) => {
  const app = await startApp(t);
  const tag = await newTag(app, 'Tech');
  const insert = app.db.prepare('INSERT INTO tags (name, name_key) VALUES (?, ?)');
  assert.throws(() => insert.run('TECH', 'tech'), (error: unknown) => {
    assert.ok(error instanceof Error && 'errcode' in error);
    assert.equal(error.errcode, 2067);
    return true;
  });
  const rows = app.db.prepare("SELECT id, name FROM tags WHERE name_key = 'tech'").all();
  assert.deepEqual(rows.map((row) => ({ ...row })), [{ id: Number(tag.id), name: 'Tech' }]);
  await rejectsTag(app, { name: 'tech' }, 409, tagMessages.exists);
});

// Request errors and their order

test('MPP-1 AC2: a body that is not a JSON object is rejected', async (t) => {
  const app = await startApp(t);
  const headers = { 'Content-Type': 'application/json' };
  for (const body of ['{"name": ', '[]', '[{"name": "News"}]', 'null', '"News"', '5', 'true', '', undefined]) {
    expectError(await app.raw('POST', '/tags', body, headers), 400, messages.body, `POST /tags ${body}`);
  }
  expectError(await app.raw('POST', '/tags'), 400, messages.body, 'POST /tags with no body');
  assert.equal(tagCount(app), 0);
});

test('MPP-1 AC2 E1: a blank name longer than 50 characters is reported as required', async (t) => {
  const app = await startApp(t);
  await rejectsTag(app, { name: ' '.repeat(60) }, 400, tagMessages.required);
  await rejectsTag(app, { name: '\t\n'.repeat(40) }, 400, tagMessages.required);
});

test('MPP-1 E1: the length error comes before the duplicate check', async (t) => {
  const app = await startApp(t);
  await newTag(app, 'a'.repeat(50));
  await rejectsTag(app, { name: 'A'.repeat(51) }, 400, tagMessages.tooLong);
});

test('MPP-1 E1 E2 AC5: a duplicate that is 50 characters only after collapsing is a 409', async (t) => {
  const app = await startApp(t);
  await newTag(app, `${'c'.repeat(25)} ${'d'.repeat(24)}`);
  await rejectsTag(app, { name: ` ${'C'.repeat(25)}  \t ${'D'.repeat(24)} ` }, 409, tagMessages.exists);
});

test('MPP-1 AC1: other tag routes do not exist', async (t) => {
  const app = await startApp(t);
  const { id } = await newTag(app, 'News');
  for (const [method, path] of [
    ['GET', '/tags'],
    ['PATCH', '/tags'],
    ['DELETE', '/tags/1'],
    ['GET', `/tags/${id}`],
    ['PUT', '/tags'],
    ['DELETE', '/tags'],
  ]) {
    expectError(await app.raw(method, path), 404, messages.notFound, `${method} ${path}`);
  }
  expectError(await app.patch('/tags', { name: 'X' }), 404, messages.notFound);
  assert.equal(tagCount(app), 1);
});
