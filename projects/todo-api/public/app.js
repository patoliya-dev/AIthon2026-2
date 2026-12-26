const endpoints = {
  'GET /categories': 'List categories',
  'POST /categories': 'Create a category',
  'DELETE /categories/:id': 'Delete a category',
  'GET /todos': 'List, search, filter, sort and page todos',
  'POST /todos': 'Create a todo',
  'GET /todos/:id': 'Open one todo',
  'PATCH /todos/:id': 'Change a todo',
  'DELETE /todos/:id': 'Delete a todo and its subtasks',
  'POST /todos/:id/subtasks': 'Add a subtask',
  'PATCH /todos/:id/subtasks/:subtaskId': 'Rename, complete or reopen a subtask',
  'DELETE /todos/:id/subtasks/:subtaskId': 'Delete a subtask',
};
const statusNames = { TODO: 'To do', IN_PROGRESS: 'In progress', DONE: 'Done' };
const priorityNames = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High' };

const $ = (id) => document.getElementById(id);
const filters = $('filters');
const todoForm = $('todo-form');
const todoDialog = $('todo-dialog');

const calls = {};
let categories = [];
let categoryId = '';
let page = 1;
let latestLoad = 0;
/** The todo in the open dialog, or null while a new one is being written. */
let openTodo = null;
let savedFields = {};

/** Builds an element. Text is never parsed as HTML, so API data cannot inject markup. */
function element(tag, properties = {}, ...children) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

// ---- API ----

async function api(endpoint, { params = {}, query, body } = {}) {
  const [method, template] = endpoint.split(' ');
  const path = template.replace(/:(\w+)/g, (_match, name) => encodeURIComponent(params[name]));
  const log = (calls[endpoint] ??= { count: 0 });
  log.count += 1;
  let response;
  let reply;
  try {
    response = await fetch(query ? `${path}?${new URLSearchParams(query)}` : path, {
      method,
      headers: body && { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    reply = response.status === 204 ? null : await response.json();
  } catch {
    log.status = 'failed';
    throw new Error('Cannot reach the API. Check that it is running.');
  }
  log.status = response.status;
  if (!response.ok) throw new Error(reply.error);
  return reply;
}

// ---- Messages ----

let toastTimer;
function notify(message, isError = false) {
  const toast = $('toast');
  // A modal dialog covers the rest of the page, so the message has to be inside it.
  ([...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body).append(toast);
  toast.textContent = message;
  toast.classList.toggle('error', isError);
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), isError ? 7000 : 3000);
}

/** Runs an action, shows its error if it fails, and blocks its button meanwhile. */
async function run(action, button) {
  if (button) button.disabled = true;
  try {
    await action();
  } catch (error) {
    notify(error.message, true);
  } finally {
    if (button) button.disabled = false;
  }
}

function confirmAction(text, okLabel) {
  const dialog = $('confirm-dialog');
  $('confirm-text').textContent = text;
  $('confirm-ok').textContent = okLabel;
  dialog.returnValue = '';
  dialog.showModal();
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'ok'), { once: true });
  });
}

// ---- Categories ----

async function loadCategories() {
  categories = (await api('GET /categories')).data;
  if (!categories.some(({ id }) => id === categoryId)) categoryId = '';
  renderCategories();
}

function renderCategories() {
  const all = { id: '', name: 'All todos' };
  $('categories').replaceChildren(
    ...[all, ...categories].map((category) => {
      const selected = category.id === categoryId;
      const pick = element('button', { type: 'button', className: 'pick', textContent: category.name, title: category.name });
      pick.setAttribute('aria-pressed', selected);
      pick.addEventListener('click', () => {
        categoryId = category.id;
        renderCategories();
        $('categories').querySelector('[aria-pressed="true"]').focus();
        showFirstPage();
      });
      const item = element('li', { className: selected ? 'selected' : '' }, pick);
      if (category.id !== '') item.append(deleteButton(`Delete category ${category.name}`, () => deleteCategory(category)));
      return item;
    }),
  );
}

function deleteButton(label, action) {
  const button = element('button', { type: 'button', className: 'icon-button', textContent: '×', title: label });
  button.setAttribute('aria-label', label);
  button.addEventListener('click', () => run(action, button));
  return button;
}

async function deleteCategory({ id, name }) {
  if (!(await confirmAction(`Delete the category “${name}”?`, 'Delete category'))) return;
  await api('DELETE /categories/:id', { params: { id } });
  notify('Category deleted');
  await loadCategories();
  await loadTodos();
}

$('category-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  run(async () => {
    await api('POST /categories', { body: { name: form.elements.name.value } });
    form.reset();
    notify('Category added');
    await loadCategories();
  }, event.submitter);
});

// ---- Todo list ----

function listQuery() {
  const { search, status, priority, overdue, sort, order } = filters.elements;
  const query = { sort: sort.value, order: order.value, page, limit: $('limit').value };
  if (search.value.trim()) query.search = search.value;
  if (status.value) query.status = status.value;
  if (priority.value) query.priority = priority.value;
  if (overdue.checked) query.overdue = 'true';
  if (categoryId) query.categoryId = categoryId;
  return query;
}

async function loadTodos() {
  const load = ++latestLoad;
  $('todos').setAttribute('aria-busy', 'true');
  try {
    const list = await api('GET /todos', { query: listQuery() });
    // A slower, older reply must not replace a newer one.
    if (load !== latestLoad) return;
    const lastPage = Math.max(1, Math.ceil(list.total / list.limit));
    if (page > lastPage) {
      page = lastPage;
      await loadTodos();
      return;
    }
    renderTodos(list);
  } finally {
    if (load === latestLoad) $('todos').removeAttribute('aria-busy');
  }
}

function showFirstPage() {
  page = 1;
  return run(loadTodos);
}

function renderTodos({ data, total, limit }) {
  const focusedId = document.activeElement?.closest('.todo')?.dataset.id;
  const focusedTag = document.activeElement?.tagName;
  $('todos').replaceChildren(...data.map(todoRow));
  if (focusedId) $('todos').querySelector(`[data-id="${focusedId}"] ${focusedTag}`)?.focus();

  const first = (page - 1) * limit + 1;
  $('range').textContent = total === 0 ? 'No todos' : `${first}–${first + data.length - 1} of ${total}`;
  $('previous').disabled = page === 1;
  $('next').disabled = page * limit >= total;
  renderEmpty(total);
}

function renderEmpty(total) {
  const empty = $('empty');
  empty.hidden = total > 0;
  if (total > 0) return;
  const { search, status, priority, overdue } = listQuery();
  const filtered = Boolean(search || status || priority || overdue || categoryId);
  const button = element('button', {
    type: 'button',
    className: 'button',
    textContent: filtered ? 'Clear filters' : 'Create a todo',
  });
  button.addEventListener('click', filtered ? clearFilters : () => showTodo(null));
  empty.replaceChildren(element('p', { textContent: filtered ? 'No todos match these filters.' : 'There are no todos yet.' }), button);
}

function todoRow(todo) {
  const title = element('button', { type: 'button', className: 'title', textContent: todo.title });
  title.addEventListener('click', () => run(async () => showTodo(await api('GET /todos/:id', { params: { id: todo.id } })), title));

  const text = element('div', {}, title);
  if (todo.description) text.append(element('p', { className: 'description', textContent: todo.description }));
  text.append(todoMeta(todo));

  const status = element(
    'select',
    { className: todo.status },
    ...Object.entries(statusNames).map(([value, name]) => new Option(name, value, false, value === todo.status)),
  );
  status.setAttribute('aria-label', `Status of ${todo.title}`);
  status.addEventListener('change', () =>
    run(async () => {
      try {
        await api('PATCH /todos/:id', { params: { id: todo.id }, body: { status: status.value } });
      } catch (error) {
        status.value = todo.status;
        throw error;
      }
      await loadTodos();
    }),
  );

  const row = element('li', { className: `todo ${todo.status === 'DONE' ? 'done' : ''}` }, text, status);
  row.dataset.id = todo.id;
  return row;
}

function todoMeta({ priority, dueDate, status, categoryId: ownCategoryId, subtasks }) {
  const level = Object.keys(priorityNames).indexOf(priority);
  const bars = element('span', { className: 'bars' }, ...[0, 1, 2].map((bar) => element('i', { className: bar <= level ? 'on' : '' })));
  const meta = element('div', { className: 'meta' }, element('span', { className: `priority ${priority}` }, bars, `${priorityNames[priority]} priority`));
  if (dueDate) {
    // The API compares due dates with today in UTC.
    const late = status !== 'DONE' && dueDate < new Date().toISOString().slice(0, 10);
    meta.append(element('span', { className: late ? 'late' : '', textContent: `${late ? 'Overdue' : 'Due'} ${formatDate(dueDate)}` }));
  }
  const category = categories.find(({ id }) => id === ownCategoryId);
  if (category) meta.append(element('span', { textContent: category.name }));
  if (subtasks.length > 0) {
    const done = subtasks.filter((subtask) => subtask.done).length;
    meta.append(element('span', { textContent: `${done} of ${subtasks.length} subtasks done` }));
  }
  return meta;
}

function formatDate(date) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
}

function clearFilters() {
  clearTimeout(searchTimer);
  filters.reset();
  categoryId = '';
  renderCategories();
  showFirstPage();
}

let searchTimer;
filters.elements.search.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(showFirstPage, 250);
});
filters.addEventListener('change', (event) => {
  if (event.target.name !== 'search') showFirstPage();
});
filters.addEventListener('submit', (event) => {
  event.preventDefault();
  clearTimeout(searchTimer);
  showFirstPage();
});
$('clear-filters').addEventListener('click', clearFilters);
$('toggle-filters').addEventListener('click', (event) => {
  event.currentTarget.setAttribute('aria-expanded', $('filter-fields').classList.toggle('open'));
});
$('limit').addEventListener('change', showFirstPage);
$('previous').addEventListener('click', () => {
  page -= 1;
  run(loadTodos);
});
$('next').addEventListener('click', () => {
  page += 1;
  run(loadTodos);
});

// ---- Todo dialog ----

function readFields() {
  const { title, description, status, priority, dueDate, categoryId: category } = todoForm.elements;
  return {
    title: title.value,
    description: description.value || null,
    status: status.value,
    priority: priority.value,
    dueDate: dueDate.value || null,
    categoryId: category.value || null,
  };
}

function changedFields() {
  return Object.fromEntries(Object.entries(readFields()).filter(([name, value]) => value !== savedFields[name]));
}

function showTodo(todo) {
  openTodo = todo;
  const { title, description, status, priority, dueDate, categoryId: category } = todoForm.elements;
  category.replaceChildren(new Option('None', ''), ...categories.map(({ id, name }) => new Option(name, id)));
  title.value = todo?.title ?? '';
  description.value = todo?.description ?? '';
  status.value = todo?.status ?? 'TODO';
  priority.value = todo?.priority ?? 'MEDIUM';
  dueDate.value = todo?.dueDate ?? '';
  category.value = todo ? (todo.categoryId ?? '') : categoryId;
  savedFields = readFields();

  $('todo-heading').textContent = todo ? 'Edit todo' : 'New todo';
  $('save-todo').textContent = todo ? 'Save changes' : 'Create todo';
  $('delete-todo').hidden = !todo;
  $('subtasks-section').hidden = !todo;
  $('subtask-form').reset();
  $('subtasks').replaceChildren();
  renderSubtasks();
  if (!todoDialog.open) todoDialog.showModal();
}

/** Keeps existing rows, so that a reply does not disturb a title being typed. */
function renderSubtasks() {
  const list = $('subtasks');
  const subtasks = openTodo?.subtasks ?? [];
  for (const row of [...list.children]) {
    if (!subtasks.some(({ id }) => id === row.dataset.id)) row.remove();
  }
  for (const subtask of subtasks) {
    let row = [...list.children].find(({ dataset }) => dataset.id === subtask.id);
    if (!row) {
      row = subtaskRow(subtask);
      list.append(row);
    }
    const [done, title] = row.querySelectorAll('input');
    row.className = subtask.done ? 'done' : '';
    done.checked = subtask.done;
    done.setAttribute('aria-label', `${subtask.title} is done`);
    if (title !== document.activeElement) title.value = subtask.title;
  }
  const time = (value) => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  $('timestamps').textContent = openTodo ? `Created ${time(openTodo.createdAt)}. Updated ${time(openTodo.updatedAt)}.` : '';
}

function subtaskRow({ id: subtaskId, title: name }) {
  const todoId = openTodo.id;
  const params = { id: todoId, subtaskId };
  const done = element('input', { type: 'checkbox' });
  const title = element('input', { value: name, autocomplete: 'off' });
  title.setAttribute('aria-label', 'Subtask title');

  const change = (body) =>
    run(async () => {
      try {
        showSubtasksOf(await api('PATCH /todos/:id/subtasks/:subtaskId', { params, body }));
      } catch (error) {
        // Puts back the values the API still has.
        if (openTodo?.id === todoId) renderSubtasks();
        throw error;
      }
      await loadTodos();
    });
  done.addEventListener('change', () => change({ done: done.checked }));
  title.addEventListener('change', () => change({ title: title.value }));
  title.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') title.blur();
  });

  const remove = deleteButton('Delete subtask', async () => {
    await api('DELETE /todos/:id/subtasks/:subtaskId', { params });
    showSubtasksOf(await api('GET /todos/:id', { params: { id: todoId } }));
    await loadTodos();
  });
  const row = element('li', {}, done, title, remove);
  row.dataset.id = subtaskId;
  return row;
}

/** Shows a reply, unless the user has moved to another todo since. */
function showSubtasksOf(todo) {
  if (openTodo?.id !== todo.id) return;
  openTodo = todo;
  renderSubtasks();
}

$('subtask-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  run(async () => {
    const todo = await api('POST /todos/:id/subtasks', {
      params: { id: openTodo.id },
      body: { title: form.elements.title.value },
    });
    form.reset();
    showSubtasksOf(todo);
    await loadTodos();
  }, event.submitter);
});

todoForm.addEventListener('submit', (event) => {
  event.preventDefault();
  run(async () => {
    if (openTodo) {
      const body = changedFields();
      if (Object.keys(body).length > 0) await api('PATCH /todos/:id', { params: { id: openTodo.id }, body });
      closeTodo();
      notify('Todo saved');
    } else {
      // Stays open on the new todo, so that subtasks can be added.
      showTodo(await api('POST /todos', { body: readFields() }));
      notify('Todo created. You can add subtasks now.');
    }
    await loadTodos();
  }, $('save-todo'));
});

$('delete-todo').addEventListener('click', (event) => {
  run(async () => {
    const { id, title } = openTodo;
    if (!(await confirmAction(`Delete “${title}” and its subtasks?`, 'Delete todo'))) return;
    await api('DELETE /todos/:id', { params: { id } });
    closeTodo();
    notify('Todo deleted');
    await loadTodos();
  }, event.currentTarget);
});

function closeTodo() {
  openTodo = null;
  todoDialog.close();
}

async function requestCloseTodo() {
  if (Object.keys(changedFields()).length > 0 && !(await confirmAction('Discard your unsaved changes?', 'Discard changes'))) return;
  closeTodo();
}

$('new-todo').addEventListener('click', () => showTodo(null));
$('close-todo').addEventListener('click', requestCloseTodo);
todoDialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  requestCloseTodo();
});

// ---- API calls ----

$('open-api').addEventListener('click', () => {
  $('endpoints').replaceChildren(
    ...Object.entries(endpoints).map(([endpoint, purpose]) => {
      const [method, path] = endpoint.split(' ');
      const { count = 0, status } = calls[endpoint] ?? {};
      const result = element('span', {
        className: count > 0 && !(status < 400) ? 'failed' : '',
        textContent: count === 0 ? 'Not called' : `${count} × last ${status ?? 'pending'}`,
      });
      return element('li', {}, element('code', { textContent: method }), element('code', { textContent: path }), result, element('small', { textContent: purpose }));
    }),
  );
  $('api-dialog').showModal();
});
$('close-api').addEventListener('click', () => $('api-dialog').close());

run(async () => {
  await loadCategories();
  await loadTodos();
});
