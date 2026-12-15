import { esc, qs, val } from './dom';
import type { PanelCtx } from './panel';
import { newId } from '../lib/types';
import { fmtDuration, todayStr } from '../lib/time';
import {
  ACTION_LABELS,
  CUSTOM_EXAMPLE,
  parseCustomRecipe,
  scaledAmount,
  type Recipe,
} from '../lib/recipes';

let selectedId: string | null = null;
let cookMode = false;
let stepIdx = 0;
let servingsOverride: number | null = null;
let editorOpen = false;
let editorError = '';
let editorTitle = '';
let editorServings = '2';
let editorIng = '';
let editorSteps = '';
let activeCtx: PanelCtx | null = null;

let timerId: ReturnType<typeof setInterval> | null = null;
let timerEndsAt: number | null = null;
let timerRemainingMs: number | null = null;
let timerTotalMs = 8000;
let timerRunning = false;

export function selectRecipe(id: string): void {
  selectedId = id;
  cookMode = false;
  stepIdx = 0;
  servingsOverride = null;
  stopTimer();
}

function stopTimer(): void {
  timerRunning = false;
  timerEndsAt = null;
  if (timerId) clearInterval(timerId);
  timerId = null;
}

function resetTimerForStep(recipe: Recipe): void {
  stopTimer();
  const secs = recipe.steps[stepIdx]?.seconds ?? 8;
  timerTotalMs = secs * 1000;
  timerRemainingMs = timerTotalMs;
}

function timerTick(): void {
  if (!timerEndsAt) return;
  const remain = timerEndsAt - Date.now();
  const el = document.getElementById('cookTimerTime');
  if (remain <= 0) {
    stopTimer();
    timerRemainingMs = 0;
    if (el) el.textContent = fmtDuration(0);
    activeCtx?.chime('complete');
    activeCtx?.say('Step timer finished. Nice pace.', 'cook');
    activeCtx?.rerender();
    return;
  }
  timerRemainingMs = remain;
  if (el) el.textContent = fmtDuration(remain);
}

function ingChip(ing: Recipe['ingredients'][number], amountLabel: string): string {
  return (
    '<span class="ing-chip"><span class="ing-shape shape-' + esc(ing.shape) + '" style="background:' + esc(ing.color) + '"></span>' +
    esc(ing.name) + ' <span class="muted">' + esc(amountLabel) + '</span></span>'
  );
}

export function renderCook(container: HTMLElement, ctx: PanelCtx): void {
  activeCtx = ctx;
  const { store } = ctx;
  const recipes = store.data.recipes;
  const selected = recipes.find((r) => r.id === selectedId) ?? null;

  if (cookMode && selected) {
    renderCookMode(container, ctx, selected);
    return;
  }

  const cookedCounts = new Map<string, number>();
  for (const c of store.data.cookedLog) cookedCounts.set(c.recipeId, (cookedCounts.get(c.recipeId) ?? 0) + 1);
  const cookedThisWeek = store.data.cookedLog.filter(
    (c) => Date.now() - c.endedAt < 7 * 86400000,
  ).length;

  const library =
    recipes.length === 0
      ? '<p class="muted center">No recipes yet. Create one below.</p>'
      : '<div class="recipe-grid">' +
        recipes
          .map((r) => {
            const cooked = cookedCounts.get(r.id) ?? 0;
            return (
              '<article class="recipe-card' + (selected && selected.id === r.id ? ' active' : '') + '" data-recipe-card="' + r.id + '" style="border-left:5px solid ' + esc(r.accent) + '">' +
              '<h4>' + esc(r.title) + (r.custom ? ' <span class="chip">Custom</span>' : ' <span class="chip">Built-in</span>') + '</h4>' +
              '<p class="muted small recipe-desc">' + esc(r.description) + '</p>' +
              '<div class="row gap wrap"><span class="chip">' + esc(r.timeLabel) + '</span><span class="chip">' + esc(r.difficulty) + '</span>' +
              '<span class="chip">' + r.servings + ' servings</span><span class="chip">' + r.steps.length + ' steps</span>' +
              (cooked > 0 ? '<span class="chip pr-low">Cooked ×' + cooked + '</span>' : '') + '</div></article>'
            );
          })
          .join('') +
        '</div>';

  let detail = '';
  if (selected) {
    const servings = servingsOverride ?? selected.servings;
    const factor = servings / Math.max(1, selected.servings);
    const ings = selected.ingredients
      .map(
        (ing) =>
          '<div class="quick-row"><span class="ing-shape shape-' + esc(ing.shape) + '" style="background:' + esc(ing.color) + '"></span>' +
          '<span class="grow">' + esc(ing.name) + '</span><span class="muted">' + esc(scaledAmount(ing.amount, factor)) + '</span></div>',
      )
      .join('');
    const stepsPreview = selected.steps
      .map(
        (st, i) =>
          '<li><strong>' + (i + 1) + '. ' + esc(st.title) + '</strong> <span class="muted">· ' + ACTION_LABELS[st.action] + ' · ' + st.seconds + 's pace</span></li>',
      )
      .join('');
    detail =
      '<section class="card"><div class="card-head"><h3>' + esc(selected.title) + '</h3>' +
      '<span class="muted small">' + esc(selected.timeLabel) + ' · ' + esc(selected.difficulty) + '</span></div>' +
      '<p class="muted">' + esc(selected.description) + '</p>' +
      '<div class="row gap center wrap"><span class="muted">Servings</span>' +
      '<button type="button" class="btn btn-small" id="servDec" aria-label="Fewer servings">−</button>' +
      '<strong>' + servings + '</strong>' +
      '<button type="button" class="btn btn-small" id="servInc" aria-label="More servings">+</button>' +
      '<span class="muted small">(amounts scale automatically)</span></div>' +
      '<h3 class="section-gap">Ingredients</h3>' + ings +
      '<h3 class="section-gap">Method preview</h3><ol class="method-list">' + stepsPreview + '</ol>' +
      '<div class="row gap wrap section-gap">' +
      '<button type="button" class="btn btn-primary" id="startCookBtn">Start cooking</button>' +
      '<button type="button" class="btn" id="addShoppingBtn">Add ingredients to shopping list</button>' +
      (selected.custom
        ? '<button type="button" class="btn danger" id="deleteRecipeBtn">Delete recipe</button>'
        : '<span class="muted small">Built-in recipe (custom recipes can be deleted).</span>') +
      '</div></section>';
  }

  const shopping = store.data.shopping;
  const shoppingHtml =
    shopping.length === 0
      ? '<p class="muted">Shopping list is empty. Add items manually or from a recipe above.</p>'
      : shopping
          .map(
            (item) =>
              '<div class="quick-row"><input type="checkbox" data-shop-check="' + item.id + '"' + (item.checked ? ' checked' : '') + ' aria-label="Got it">' +
              '<span class="grow' + (item.checked ? ' strike' : '') + '">' + esc(item.name) +
              (item.amount ? ' <span class="muted">' + esc(item.amount) + '</span>' : '') +
              (item.fromRecipe ? ' <span class="muted small">· for ' + esc(item.fromRecipe) + '</span>' : '') + '</span>' +
              '<button type="button" class="btn btn-small ghost" data-shop-del="' + item.id + '" aria-label="Remove item">×</button></div>',
          )
          .join('');

  const recentCooked = [...store.data.cookedLog]
    .sort((a, b) => b.endedAt - a.endedAt)
    .slice(0, 5)
    .map(
      (c) =>
        '<div class="quick-row"><span class="grow">' + esc(c.title) + '</span><span class="chip">' +
        new Date(c.endedAt).toLocaleDateString([], { day: 'numeric', month: 'short' }) + ' · serves ' + c.servings + '</span></div>',
    )
    .join('');

  const editorHtml = editorOpen
    ? '<form id="recipeEditorForm" class="recipe-editor">' +
      '<label>Title <input id="crTitle" type="text" value="' + esc(editorTitle) + '" placeholder="Garlic Butter Noodles" maxlength="80"></label>' +
      '<label>Servings <input id="crServings" type="number" min="1" max="24" value="' + esc(editorServings) + '" style="width:90px"></label>' +
      '<label>Ingredients — one per line: <span class="mono-hint">name | amount | #color | shape</span>' +
      '<textarea id="crIng" rows="6" spellcheck="false" placeholder="Noodles | 200 g | #f2c14e | strand">' + esc(editorIng) + '</textarea></label>' +
      '<label>Steps — one per line: <span class="mono-hint">action | title | instruction | seconds | vessel | ingredient, names</span>' +
      '<textarea id="crSteps" rows="8" spellcheck="false" placeholder="boil | Boil the noodles | Salted water, cook until springy. | 9 | pot | Noodles">' + esc(editorSteps) + '</textarea></label>' +
      '<p class="muted small">Actions: ' + Object.keys(ACTION_LABELS).join(', ') + '. Vessels: bowl, pan, pot, mug, tray, plate, board. Shapes: round, cube, leaf, slice, liquid, powder, strand, wedge, bar.</p>' +
      (editorError ? '<p class="error-text">' + esc(editorError) + '</p>' : '') +
      '<div class="row gap wrap"><button type="submit" class="btn btn-primary">Create recipe</button>' +
      '<button type="button" class="btn" id="crFillExample">Fill with example</button>' +
      '<button type="button" class="btn ghost" id="crCancel">Cancel</button></div></form>'
    : '<button type="button" class="btn" id="crOpen">+ New custom recipe</button>';

  container.innerHTML =
    '<section class="card"><div class="card-head"><h3>Recipe library</h3><span class="muted small">' +
    recipes.length + ' recipes · cooked ' + cookedThisWeek + ' this week</span></div>' + library + '</section>' +
    detail +
    '<section class="card"><div class="card-head"><h3>Shopping list</h3>' +
    (shopping.some((s) => s.checked) ? '<button type="button" class="btn btn-small ghost" id="shopClear">Clear checked</button>' : '') +
    '</div>' + shoppingHtml +
    '<form id="shopAddForm" class="add-form"><input id="shopName" type="text" placeholder="Item name" maxlength="80" aria-label="Shopping item" class="grow-input">' +
    '<input id="shopAmount" type="text" placeholder="Amount (optional)" maxlength="30" aria-label="Amount" class="w-tag">' +
    '<button type="submit" class="btn btn-primary">Add</button></form></section>' +
    (recentCooked ? '<section class="card"><h3>Recently cooked</h3>' + recentCooked + '</section>' : '') +
    '<section class="card"><h3>Custom recipe</h3>' + editorHtml + '</section>';

  container.querySelectorAll<HTMLElement>('[data-recipe-card]').forEach((card) => {
    card.addEventListener('click', () => {
      selectedId = card.dataset.recipeCard ?? null;
      servingsOverride = null;
      ctx.rerender();
    });
  });

  if (selected) {
    qs<HTMLButtonElement>(container, '#servDec')?.addEventListener('click', () => {
      const cur = servingsOverride ?? selected.servings;
      servingsOverride = Math.max(1, cur - 1);
      ctx.rerender();
    });
    qs<HTMLButtonElement>(container, '#servInc')?.addEventListener('click', () => {
      const cur = servingsOverride ?? selected.servings;
      servingsOverride = Math.min(24, cur + 1);
      ctx.rerender();
    });
    qs<HTMLButtonElement>(container, '#startCookBtn')?.addEventListener('click', () => {
      cookMode = true;
      stepIdx = 0;
      resetTimerForStep(selected);
      ctx.mood('cook', 3000);
      ctx.say('Cooking ' + selected.title + ' together. Step one — you have got this.', 'cook');
      ctx.rerender();
    });
    qs<HTMLButtonElement>(container, '#addShoppingBtn')?.addEventListener('click', () => {
      const servings = servingsOverride ?? selected.servings;
      const factor = servings / Math.max(1, selected.servings);
      store.update((dd) => {
        for (const ing of selected.ingredients) {
          dd.shopping.push({
            id: newId(),
            name: ing.name,
            amount: scaledAmount(ing.amount, factor),
            checked: false,
            fromRecipe: selected.title,
            createdAt: Date.now(),
          });
        }
      });
      ctx.toast('Ingredients added to your shopping list.');
    });
    qs<HTMLButtonElement>(container, '#deleteRecipeBtn')?.addEventListener('click', () => {
      const id = selected.id;
      store.update((dd) => {
        dd.recipes = dd.recipes.filter((r) => r.id !== id);
      });
      selectedId = null;
      servingsOverride = null;
      ctx.toast('Recipe deleted.');
    });
  }

  qs(container, '#shopAddForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = val(container, '#shopName').trim();
    if (!name) return;
    store.update((dd) => {
      dd.shopping.push({
        id: newId(),
        name,
        amount: val(container, '#shopAmount').trim(),
        checked: false,
        fromRecipe: null,
        createdAt: Date.now(),
      });
    });
  });

  container.querySelectorAll<HTMLInputElement>('[data-shop-check]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const id = cb.dataset.shopCheck ?? '';
      store.updateSilent((dd) => {
        const item = dd.shopping.find((x) => x.id === id);
        if (item) item.checked = !item.checked;
      });
      ctx.rerender();
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-shop-del]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.shopDel ?? '';
      store.update((dd) => {
        dd.shopping = dd.shopping.filter((x) => x.id !== id);
      });
    });
  });
  qs<HTMLButtonElement>(container, '#shopClear')?.addEventListener('click', () => {
    store.update((dd) => {
      dd.shopping = dd.shopping.filter((x) => !x.checked);
    });
  });

  qs<HTMLButtonElement>(container, '#crOpen')?.addEventListener('click', () => {
    editorOpen = true;
    ctx.rerender();
  });
  qs<HTMLButtonElement>(container, '#crCancel')?.addEventListener('click', () => {
    editorOpen = false;
    editorError = '';
    ctx.rerender();
  });
  qs<HTMLButtonElement>(container, '#crFillExample')?.addEventListener('click', () => {
    editorTitle = CUSTOM_EXAMPLE.title;
    editorIng = CUSTOM_EXAMPLE.ingredients;
    editorSteps = CUSTOM_EXAMPLE.steps;
    editorError = '';
    ctx.rerender();
  });
  const syncEditor = () => {
    editorTitle = qs<HTMLInputElement>(container, '#crTitle')?.value ?? editorTitle;
    editorServings = qs<HTMLInputElement>(container, '#crServings')?.value ?? editorServings;
    editorIng = qs<HTMLTextAreaElement>(container, '#crIng')?.value ?? editorIng;
    editorSteps = qs<HTMLTextAreaElement>(container, '#crSteps')?.value ?? editorSteps;
  };
  container.querySelectorAll('#recipeEditorForm input, #recipeEditorForm textarea').forEach((el) => {
    el.addEventListener('input', syncEditor);
  });
  qs(container, '#recipeEditorForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    syncEditor();
    try {
      const recipe = parseCustomRecipe({
        title: editorTitle,
        servings: parseInt(editorServings, 10) || 1,
        ingredientsText: editorIng,
        stepsText: editorSteps,
      });
      store.update((dd) => {
        dd.recipes.push(recipe);
      });
      selectedId = recipe.id;
      servingsOverride = null;
      editorOpen = false;
      editorError = '';
      editorTitle = '';
      editorServings = '2';
      editorIng = '';
      editorSteps = '';
      ctx.say('New recipe saved to your library: ' + recipe.title + '.', 'cook');
      ctx.mood('cook', 2500);
    } catch (err) {
      editorError = err instanceof Error ? err.message : 'Could not parse that recipe.';
      ctx.rerender();
    }
  });
}

function renderCookMode(container: HTMLElement, ctx: PanelCtx, recipe: Recipe): void {
  const { store } = ctx;
  const step = recipe.steps[stepIdx];
  if (!step) {
    cookMode = false;
    ctx.rerender();
    return;
  }
  const servings = servingsOverride ?? recipe.servings;
  const factor = servings / Math.max(1, recipe.servings);
  const byId = new Map(recipe.ingredients.map((i) => [i.id, i]));
  const stepIngs = step.ingredientIds
    .map((id) => byId.get(id))
    .filter((x): x is NonNullable<typeof x> => !!x)
    .map((ing) => ingChip(ing, scaledAmount(ing.amount, factor)))
    .join(' ');
  const pct = Math.round(((stepIdx + 1) / recipe.steps.length) * 100);
  const isLast = stepIdx === recipe.steps.length - 1;

  if (timerRemainingMs === null) resetTimerForStep(recipe);

  container.innerHTML =
    '<section class="card center-card"><p class="phase-label">Cooking · ' + esc(recipe.title) + '</p>' +
    '<p class="muted">Step ' + (stepIdx + 1) + ' of ' + recipe.steps.length + '</p>' +
    '<div class="progress"><div class="progress-fill" style="width:' + pct + '%"></div></div>' +
    '<h2 class="cook-step-title">' + esc(step.title) + '</h2>' +
    '<div class="row center gap wrap">' +
    '<span class="chip pr-med">' + ACTION_LABELS[step.action] + '</span>' +
    '<span class="chip">Vessel: ' + esc(step.vessel) + '</span>' +
    (step.temp ? '<span class="chip chip-danger">' + esc(step.temp) + '</span>' : '') +
    (step.heat ? '<span class="chip pr-high">On heat</span>' : '') +
    '</div>' +
    '<p class="cook-instruction">' + esc(step.instruction) + '</p>' +
    (stepIngs ? '<div class="row center gap wrap step-ings">' + stepIngs + '</div>' : '') +
    '<p class="timer-med" id="cookTimerTime">' + fmtDuration(timerRemainingMs ?? timerTotalMs) + '</p>' +
    '<p class="muted small">Step pace timer (' + step.seconds + 's guide)</p>' +
    '<div class="row center gap wrap">' +
    '<button type="button" class="btn btn-primary" id="cookTimerToggle">' + (timerRunning ? 'Pause timer' : 'Start timer') + '</button>' +
    '<button type="button" class="btn" id="cookTimerReset">Reset timer</button></div>' +
    '<div class="row center gap wrap section-gap">' +
    '<button type="button" class="btn" id="cookPrev"' + (stepIdx === 0 ? ' disabled' : '') + '>← Previous</button>' +
    '<button type="button" class="btn btn-primary" id="cookNext">' + (isLast ? 'Finish cooking' : 'Next step →') + '</button>' +
    '<button type="button" class="btn ghost" id="cookExit">Exit</button></div></section>' +
    '<section class="card"><h3>Ingredients · serves ' + servings + '</h3>' +
    recipe.ingredients
      .map(
        (ing) =>
          '<div class="quick-row"><span class="ing-shape shape-' + esc(ing.shape) + '" style="background:' + esc(ing.color) + '"></span>' +
          '<span class="grow">' + esc(ing.name) + '</span><span class="muted">' + esc(scaledAmount(ing.amount, factor)) + '</span></div>',
      )
      .join('') +
    '</section>';

  qs<HTMLButtonElement>(container, '#cookTimerToggle')?.addEventListener('click', () => {
    if (timerRunning) {
      timerRemainingMs = timerEndsAt ? Math.max(0, timerEndsAt - Date.now()) : timerRemainingMs;
      stopTimer();
    } else {
      timerEndsAt = Date.now() + (timerRemainingMs ?? timerTotalMs);
      timerRunning = true;
      timerId = setInterval(timerTick, 200);
    }
    ctx.rerender();
  });
  qs<HTMLButtonElement>(container, '#cookTimerReset')?.addEventListener('click', () => {
    resetTimerForStep(recipe);
    ctx.rerender();
  });
  qs<HTMLButtonElement>(container, '#cookPrev')?.addEventListener('click', () => {
    stepIdx = Math.max(0, stepIdx - 1);
    resetTimerForStep(recipe);
    ctx.rerender();
  });
  qs<HTMLButtonElement>(container, '#cookNext')?.addEventListener('click', () => {
    if (!isLast) {
      stepIdx++;
      resetTimerForStep(recipe);
      ctx.mood('cook', 2000);
      ctx.rerender();
      return;
    }
    store.update((dd) => {
      dd.cookedLog.push({
        id: newId(),
        recipeId: recipe.id,
        title: recipe.title,
        date: todayStr(),
        servings,
        endedAt: Date.now(),
      });
    });
    stopTimer();
    cookMode = false;
    stepIdx = 0;
    timerRemainingMs = null;
    ctx.chime('complete');
    ctx.awardXp(15, 'Cooked ' + recipe.title);
    ctx.say(recipe.title + ' is done! Logged in your cooking history.', 'celebrate');
    ctx.toast(recipe.title + ' cooked and logged locally.');
  });
  qs<HTMLButtonElement>(container, '#cookExit')?.addEventListener('click', () => {
    stopTimer();
    cookMode = false;
    ctx.rerender();
  });
}