import { esc, qs, val } from './dom';
import type { PanelCtx } from './panel';
import { newId, type Goal } from '../lib/types';
import { todayStr, relDayLabel } from '../lib/time';
import { daysUntil, goalProgress, levelInfo, projectProgress } from '../lib/insights';

export function renderGoals(container: HTMLElement, ctx: PanelCtx): void {
  const { store } = ctx;
  const d = store.data;
  const today = todayStr();

  const activeProjects = d.projects.filter((p) => !p.archived);
  const archivedProjects = d.projects.filter((p) => p.archived);
  const lvl = levelInfo(d.xp);

  const goalCard = (g: Goal): string => {
    const pct = goalProgress(g.current, g.target);
    const msDone = g.milestones.filter((m) => m.done).length;
    let deadlineChip = '';
    if (g.deadline) {
      const left = daysUntil(g.deadline);
      const label =
        left < 0 ? Math.abs(left) + 'd overdue' : left === 0 ? 'Due today' : 'in ' + left + 'd';
      deadlineChip =
        '<span class="chip' + (left < 0 ? ' chip-danger' : '') + '">' + esc(relDayLabel(g.deadline)) + ' · ' + label + '</span>';
    }
    const milestones =
      g.milestones.length === 0
        ? '<p class="muted small">No milestones yet.</p>'
        : g.milestones
            .map(
              (m) =>
                '<div class="quick-row"><input type="checkbox" data-ms-toggle="' + g.id + ':' + m.id + '"' + (m.done ? ' checked' : '') + ' aria-label="Milestone done">' +
                '<span class="grow' + (m.done ? ' strike' : '') + '">' + esc(m.title) + '</span>' +
                '<button type="button" class="btn btn-small ghost" data-ms-del="' + g.id + ':' + m.id + '" aria-label="Delete milestone">×</button></div>',
            )
            .join('');
    return (
      '<article class="goal-card"><header><span class="grow"><strong>' + esc(g.title) + '</strong></span>' + deadlineChip +
      '<button type="button" class="btn btn-small ghost" data-goal-del="' + g.id + '" aria-label="Delete goal">×</button></header>' +
      '<div class="progress"><div class="progress-fill" style="width:' + pct + '%"></div></div>' +
      '<div class="row gap wrap center-y"><span class="muted">' + g.current + ' / ' + g.target + ' ' + esc(g.unit) + ' · ' + pct + '%</span>' +
      '<button type="button" class="btn btn-small" data-goal-step="' + g.id + ':-1">−1</button>' +
      '<button type="button" class="btn btn-small" data-goal-step="' + g.id + ':1">+1</button>' +
      '<input type="number" step="any" min="0" value="' + g.current + '" data-goal-input="' + g.id + '" aria-label="Current progress" class="w-tag">' +
      '<button type="button" class="btn btn-small" data-goal-save="' + g.id + '">Set</button>' +
      '<span class="muted small">Milestones ' + msDone + '/' + g.milestones.length + '</span></div>' +
      milestones +
      '<form class="add-form" data-ms-form="' + g.id + '"><input type="text" data-ms-input="' + g.id + '" placeholder="Add a milestone…" maxlength="100" aria-label="Milestone title" class="grow-input"><button type="submit" class="btn btn-small">Add milestone</button></form>' +
      '</article>'
    );
  };

  const projectRow = (p: (typeof d.projects)[number]): string => {
    const prog = projectProgress(d.todos, p.id, today);
    const goalOptions =
      '<option value="">No goal</option>' +
      d.goals.map((g) => '<option value="' + g.id + '"' + (p.goalId === g.id ? ' selected' : '') + '>' + esc(g.title) + '</option>').join('');
    return (
      '<article class="goal-card' + (p.archived ? ' archived' : '') + '"><div class="row gap center-y wrap">' +
      '<span class="proj-dot proj-dot-lg" style="background:' + esc(p.color) + '"></span>' +
      '<strong class="grow">' + esc(p.name) + '</strong>' +
      (prog.overdue > 0 ? '<span class="chip chip-danger">' + prog.overdue + ' overdue</span>' : '') +
      '<select data-proj-goal="' + p.id + '" aria-label="Linked goal" class="w-tag">' + goalOptions + '</select>' +
      '<button type="button" class="btn btn-small" data-proj-archive="' + p.id + '">' + (p.archived ? 'Unarchive' : 'Archive') + '</button>' +
      '<button type="button" class="btn btn-small ghost" data-proj-del="' + p.id + '" aria-label="Delete project">×</button></div>' +
      '<div class="progress"><div class="progress-fill" style="width:' + prog.pct + '%"></div></div>' +
      '<p class="muted small">' + prog.done + '/' + prog.total + ' done · ' + prog.open + ' open</p></article>'
    );
  };

  const routineCard = (r: (typeof d.routines)[number]): string =>
    '<article class="goal-card"><div class="row gap center-y wrap"><strong class="grow">' + esc(r.name) + '</strong>' +
    (r.preset ? '<span class="chip">Built-in</span>' : '<span class="chip">Custom</span>') +
    '<button type="button" class="btn btn-small btn-primary" data-routine-apply="' + r.id + '">Apply for today</button>' +
    (r.preset ? '' : '<button type="button" class="btn btn-small ghost" data-routine-del="' + r.id + '" aria-label="Delete routine">×</button>') +
    '</div><ul class="routine-items">' + r.items.map((i) => '<li>' + esc(i) + '</li>').join('') + '</ul></article>';

  container.innerHTML =
    '<section class="stats-grid">' +
    '<div class="stat"><span class="stat-value">Lv ' + lvl.level + '</span><span class="stat-label">' + d.xp + ' XP total</span></div>' +
    '<div class="stat"><span class="stat-value">' + d.goals.length + '</span><span class="stat-label">Goals</span></div>' +
    '<div class="stat"><span class="stat-value">' + activeProjects.length + '</span><span class="stat-label">Active projects</span></div>' +
    '<div class="stat"><span class="stat-value">' + d.routines.length + '</span><span class="stat-label">Routines</span></div></section>' +

    '<section class="card"><h3>Goals</h3>' +
    (d.goals.length === 0 ? '<p class="muted">No goals yet. Add one below — progress, milestones and deadlines all stay on this device.</p>' : d.goals.map(goalCard).join('')) +
    '<form id="goalForm" class="add-form section-gap">' +
    '<input id="goalTitle" type="text" placeholder="Goal title (e.g. Read 24 books)" maxlength="100" aria-label="Goal title" class="grow-input">' +
    '<input id="goalTarget" type="number" step="any" min="1" value="100" aria-label="Target" style="width:90px">' +
    '<input id="goalUnit" type="text" placeholder="Unit" maxlength="16" value="books" aria-label="Unit" class="w-tag">' +
    '<input id="goalDeadline" type="date" aria-label="Deadline">' +
    '<button type="submit" class="btn btn-primary">Add goal</button></form></section>' +

    '<section class="card"><h3>Projects</h3>' +
    '<p class="muted small">Projects organise tasks (assign them in the Tasks panel) and can link to a goal above.</p>' +
    (activeProjects.length === 0 && archivedProjects.length === 0
      ? '<p class="muted">No projects yet.</p>'
      : activeProjects.map(projectRow).join('') +
        (archivedProjects.length ? '<h3 class="section-gap">Archived</h3>' + archivedProjects.map(projectRow).join('') : '')) +
    '<form id="projectForm" class="add-form section-gap">' +
    '<input id="projName" type="text" placeholder="Project name" maxlength="60" aria-label="Project name" class="grow-input">' +
    '<input id="projColor" type="color" value="#8f7ff0" aria-label="Project colour" class="color-input">' +
    '<select id="projGoal" aria-label="Linked goal"><option value="">No goal</option>' +
    d.goals.map((g) => '<option value="' + g.id + '">' + esc(g.title) + '</option>').join('') +
    '</select><button type="submit" class="btn btn-primary">Add project</button></form></section>' +

    '<section class="card"><h3>Routines</h3>' +
    '<p class="muted small">Applying a routine creates today’s tasks from it (duplicates already on today’s list are skipped).</p>' +
    d.routines.map(routineCard).join('') +
    '<form id="routineForm" class="routine-form section-gap">' +
    '<label>Routine name <input id="routineName" type="text" maxlength="60" placeholder="e.g. Sunday prep"></label>' +
    '<label>One task per line<textarea id="routineItems" rows="5" placeholder="Water the plants&#10;Empty the inbox"></textarea></label>' +
    '<button type="submit" class="btn btn-primary">Create routine</button></form></section>';

  // Goals
  qs(container, '#goalForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = val(container, '#goalTitle').trim();
    if (!title) return;
    const target = parseFloat(val(container, '#goalTarget'));
    store.update((dd) => {
      dd.goals.push({
        id: newId(),
        title,
        unit: val(container, '#goalUnit').trim() || 'units',
        current: 0,
        target: Number.isFinite(target) && target > 0 ? target : 100,
        deadline: val(container, '#goalDeadline') || null,
        createdAt: Date.now(),
        milestones: [],
      });
    });
    ctx.say('New goal saved locally: ' + title + '. Shall we move it today?', 'happy');
  });

  container.querySelectorAll<HTMLButtonElement>('[data-goal-del]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.goalDel ?? '';
      store.update((dd) => {
        dd.goals = dd.goals.filter((g) => g.id !== id);
        for (const p of dd.projects) if (p.goalId === id) p.goalId = null;
      });
      ctx.toast('Goal deleted.');
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-goal-step]').forEach((b) => {
    b.addEventListener('click', () => {
      const [id, deltaStr] = (b.dataset.goalStep ?? '').split(':');
      const delta = parseInt(deltaStr ?? '0', 10);
      store.update((dd) => {
        const g = dd.goals.find((x) => x.id === id);
        if (g) g.current = Math.max(0, g.current + delta);
      });
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-goal-save]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.goalSave ?? '';
      const input = qs<HTMLInputElement>(container, '[data-goal-input="' + id + '"]');
      const v = parseFloat(input?.value ?? '');
      if (!Number.isFinite(v)) return;
      const before = store.data.goals.find((g) => g.id === id);
      const wasComplete = before ? before.current >= before.target : false;
      store.update((dd) => {
        const g = dd.goals.find((x) => x.id === id);
        if (g) g.current = Math.max(0, v);
      });
      const after = store.data.goals.find((g) => g.id === id);
      if (after && !wasComplete && after.current >= after.target) {
        ctx.awardXp(25, 'Goal reached: ' + after.title);
        ctx.say('Goal complete: ' + after.title + '! That is a big one.', 'celebrate');
      }
    });
  });

  container.querySelectorAll<HTMLInputElement>('[data-ms-toggle]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const [gid, mid] = (cb.dataset.msToggle ?? '').split(':');
      store.update((dd) => {
        const g = dd.goals.find((x) => x.id === gid);
        const m = g?.milestones.find((x) => x.id === mid);
        if (m) m.done = !m.done;
      });
      const gNow = store.data.goals.find((x) => x.id === gid);
      const mNow = gNow?.milestones.find((x) => x.id === mid);
      if (mNow?.done && gNow && gNow.milestones.every((x) => x.done) && gNow.milestones.length > 0) {
        ctx.awardXp(10, 'All milestones: ' + gNow.title);
      }
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-ms-del]').forEach((b) => {
    b.addEventListener('click', () => {
      const [gid, mid] = (b.dataset.msDel ?? '').split(':');
      store.update((dd) => {
        const g = dd.goals.find((x) => x.id === gid);
        if (g) g.milestones = g.milestones.filter((m) => m.id !== mid);
      });
    });
  });
  container.querySelectorAll<HTMLFormElement>('[data-ms-form]').forEach((form) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const gid = form.dataset.msForm ?? '';
      const input = qs<HTMLInputElement>(form, '[data-ms-input="' + gid + '"]');
      const title = input?.value.trim() ?? '';
      if (!title) return;
      store.update((dd) => {
        const g = dd.goals.find((x) => x.id === gid);
        if (g) g.milestones.push({ id: newId(), title, done: false });
      });
    });
  });

  // Projects
  qs(container, '#projectForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = val(container, '#projName').trim();
    if (!name) return;
    store.update((dd) => {
      dd.projects.push({
        id: newId(),
        name,
        color: val(container, '#projColor') || '#8f7ff0',
        archived: false,
        goalId: val(container, '#projGoal') || null,
        createdAt: Date.now(),
      });
    });
    ctx.toast('Project created — assign tasks to it in the Tasks panel.');
  });

  container.querySelectorAll<HTMLSelectElement>('[data-proj-goal]').forEach((sel) => {
    sel.addEventListener('change', () => {
      const id = sel.dataset.projGoal ?? '';
      store.updateSilent((dd) => {
        const p = dd.projects.find((x) => x.id === id);
        if (p) p.goalId = sel.value || null;
      });
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-proj-archive]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.projArchive ?? '';
      store.update((dd) => {
        const p = dd.projects.find((x) => x.id === id);
        if (p) p.archived = !p.archived;
      });
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-proj-del]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.projDel ?? '';
      store.update((dd) => {
        dd.projects = dd.projects.filter((p) => p.id !== id);
        for (const t of dd.todos) if (t.projectId === id) t.projectId = null;
      });
      ctx.toast('Project deleted (its tasks were unassigned, not deleted).');
    });
  });

  // Routines
  qs(container, '#routineForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = val(container, '#routineName').trim();
    const items = val(container, '#routineItems').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    if (!name || items.length === 0) {
      ctx.toast('Give the routine a name and at least one task line.');
      return;
    }
    store.update((dd) => {
      dd.routines.push({ id: newId(), name, items });
    });
    ctx.toast('Routine created.');
  });

  container.querySelectorAll<HTMLButtonElement>('[data-routine-del]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.routineDel ?? '';
      store.update((dd) => {
        dd.routines = dd.routines.filter((r) => r.id !== id);
      });
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-routine-apply]').forEach((b) => {
    b.addEventListener('click', () => {
      const routine = store.data.routines.find((r) => r.id === (b.dataset.routineApply ?? ''));
      if (!routine) return;
      let added = 0;
      let skipped = 0;
      store.update((dd) => {
        for (const title of routine.items) {
          const exists = dd.todos.some(
            (t) => !t.done && t.title.toLowerCase() === title.toLowerCase() && t.due === today,
          );
          if (exists) {
            skipped++;
            continue;
          }
          dd.todos.push({
            id: newId(),
            title,
            notes: '',
            done: false,
            priority: 2,
            due: today,
            tag: routine.name.slice(0, 24),
            projectId: null,
            estimateMin: 0,
            recur: 'none',
            createdAt: Date.now(),
            completedAt: null,
          });
          added++;
        }
      });
      ctx.toast(
        'Routine applied: ' + added + ' task(s) added' + (skipped ? ', ' + skipped + ' already on today’s list' : '') + '.',
      );
      if (added > 0) {
        ctx.mood('happy', 2000);
        ctx.say('Routine applied. Today’s list just got structure.', 'happy');
      }
    });
  });
}