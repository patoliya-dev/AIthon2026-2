import { join, resolve } from 'node:path';
import { createApp } from './app.ts';
import { openDatabase } from './db.ts';

const appFolder = join(import.meta.dirname, '..');
const port = Number(process.env.PORT || 8080);
const dbPath = resolve(appFolder, process.env.DB_PATH || 'data/todo.db');

createApp(openDatabase(dbPath)).listen(port, (error) => {
  if (error) throw error;
  console.log(`Todo API listening on http://localhost:${port}`);
});
