import assert from 'node:assert/strict';
import { test } from 'node:test';
import { expectError, messages, startApp } from './helpers.ts';

test('the web page is served at /ui with every file it links to', async (t) => {
  const app = await startApp(t);
  const page = await fetch(`${app.url}/ui`);
  const html = await page.text();
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type') ?? '', /^text\/html/);

  const links = [...html.matchAll(/(?:href|src)="(\/[^"]+)"/g)].map(([, path]) => path);
  assert.deepEqual(links.sort(), ['/ui/app.js', '/ui/styles.css']);
  const types = { '/ui/app.js': /^text\/javascript/, '/ui/styles.css': /^text\/css/ };
  for (const [path, type] of Object.entries(types)) {
    const file = await fetch(app.url + path);
    await file.text();
    assert.equal(file.status, 200, path);
    assert.match(file.headers.get('content-type') ?? '', type);
  }
});

test('other paths and methods under /ui return Not found', async (t) => {
  const app = await startApp(t);
  for (const [method, path] of [['GET', '/ui/unknown'], ['GET', '/ui/..%2fpackage.json'], ['POST', '/ui']]) {
    expectError(await app.raw(method, path), 404, messages.notFound, `${method} ${path}`);
  }
});
