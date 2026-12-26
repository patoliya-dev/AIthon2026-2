import assert from 'node:assert/strict';
import { test } from 'node:test';
import { expectError, messages, startApp, type TestApp } from './helpers.ts';

interface Page {
  status: number;
  contentType: string;
  html: string;
}

async function getPage(app: TestApp, path: string): Promise<Page> {
  const response = await fetch(app.url + path);
  return {
    status: response.status,
    contentType: response.headers.get('content-type') ?? '',
    html: await response.text(),
  };
}

/** The opening tags of every element carrying the class `card`, in document order. */
function cardTags(html: string): string[] {
  return [...html.matchAll(/<[a-z]+[^>]*\bclass="[^"]*\bcard\b[^"]*"[^>]*>/g)].map(([tag]) => tag);
}

/** The contents of every card element, in document order. */
function cardBodies(html: string): string[] {
  return [...html.matchAll(/<article\b[^>]*\bclass="[^"]*\bcard\b[^"]*"[^>]*>([\s\S]*?)<\/article>/g)]
    .map(([, body]) => body);
}

function linkedPaths(html: string): string[] {
  return [...html.matchAll(/(?:href|src)="(\/[^"]+)"/g)].map(([, path]) => path);
}

test('KAN-9 AC1: GET /test_2 returns the page as text/html with the title and heading Test 2', async (t) => {
  const app = await startApp(t);
  const page = await getPage(app, '/test_2');

  assert.equal(page.status, 200);
  assert.match(page.contentType, /^text\/html/);
  assert.match(page.html, /<title>\s*Test 2\s*<\/title>/);
  assert.match(page.html, /<h1[^>]*>\s*Test 2\s*<\/h1>/);
});

test('KAN-9 AC1: every path the page links to is served with the matching content type', async (t) => {
  const app = await startApp(t);
  const paths = linkedPaths((await getPage(app, '/test_2')).html);

  assert.ok(paths.length > 0, 'the page must link to at least its stylesheet');
  assert.ok(paths.includes('/test_2/styles.css'), `expected the stylesheet link, got ${JSON.stringify(paths)}`);
  for (const path of paths) {
    const file = await getPage(app, path);
    assert.equal(file.status, 200, path);
    if (path.endsWith('.css')) assert.match(file.contentType, /^text\/css/, path);
    if (path.endsWith('.js')) assert.match(file.contentType, /^text\/javascript/, path);
  }
});

test('KAN-9 AC1: the page needs no API request and no data to show its cards', async (t) => {
  const app = await startApp(t);
  const list = (await app.get<{ total: number }>('/todos')).body;
  assert.equal(list.total, 0, 'the database must be empty for this test');

  const page = await getPage(app, '/test_2');
  assert.equal(page.status, 200);
  assert.equal(cardTags(page.html).length, 3);
  assert.doesNotMatch(page.html, /<script/i, 'the page must carry no script');
});

test('KAN-9 AC2: the page has exactly three cards carrying red, blue and green in that order', async (t) => {
  const app = await startApp(t);
  const tags = cardTags((await getPage(app, '/test_2')).html);

  assert.equal(tags.length, 3, `expected three cards, got ${tags.length}: ${JSON.stringify(tags)}`);
  const colours = tags.map((tag) => ['red', 'blue', 'green'].filter((name) => new RegExp(`\\b${name}\\b`).test(/class="([^"]*)"/.exec(tag)?.[1] ?? '')));
  assert.deepEqual(colours, [['red'], ['blue'], ['green']]);
});

test('KAN-9 AC2: each card shows its colour name as its heading', async (t) => {
  const app = await startApp(t);
  const headings = cardBodies((await getPage(app, '/test_2')).html)
    .map((body) => /<h[1-6][^>]*>\s*([^<]*?)\s*<\/h[1-6]>/.exec(body)?.[1]);

  assert.deepEqual(headings, ['Red', 'Blue', 'Green']);
});

test('KAN-9 AC2: the colours come from the stylesheet and not from a style attribute', async (t) => {
  const app = await startApp(t);
  const page = await getPage(app, '/test_2');
  for (const tag of cardTags(page.html)) {
    assert.doesNotMatch(tag, /\bstyle=/, `a card must set no colour in a style attribute: ${tag}`);
  }
  assert.doesNotMatch(page.html, /\bstyle=/, 'the page must set no colour in a style attribute');

  const sheet = await getPage(app, '/test_2/styles.css');
  assert.equal(sheet.status, 200);
  assert.match(sheet.contentType, /^text\/css/);
  for (const colour of ['red', 'blue', 'green']) {
    const rule = new RegExp(`\\.${colour}\\b[^{]*\\{[^}]*(?:color|background)[^}]*\\}`);
    assert.match(sheet.html, rule, `the stylesheet must define a colour for ${colour}`);
  }
});

test('KAN-9 AC3: each card carries its placeholder sentence word for word', async (t) => {
  const app = await startApp(t);
  const bodies = cardBodies((await getPage(app, '/test_2')).html);

  assert.equal(bodies.length, 3);
  const expected = [
    'This is dummy text for the red card.',
    'This is dummy text for the blue card.',
    'This is dummy text for the green card.',
  ];
  for (const [index, sentence] of expected.entries()) {
    assert.ok(bodies[index]?.includes(sentence), `card ${index + 1} must contain ${JSON.stringify(sentence)}`);
  }
});

test('KAN-9 AC1: unknown paths under the page return Not found', async (t) => {
  const app = await startApp(t);
  for (const path of ['/test_2/unknown', '/test_2/..%2fpackage.json', '/test_2/styles.css/extra', '/test_2/test-2.css']) {
    expectError(await app.raw('GET', path), 404, messages.notFound, `GET ${path}`);
  }
});

test('KAN-9 AC1: other methods on the page return Not found', async (t) => {
  const app = await startApp(t);
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    expectError(await app.raw(method, '/test_2'), 404, messages.notFound, `${method} /test_2`);
    expectError(await app.raw(method, '/test_2/styles.css'), 404, messages.notFound, `${method} /test_2/styles.css`);
  }
});

test('KAN-9 AC1: the page is not served under /ui', async (t) => {
  const app = await startApp(t);
  for (const path of ['/ui/test_2', '/ui/test-2.html', '/ui/test_2/styles.css']) {
    expectError(await app.raw('GET', path), 404, messages.notFound, `GET ${path}`);
  }
});

test('KAN-9 AC1: a trailing slash or a different letter case reaches the page, as it does for /ui', async (t) => {
  const app = await startApp(t);
  for (const path of ['/test_2/', '/TEST_2', '/Test_2', '/test_2/styles.css']) {
    const page = await getPage(app, path);
    assert.equal(page.status, 200, path);
  }
  for (const path of ['/test_2/', '/TEST_2']) {
    assert.match((await getPage(app, path)).html, /<h1[^>]*>\s*Test 2\s*<\/h1>/, path);
  }
  for (const path of ['/ui/', '/UI']) {
    assert.equal((await getPage(app, path)).status, 200, path);
  }
});

test('KAN-9 AC4: the existing /ui page still links only to its own files and not to /test_2', async (t) => {
  const app = await startApp(t);
  const page = await getPage(app, '/ui');

  assert.equal(page.status, 200);
  assert.match(page.contentType, /^text\/html/);
  assert.deepEqual(linkedPaths(page.html).sort(), ['/ui/app.js', '/ui/styles.css']);
  assert.ok(!page.html.includes('test_2'), 'the existing page must contain no link to the new page');
  assert.ok(!page.html.toLowerCase().includes('test 2'), 'the existing page must not mention the new page');
});

test('KAN-9 AC4: the root path and the JSON API are untouched', async (t) => {
  const app = await startApp(t);
  expectError(await app.raw('GET', '/'), 404, messages.notFound, 'GET /');
  expectError(await app.raw('GET', '/test_2.html'), 404, messages.notFound, 'GET /test_2.html');

  const created = await app.newTodo({ title: 'Still works' });
  assert.equal(created.title, 'Still works');
  assert.equal((await app.get('/todos')).status, 200);
});
