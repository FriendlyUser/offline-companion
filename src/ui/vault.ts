import { esc, qs, val } from './dom';
import type { PanelCtx } from './panel';
import { newId, type SecretItem } from '../lib/types';
import { relTime } from '../lib/time';

let editingId: string | null = null;
let formSecretVisible = false;
const revealed = new Set<string>();

const CATEGORIES = ['Login', 'Banking', 'Card', 'ID document', 'Wi-Fi', 'Other'];

export function renderVault(container: HTMLElement, ctx: PanelCtx): void {
  const { store } = ctx;
  const d = store.data;

  if (!d.vault) {
    container.innerHTML =
      '<section class="card accent-card"><h3>Secure items need the vault</h3>' +
      '<p class="muted">Vault items (passwords, card numbers, recovery codes) are stored AES-GCM encrypted ' +
      'with the same passphrase that protects your tasks and notes. Turn the vault on in Settings first — ' +
      'there is no cloud copy and no password reset, by design.</p>' +
      '<button type="button" class="btn btn-primary" id="vaultGotoSettings">Turn on vault in Settings</button></section>';
    qs<HTMLButtonElement>(container, '#vaultGotoSettings')?.addEventListener('click', () => ctx.goTab('settings'));
    return;
  }

  const items: SecretItem[] = [...d.secrets].sort((a, b) => b.updatedAt - a.updatedAt);
  const editing = editingId ? items.find((i) => i.id === editingId) : undefined;

  const listHtml =
    items.length === 0
      ? '<p class="muted center">No secure items yet. Add your first one below — it is encrypted before it touches disk.</p>'
      : items
          .map((item) => {
            const isRevealed = revealed.has(item.id);
            const secretShown = isRevealed ? item.secret : '•'.repeat(Math.min(18, Math.max(6, item.secret.length)));
            return (
              '<article class="secret-card"><header><span class="grow"><strong>' + esc(item.title) + '</strong> ' +
              '<span class="chip">' + esc(item.category) + '</span></span>' +
              '<span class="muted small">' + relTime(item.updatedAt) + '</span></header>' +
              (item.username ? '<p class="secret-line"><span class="muted">User:</span> ' + esc(item.username) + '</p>' : '') +
              '<p class="secret-line"><span class="muted">Secret:</span> <code class="secret-value">' + esc(secretShown) + '</code></p>' +
              (item.url ? '<p class="secret-line"><span class="muted">Where:</span> ' + esc(item.url) + '</p>' : '') +
              (item.notes ? '<p class="secret-line muted">' + esc(item.notes) + '</p>' : '') +
              '<div class="row gap wrap">' +
              '<button type="button" class="btn btn-small" data-toggle-secret="' + item.id + '">' + (isRevealed ? 'Hide' : 'Show') + '</button>' +
              '<button type="button" class="btn btn-small" data-copy-secret="' + item.id + '">Copy secret</button>' +
              '<button type="button" class="btn btn-small ghost" data-edit-secret="' + item.id + '">Edit</button>' +
              '<button type="button" class="btn btn-small ghost" data-del-secret="' + item.id + '">Delete</button>' +
              '</div></article>'
            );
          })
          .join('');

  container.innerHTML =
    '<section class="card"><div class="card-head"><h3>Secure items</h3><span class="chip pr-low">Vault encrypted</span></div>' +
    '<p class="muted small">Secrets are encrypted on this device with your vault passphrase and decrypted only in memory while unlocked. ' +
    'They are excluded from plain exports while locked, and search never matches secret contents — titles only.</p>' +
    '<div class="secret-list">' + listHtml + '</div></section>' +

    '<section class="card"><h3>' + (editing ? 'Edit item' : 'Add secure item') + '</h3>' +
    '<form id="secretForm" class="secret-form">' +
    '<label>Title <input id="secTitle" type="text" value="' + esc(editing?.title ?? '') + '" placeholder="e.g. Email account" maxlength="80" required></label>' +
    '<label>Category <input id="secCategory" type="text" list="secCats" value="' + esc(editing?.category ?? 'Login') + '" maxlength="30">' +
    '<datalist id="secCats">' + CATEGORIES.map((c) => '<option value="' + c + '">').join('') + '</datalist></label>' +
    '<label>Username <input id="secUsername" type="text" value="' + esc(editing?.username ?? '') + '" maxlength="120" autocomplete="off"></label>' +
    '<label>Secret <span class="row gap"><input id="secSecret" type="' + (formSecretVisible ? 'text' : 'password') + '" value="' + esc(editing?.secret ?? '') +
    '" maxlength="500" autocomplete="new-password" style="flex:1">' +
    '<button type="button" class="btn btn-small" id="secShowToggle">' + (formSecretVisible ? 'Hide' : 'Show') + '</button></span></label>' +
    '<label>Where / URL <input id="secUrl" type="text" value="' + esc(editing?.url ?? '') + '" placeholder="example.com" maxlength="200"></label>' +
    '<label>Notes <input id="secNotes" type="text" value="' + esc(editing?.notes ?? '') + '" maxlength="200"></label>' +
    '<div class="row gap"><button type="submit" class="btn btn-primary">' + (editing ? 'Save changes' : 'Add securely') + '</button>' +
    (editing ? '<button type="button" class="btn ghost" id="secCancel">Cancel</button>' : '') +
    '</div></form></section>';

  container.querySelectorAll<HTMLButtonElement>('[data-toggle-secret]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.toggleSecret ?? '';
      if (revealed.has(id)) revealed.delete(id);
      else revealed.add(id);
      ctx.rerender();
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-copy-secret]').forEach((b) => {
    b.addEventListener('click', async () => {
      const item = items.find((i) => i.id === (b.dataset.copySecret ?? ''));
      if (!item) return;
      try {
        await navigator.clipboard.writeText(item.secret);
        ctx.toast('Secret copied — clipboard is managed by your OS, clear it when done.');
      } catch {
        revealed.add(item.id);
        ctx.rerender();
        ctx.toast('Clipboard unavailable here — secret shown instead. Hide it when done.');
      }
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-edit-secret]').forEach((b) => {
    b.addEventListener('click', () => {
      editingId = b.dataset.editSecret ?? null;
      formSecretVisible = false;
      ctx.rerender();
      qs<HTMLInputElement>(container, '#secTitle')?.focus();
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-del-secret]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.delSecret ?? '';
      revealed.delete(id);
      if (editingId === id) editingId = null;
      store.update((dd) => {
        dd.secrets = dd.secrets.filter((x) => x.id !== id);
      });
      ctx.toast('Secure item deleted.');
    });
  });

  qs<HTMLButtonElement>(container, '#secShowToggle')?.addEventListener('click', () => {
    formSecretVisible = !formSecretVisible;
    const current = val(container, '#secSecret');
    ctx.rerender();
    const input = qs<HTMLInputElement>(container, '#secSecret');
    if (input && input.value !== current) input.value = current;
    input?.focus();
  });
  qs<HTMLButtonElement>(container, '#secCancel')?.addEventListener('click', () => {
    editingId = null;
    ctx.rerender();
  });

  qs(container, '#secretForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = val(container, '#secTitle').trim();
    const secret = val(container, '#secSecret');
    if (!title || !secret) {
      ctx.toast('Give the item a title and a secret.');
      return;
    }
    const fields = {
      title,
      category: val(container, '#secCategory').trim() || 'Other',
      username: val(container, '#secUsername').trim(),
      secret,
      url: val(container, '#secUrl').trim(),
      notes: val(container, '#secNotes').trim(),
      updatedAt: Date.now(),
    };
    if (editingId) {
      const id = editingId;
      store.update((dd) => {
        const item = dd.secrets.find((x) => x.id === id);
        if (item) Object.assign(item, fields, { secretEnc: undefined });
      });
      ctx.toast('Secure item updated.');
    } else {
      store.update((dd) => {
        dd.secrets.push({ id: newId(), ...fields });
      });
      ctx.toast('Secure item saved (encrypted).');
    }
    editingId = null;
    formSecretVisible = false;
  });
}