import { esc, qs, val } from './dom';
import type { PanelCtx } from './panel';
import { newId, type Priority, type Todo } from '../lib/types';
import { todayStr, relDayLabel } from '../lib/time';
import { randomPhrase } from '../lib/phrases';

type Filter = 'all' | 'open' | 'done' | 'overdue';
let filter: Filter = 'all';
let query = '';
let editingId: string | null = null;

const PR_LABEL = ['Normal', 'Low', 'Medium', 'High'];
const PR_CLASS = ['', 'pr-low', 'pr-med', 'pr-high'];

function matches(t: Todo, today: string): boolean {
  if (filter === 'open' && t.done) return false;
  if (filter === 'done' && !t.done) return false;
  if (filter === 'overdue' && (t.done || !t.due || t.due >= today)) return false;
  if (query) {
    const q = query.toLowerCase();
    const hay = (t.title + ' ' + t.notes + ' ' + t.tag).toLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
}

function sorted(list: Todo[]): Todo[] {
  return [...list].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    const av = a.due ?? '9999-12-31';
    const bv = b.due ?? '9999-12-31';
    if (av !== bv) return av.localeCompare(bv);
    if (b.priority !== a.priority) return b.priority - a.priority;
    return b.createdAt - a.createdAt;
  });
}

export function renderTasks(container: HTMLElement, ctx: PanelCtx): void {
  const { store } = ctx;
  const today = todayStr();
  const all = store.data.todos;
  const doneCount = all.filter((t) => t.done).length;
  const pct = all.length === 0 ? 0 : Math.round((doneCount / all.length) * 100);
  const overdueCount = all.filter((t) => !t.done && t.due && t.due < today).length;

  container.innerHTML =
    '<section class="card"><div class="card-head"><h3>Today’s list</h3><span class="muted">' + doneCount + '/' + all.length + ' done</span></div>' +
    '<div class="progress"><div class="progress-fill" style="width:' + pct + '%"></div></div>' +
    '<form id="addTaskForm" class="add-form">' +
    '<input id="newTaskTitle" type="text" placeholder="Add a task — Enter to save" autocomplete="off" maxlength="200" aria-label="Task title">' +
    '<input id="newTaskTag" type="text" placeholder="Tag" maxlength="24" aria-label="Tag" class="w-tag">' +
    '<input id="newTaskDue" type="date" aria-label="Due date">' +
    '<select id="newTaskPriority" aria-label="Priority">' +
    '<option value="0">Normal</option><option value="1">Low</option><option value="2" selected>Medium</option><option value="3">High</option></select>' +
    '<button type="submit" class="btn btn-primary">Add</button></form>' +
    '<div class="row gap wrap filters">' +
    (['all', 'open', 'done', 'overdue'] as Filter[])
      .map(
        (f) =>
          '<button type="button" class="chip-btn' + (filter === f ? ' active' : '') + '" data-filter="' + f + '">' +
          f[0].toUpperCase() + f.slice(1) + (f === 'overdue' && overdueCount > 0 ? ' (' + overdueCount + ')' : '') + '</button>',
      )
      .join('') +
    '<input id="taskSearch" type="search" placeholder="Search tasks…" value="' + esc(query) + '" aria-label="Search tasks" class="grow-input">' +
    (doneCount > 0 ? '<button type="button" class="btn btn-small ghost" id="clearDone">Clear completed</button>' : '') +
    '</div></section>' +
    '<section class="card"><div id="taskList"></div></section>';

  const listEl = qs(container, '#taskList') as HTMLElement;

  function drawList(): void {
    const visible = sorted(store.data.todos.filter((t) => matches(t, today)));
    if (visible.length === 0) {
      listEl.innerHTML =
        '<p class="muted center">' +
        (store.data.todos.length === 0 ? 'No tasks yet. Add your first one above — it stays on this device.' : 'Nothing matches here.') +
        '</p>';
      return;
    }
    listEl.innerHTML = visible.map((t) => rowHtml(t, today)).join('');
    bindRows(listEl);
  }

  function rowHtml(t: Todo, td: string): string {
    if (editingId === t.id) {
      return (
        '<form class="task-row editing" data-edit-form="' + t.id + '">' +
        '<input type="text" data-f="title" value="' + esc(t.title) + '" maxlength="200" aria-label="Title">' +
        '<input type="text" data-f="notes" value="' + esc(t.notes) + '" placeholder="Notes" maxlength="300" aria-label="Notes">' +
        '<input type="text" data-f="tag" value="' + esc(t.tag) + '" placeholder="Tag" maxlength="24" aria-label="Tag" class="w-tag">' +
        '<input type="date" data-f="due" value="' + (t.due ?? '') + '" aria-label="Due date">' +
        '<select data-f="priority" aria-label="Priority">' +
        PR_LABEL.map((l, i) => '<option value="' + i + '"' + (t.priority === i ? ' selected' : '') + '>' + l + '</option>').join('') +
        '</select><button type="submit" class="btn btn-small btn-primary">Save</button>' +
        '<button type="button" class="btn btn-small ghost" data-cancel-edit>Cancel</button></form>'
      );
    }
    const overdue = !t.done && t.due !== null && t.due < td;
    return (
      '<div class="task-row' + (t.done ? ' done' : '') + '" data-task-row="' + t.id + '">' +
      '<input type="checkbox" data-toggle="' + t.id + '"' + (t.done ? ' checked' : '') + ' aria-label="Mark done">' +
      '<span class="task-title grow">' + esc(t.title) +
      (t.notes ? '<small class="task-notes">' + esc(t.notes) + '</small>' : '') + '</span>' +
      (t.priority > 0 ? '<span class="chip ' + PR_CLASS[t.priority] + '">' + PR_LABEL[t.priority] + '</span>' : '') +
      (t.tag ? '<span class="chip chip-tag">' + esc(t.tag) + '</span>' : '') +
      (t.due ? '<span class="chip' + (overdue ? ' chip-danger' : '') + '">' + relDayLabel(t.due) + '</span>' : '') +
      '<button type="button" class="btn btn-small ghost" data-edit="' + t.id + '" aria-label="Edit task">Edit</button>' +
      '<button type="button" class="btn btn-small ghost" data-del="' + t.id + '" aria-label="Delete task">×</button></div>'
    );
  }

  function bindRows(root: HTMLElement): void {
    root.querySelectorAll<HTMLInputElement>('[data-toggle]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const id = cb.dataset.toggle ?? '';
        const now = Date.now();
        store.update((dd) => {
          const t = dd.todos.find((x) => x.id === id);
          if (!t) return;
          t.done = !t.done;
          t.completedAt = t.done ? now : null;
        });
        const t = store.data.todos.find((x) => x.id === id);
        if (t?.done) {
          ctx.mood('happy', 2200);
          if (Math.random() < 0.45) ctx.say(randomPhrase('happy', store.data.settings.companionName), 'happy');
        }
      });
    });
    root.querySelectorAll<HTMLButtonElement>('[data-del]').forEach((b) => {
      b.addEventListener('click', () => {
        const id = b.dataset.del ?? '';
        store.update((dd) => {
          dd.todos = dd.todos.filter((x) => x.id !== id);
          if (dd.pomodoro.focusTodoId === id) dd.pomodoro.focusTodoId = null;
        });
        ctx.toast('Task deleted.');
      });
    });
    root.querySelectorAll<HTMLButtonElement>('[data-edit]').forEach((b) => {
      b.addEventListener('click', () => {
        editingId = b.dataset.edit ?? null;
        drawList();
        const input = listEl.querySelector<HTMLInputElement>('[data-f="title"]');
        input?.focus();
        input?.select();
      });
    });
    root.querySelectorAll<HTMLFormElement>('[data-edit-form]').forEach((form) => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = form.dataset.editForm ?? '';
        const get = (sel: string) => qs<HTMLInputElement>(form, sel)?.value ?? '';
        store.update((dd) => {
          const t = dd.todos.find((x) => x.id === id);
          if (!t) return;
          t.title = get('[data-f="title"]').trim() || t.title;
          t.notes = get('[data-f="notes"]');
          t.tag = get('[data-f="tag"]').trim();
          t.due = get('[data-f="due"]') || null;
          const pr = parseInt(qs<HTMLSelectElement>(form, '[data-f="priority"]')?.value ?? '0', 10);
          t.priority = Math.max(0, Math.min(3, pr)) as Priority;
        });
        editingId = null;
      });
      form.querySelector('[data-cancel-edit]')?.addEventListener('click', () => {
        editingId = null;
        drawList();
      });
    });
  }

  drawList();

  qs(container, '#addTaskForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = val(container, '#newTaskTitle').trim();
    if (!title) return;
    const priority = Math.max(0, Math.min(3, parseInt(val(container, '#newTaskPriority') || '2', 10))) as Priority;
    store.update((dd) => {
      dd.todos.push({
        id: newId(),
        title,
        notes: '',
        done: false,
        priority,
        due: val(container, '#newTaskDue') || null,
        tag: val(container, '#newTaskTag').trim(),
        createdAt: Date.now(),
        completedAt: null,
      });
    });
    const input = qs<HTMLInputElement>(container, '#newTaskTitle');
    if (input) input.focus();
  });

  container.querySelectorAll<HTMLButtonElement>('[data-filter]').forEach((b) => {
    b.addEventListener('click', () => {
      filter = (b.dataset.filter as Filter) || 'all';
      ctx.rerender();
    });
  });

  qs<HTMLInputElement>(container, '#taskSearch')?.addEventListener('input', (e) => {
    query = (e.target as HTMLInputElement).value;
    drawList();
  });

  qs<HTMLButtonElement>(container, '#clearDone')?.addEventListener('click', () => {
    store.update((dd) => {
      dd.todos = dd.todos.filter((t) => !t.done);
    });
    ctx.toast('Completed tasks cleared.');
  });
}