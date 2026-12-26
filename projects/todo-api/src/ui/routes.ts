import { join } from 'node:path';
import type { Express } from 'express';

const root = join(import.meta.dirname, '../../public');

const files = {
  '/ui': 'index.html',
  '/ui/styles.css': 'styles.css',
  '/ui/app.js': 'app.js',
  '/test_2': 'test-2.html',
  '/test_2/styles.css': 'test-2.css',
  '/hello_world': 'hello-world.html',
  '/hello_world/styles.css': 'hello-world.css',
};

export function addUiRoutes(app: Express): void {
  for (const [path, file] of Object.entries(files)) {
    app.get(path, (_req, res) => {
      res.sendFile(file, { root });
    });
  }
}
