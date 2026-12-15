import { esc, qs, val } from './dom';
import type { PanelCtx } from './panel';
import { newId } from '../lib/types';
import { relDayLabel, todayStr } from '../lib/time';

let monthFilter = todayStr().slice(0, 7);

const EXPENSE_CATS = ['Food', 'Transport', 'Housing', 'Utilities', 'Health', 'Fun', 'Shopping', 'Other'];
const INCOME_CATS = ['Salary', 'Freelance', 'Interest', 'Gift', 'Other'];

function fmtMoney(cents: number, symbol: string): string {
  const sign = cents < 0 ? '-' : '';
  return sign + symbol + (Math.abs(cents) / 100).toFixed(2);
}

export function renderMoney(container: HTMLElement, ctx: PanelCtx): void {
  const { store } = ctx;
  const d = store.data;
  const s = d.settings;
  const sym = s.currencySymbol || '$';
  const thisMonth = todayStr().slice(0, 7);

  const sum = (list: typeof d.transactions) =>
    list.reduce((a, t) => a + (t.kind === 'in' ? t.amountCents : -t.amountCents), 0);
  const balance = sum(d.transactions);
  const monthTx = d.transactions.filter((t) => t.date.startsWith(monthFilter));
  const monthIn = monthTx.filter((t) => t.kind === 'in').reduce((a, t) => a + t.amountCents, 0);
  const monthOut = monthTx.filter((t) => t.kind === 'out').reduce((a, t) => a + t.amountCents, 0);
  const monthIsCurrent = monthFilter === thisMonth;
  const budgetCents = Math.round(s.monthlyBudget * 100);
  const budgetPct = budgetCents > 0 ? Math.min(100, Math.round((monthOut / budgetCents) * 100)) : 0;
  const overBudget = budgetCents > 0 && monthOut > budgetCents;

  // Category breakdown (expenses, filtered month)
  const byCat = new Map<string, number>();
  for (const t of monthTx.filter((x) => x.kind === 'out')) {
    byCat.set(t.category, (byCat.get(t.category) ?? 0) + t.amountCents);
  }
  const catRows = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
  const catMax = catRows.length ? catRows[0][1] : 1;
  const breakdown =
    catRows.length === 0
      ? '<p class="muted">No expenses this month yet.</p>'
      : catRows
          .map(
            ([cat, cents]) =>
              '<div class="cat-row"><span class="cat-label">' + esc(cat) + '</span>' +
              '<span class="progress cat-bar"><span class="progress-fill" style="width:' + Math.round((cents / catMax) * 100) + '%"></span></span>' +
              '<span class="cat-amount">' + fmtMoney(cents, sym) + '</span></div>',
          )
          .join('');

  const list = [...monthTx].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const listHtml =
    list.length === 0
      ? '<p class="muted center">No transactions in this month.</p>'
      : list
          .slice(0, 60)
          .map((t) => {
            const signed = t.kind === 'in' ? t.amountCents : -t.amountCents;
            return (
              '<div class="quick-row"><span class="grow"><strong>' + esc(t.category) + '</strong>' +
              (t.note ? ' <small class="task-notes">' + esc(t.note) + '</small>' : '') + '</span>' +
              '<span class="chip">' + relDayLabel(t.date) + '</span>' +
              '<span class="' + (t.kind === 'in' ? 'money-in' : 'money-out') + ' money-amount">' + fmtMoney(signed, sym) + '</span>' +
              '<button type="button" class="btn btn-small ghost" data-tx-del="' + t.id + '" aria-label="Delete transaction">×</button></div>'
            );
          })
          .join('');

  container.innerHTML =
    '<section class="stats-grid">' +
    '<div class="stat"><span class="stat-value">' + fmtMoney(balance, sym) + '</span><span class="stat-label">Balance (all time)</span></div>' +
    '<div class="stat"><span class="stat-value money-in">+' + fmtMoney(monthIn, sym) + '</span><span class="stat-label">In · ' + esc(monthFilter) + '</span></div>' +
    '<div class="stat"><span class="stat-value money-out">−' + fmtMoney(monthOut, sym) + '</span><span class="stat-label">Out · ' + esc(monthFilter) + '</span></div>' +
    '<div class="stat"><span class="stat-value">' + fmtMoney(monthIn - monthOut, sym) + '</span><span class="stat-label">Net this month</span></div></section>' +

    (budgetCents > 0 && monthIsCurrent
      ? '<section class="card"><div class="card-head"><h3>Monthly budget</h3><span class="muted">' +
        fmtMoney(monthOut, sym) + ' of ' + fmtMoney(budgetCents, sym) + (overBudget ? ' · <span class="money-out">over!</span>' : '') +
        '</span></div><div class="progress"><div class="progress-fill' + (overBudget ? ' fill-danger' : '') + '" style="width:' + budgetPct + '%"></div></div></section>'
      : '') +

    '<section class="card"><h3>Add transaction</h3>' +
    '<form id="txForm" class="add-form">' +
    '<input id="txAmount" type="number" step="0.01" min="0" placeholder="Amount" aria-label="Amount" style="width:110px" required>' +
    '<select id="txKind" aria-label="Type"><option value="out">Expense</option><option value="in">Income</option></select>' +
    '<input id="txCategory" type="text" list="moneyCats" placeholder="Category" maxlength="30" aria-label="Category" class="w-tag">' +
    '<datalist id="moneyCats">' + [...new Set([...EXPENSE_CATS, ...INCOME_CATS])].map((c) => '<option value="' + c + '">').join('') + '</datalist>' +
    '<input id="txDate" type="date" value="' + todayStr() + '" aria-label="Date">' +
    '<input id="txNote" type="text" placeholder="Note (optional)" maxlength="80" aria-label="Note" class="grow-input">' +
    '<button type="submit" class="btn btn-primary">Add</button></form>' +
    '<div class="row gap wrap section-gap"><label class="inline-label">Monthly budget (0 = off) ' +
    '<input id="budgetInput" type="number" step="0.01" min="0" value="' + s.monthlyBudget + '" style="width:110px"></label>' +
    '<button type="button" class="btn btn-small" id="budgetSave">Save budget</button>' +
    '<label class="inline-label">Currency symbol <input id="currencyInput" type="text" maxlength="3" value="' + esc(sym) + '" style="width:64px"></label>' +
    '<button type="button" class="btn btn-small" id="currencySave">Save</button></div></section>' +

    '<section class="card"><h3>Spending by category</h3>' + breakdown + '</section>' +

    '<section class="card"><div class="card-head"><h3>Transactions</h3>' +
    '<span class="row gap"><label class="inline-label">Month <input id="monthFilterInput" type="month" value="' + monthFilter + '"></label>' +
    '<button type="button" class="btn btn-small" id="csvBtn">Export CSV</button></span></div>' +
    listHtml + '</section>';

  qs(container, '#txForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const amount = parseFloat(val(container, '#txAmount'));
    if (!amount || amount <= 0) {
      ctx.toast('Enter an amount greater than zero.');
      return;
    }
    const kind = (val(container, '#txKind') as 'in' | 'out') || 'out';
    const category =
      val(container, '#txCategory').trim() ||
      (kind === 'in' ? INCOME_CATS[INCOME_CATS.length - 1] : EXPENSE_CATS[EXPENSE_CATS.length - 1]);
    store.update((dd) => {
      dd.transactions.push({
        id: newId(),
        kind,
        amountCents: Math.round(amount * 100),
        category,
        note: val(container, '#txNote').trim(),
        date: val(container, '#txDate') || todayStr(),
        createdAt: Date.now(),
      });
    });
    ctx.toast('Transaction saved locally.');
  });

  qs<HTMLButtonElement>(container, '#budgetSave')?.addEventListener('click', () => {
    const v = parseFloat(val(container, '#budgetInput'));
    store.update((dd) => {
      dd.settings.monthlyBudget = Number.isFinite(v) && v > 0 ? v : 0;
    });
    ctx.toast('Monthly budget saved.');
  });
  qs<HTMLButtonElement>(container, '#currencySave')?.addEventListener('click', () => {
    const v = val(container, '#currencyInput').trim() || '$';
    store.updateSilent((dd) => {
      dd.settings.currencySymbol = v.slice(0, 3);
    });
    ctx.rerender();
  });

  qs<HTMLInputElement>(container, '#monthFilterInput')?.addEventListener('change', (e) => {
    monthFilter = (e.target as HTMLInputElement).value || monthFilter;
    ctx.rerender();
  });

  qs<HTMLButtonElement>(container, '#csvBtn')?.addEventListener('click', () => {
    const rows = [['kind', 'amount', 'category', 'note', 'date'].join(',')];
    for (const t of [...d.transactions].sort((a, b) => a.date.localeCompare(b.date))) {
      const amt = ((t.kind === 'in' ? t.amountCents : -t.amountCents) / 100).toFixed(2);
      const cell = (x: string) => '"' + x.replaceAll('"', '""') + '"';
      rows.push([t.kind, amt, cell(t.category), cell(t.note), t.date].join(','));
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'companion-money-' + monthFilter + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    ctx.toast('CSV exported (all transactions).');
  });

  container.querySelectorAll<HTMLButtonElement>('[data-tx-del]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.txDel ?? '';
      store.update((dd) => {
        dd.transactions = dd.transactions.filter((x) => x.id !== id);
      });
    });
  });
}