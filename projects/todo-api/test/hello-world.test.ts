import assert from 'node:assert/strict';
import { test } from 'node:test';
import { expectError, messages, startApp, type TestApp } from './helpers.ts';

/** The 11 rows given in the spec, the sixth being empty. */
const starRows = [
  '*   *  *****  *      *       ***',
  '*   *  *      *      *      *   *',
  '*****  ****   *      *      *   *',
  '*   *  *      *      *      *   *',
  '*   *  *****  *****  *****   ***',
  '',
  '*   *   ***   ****   *      ****',
  '*   *  *   *  *   *  *      *   *',
  '* * *  *   *  ****   *      *   *',
  '** **  *   *  *  *   *      *   *',
  '*   *   ***   *   *  *****  ****',
];

interface File {
  status: number;
  contentType: string;
  text: string;
}

async function getFile(app: TestApp, path: string): Promise<File> {
  const response = await fetch(app.url + path);
  return {
    status: response.status,
    contentType: response.headers.get('content-type') ?? '',
    text: await response.text(),
  };
}

function linkedPaths(html: string): string[] {
  return [...html.matchAll(/\b(?:href|src)\s*=\s*["']?([^"'\s>]+)/gi)].map(([, path]) => path);
}

/** The opening tag and text of the page's only `<pre>`. */
function onlyPre(html: string): { tag: string; text: string } {
  const found = [...html.matchAll(/(<pre\b[^>]*>)([\s\S]*?)<\/pre>/gi)];
  assert.equal(found.length, 1, `expected one <pre>, got ${found.length}`);
  const [, tag, text] = found[0];
  return { tag, text };
}

/** Drops only what the spec calls not significant, so a wrongly indented row still fails. */
function rowsOf(text: string): string[] {
  return text.replace(/ +$/gm, '').replace(/^\n+|\n+$/g, '').split('\n');
}

function assertStarPattern(html: string): void {
  assert.deepEqual(rowsOf(onlyPre(html).text), starRows);
}

test('KAN-10 AC1: GET /hello_world returns an HTML page titled Hello World', async (t) => {
  const app = await startApp(t);
  const page = await getFile(app, '/hello_world');

  assert.equal(page.status, 200);
  assert.match(page.contentType, /^text\/html/);
  assert.match(page.text, /<title>\s*Hello World\s*<\/title>/);
});

test('KAN-10 AC1: the only path the page links to is its stylesheet, served as text/css', async (t) => {
  const app = await startApp(t);
  assert.deepEqual(linkedPaths((await getFile(app, '/hello_world')).text), ['/hello_world/styles.css']);

  const sheet = await getFile(app, '/hello_world/styles.css');
  assert.equal(sheet.status, 200);
  assert.match(sheet.contentType, /^text\/css/);
});

test('KAN-10 AC1: the page shows the pattern with no script and an empty database', async (t) => {
  const app = await startApp(t);
  assert.equal((await app.get<{ total: number }>('/todos')).body.total, 0);

  const page = await getFile(app, '/hello_world');
  assert.equal(page.status, 200);
  assertStarPattern(page.text);
  assert.doesNotMatch(page.text, /<script/i);
});

test('KAN-10 AC1: the page prints HELLO above WORLD in the exact star pattern', async (t) => {
  const app = await startApp(t);
  const { text } = onlyPre((await getFile(app, '/hello_world')).text);

  assert.match(text, /^[* \n]+$/, 'the pattern must hold only stars, spaces and line breaks');
  assert.deepEqual(rowsOf(text), starRows);
});

test('KAN-10 AC1: the stars are the only text in the body', async (t) => {
  const app = await startApp(t);
  const { text: html } = await getFile(app, '/hello_world');
  const body = /<body\b[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1];

  assert.ok(body !== undefined, 'the page must have a body');
  onlyPre(body);
  const outside = body.replace(/<pre\b[\s\S]*?<\/pre>/i, '').replace(/<[^>]*>/g, '');
  assert.equal(outside.trim(), '');
});

test('KAN-10 AC1: the pattern is a single image named Hello World', async (t) => {
  const app = await startApp(t);
  const { tag } = onlyPre((await getFile(app, '/hello_world')).text);

  assert.match(tag, /\srole="img"/);
  assert.match(tag, /\saria-label="Hello World"/);
});

test('KAN-10 AC1: the stylesheet keeps the rows aligned and unwrapped', async (t) => {
  const app = await startApp(t);
  const sheet = await getFile(app, '/hello_world/styles.css');
  const rule = /(?:^|\})\s*pre\s*\{([^}]*)\}/.exec(sheet.text)?.[1];

  assert.ok(rule !== undefined, 'the stylesheet must have a pre rule');
  assert.match(rule, /(?:^|[;\s])font-family:(?:[^;]*,)?\s*monospace\s*(?:[,;]|$)/);
  assert.match(rule, /(?:^|[;\s])white-space:\s*pre\s*(?:;|$)/);
});

test('KAN-10 AC1: unknown paths under the page return Not found', async (t) => {
  const app = await startApp(t);
  const paths = [
    '/hello_world/unknown',
    '/hello_world/..%2fpackage.json',
    '/hello_world/hello-world.css',
    '/hello_world/styles.css/extra',
  ];
  for (const path of paths) {
    expectError(await app.raw('GET', path), 404, messages.notFound, `GET ${path}`);
  }
});

test('KAN-10 AC1: other methods on the page return Not found', async (t) => {
  const app = await startApp(t);
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    expectError(await app.raw(method, '/hello_world'), 404, messages.notFound, `${method} /hello_world`);
  }
});

test('KAN-10 AC1: HEAD on the page returns 200 with no body', async (t) => {
  const app = await startApp(t);
  const reply = await app.raw('HEAD', '/hello_world');

  assert.equal(reply.status, 200);
  assert.match(reply.contentType ?? '', /^text\/html/);
  assert.equal(reply.text, '');
});

test('KAN-10 AC1: a trailing slash or a different letter case reaches the page', async (t) => {
  const app = await startApp(t);
  for (const path of ['/hello_world/', '/HELLO_WORLD']) {
    const page = await getFile(app, path);
    assert.equal(page.status, 200, path);
    assert.match(page.contentType, /^text\/html/, path);
    assertStarPattern(page.text);
  }
});

test('KAN-10 AC2: the existing pages are served and do not link to the new page', async (t) => {
  const app = await startApp(t);
  for (const path of ['/ui', '/test_2']) {
    const page = await getFile(app, path);
    assert.equal(page.status, 200, path);
    assert.match(page.contentType, /^text\/html/, path);
    assert.doesNotMatch(page.text, /hello_world/i, `${path} must not link to the new page`);
  }
});

test('KAN-10 AC2: the root path still returns Not found', async (t) => {
  const app = await startApp(t);
  expectError(await app.raw('GET', '/'), 404, messages.notFound, 'GET /');
});
