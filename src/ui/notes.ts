import { esc, qs } from './dom';
import type { PanelCtx } from './panel';
import { newId, type Note } from '../lib/types';
import { relTime } from '../lib/time';

let selectedId: string | null = null;

export function selectNote(id: string): void {
  selectedId = id;
}
let saveFlash = '';

export function renderNotes(container: HTMLElement, ctx: PanelCtx): void {
  const { store } = ctx;
  const notes: Note[] = [...store.data.notes].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.updatedAt - a.updatedAt;
  });

  const selected = notes.find((n) => n.id === selectedId) ?? null;

  const listHtml =
    notes.length === 0
      ? '<p class="muted center">No notes yet. Jot something down — it is encrypted at rest when the vault is on, and never uploaded.</p>'
      : notes
          .map((n) => {
            const active = selected && selected.id === n.id;
            const snippet = n.body.replace(/\s+/g, ' ').trim().slice(0, 90);
            return (
              '<button type="button" class="note-card' + (active ? ' active' : '') + '" data-note="' + n.id + '">' +
              '<span class="note-card-title">' + (n.pinned ? '◆ ' : '') + esc(n.title || 'Untitled') + '</span>' +
              '<span class="note-snippet">' + esc(snippet || 'Empty note') + '</span>' +
              '<span class="muted small">' + relTime(n.updatedAt) + '</span></button>'
            );
          })
          .join('');

  const editorHtml = selected
    ? '<div class="note-editor">' +
      '<input id="noteTitle" type="text" value="' + esc(selected.title) + '" placeholder="Note title" maxlength="120" aria-label="Note title">' +
      '<textarea id="noteBody" rows="9" placeholder="Write here… autosaves locally as you type." aria-label="Note body">' + esc(selected.body) + '</textarea>' +
      '<div class="row gap wrap"><span class="muted small" id="noteMeta">' + saveFlash +
      ' · ' + selected.body.trim().split(/\s+/).filter(Boolean).length + ' words</span>' +
      '<span class="grow"></span>' +
      '<button type="button" class="btn btn-small" id="notePinBtn">' + (selected.pinned ? 'Unpin' : 'Pin') + '</button>' +
      '<button type="button" class="btn btn-small danger" id="noteDeleteBtn">Delete</button></div></div>'
    : '<div class="note-editor empty"><p class="muted">Select a note, or create a new one.</p></div>';

  container.innerHTML =
    '<section class="card"><div class="card-head"><h3>Notes</h3>' +
    '<button type="button" class="btn btn-primary btn-small" id="newNoteBtn">+ New note</button></div>' +
    '<div class="notes-layout"><div class="note-list">' + listHtml + '</div>' + editorHtml + '</div>' +
    '<p class="muted small">Autosave is silent — typing won’t lose your place. Notes are stored only on this device' +
    (store.data.vault ? ' (encrypted while the vault is on)' : '') + '.</p></section>';

  qs<HTMLButtonElement>(container, '#newNoteBtn')?.addEventListener('click', () => {
    const note: Note = { id: newId(), title: '', body: '', pinned: false, updatedAt: Date.now() };
    store.update((dd) => {
      dd.notes.unshift(note);
    });
    selectedId = note.id;
    saveFlash = 'Created just now';
    // Re-render now that selection changed (update above already re-rendered once).
    ctx.rerender();
    qs<HTMLInputElement>(container, '#noteTitle')?.focus();
  });

  container.querySelectorAll<HTMLButtonElement>('[data-note]').forEach((b) => {
    b.addEventListener('click', () => {
      selectedId = b.dataset.note ?? null;
      saveFlash = '';
      ctx.rerender();
    });
  });

  if (selected) {
    const titleEl = qs<HTMLInputElement>(container, '#noteTitle');
    const bodyEl = qs<HTMLTextAreaElement>(container, '#noteBody');
    const metaEl = qs(container, '#noteMeta');

    titleEl?.addEventListener('input', () => {
      const v = titleEl.value;
      store.updateSilent((dd) => {
        const n = dd.notes.find((x) => x.id === selected.id);
        if (n) {
          n.title = v;
          n.updatedAt = Date.now();
        }
      });
      saveFlash = 'Saved locally';
      if (metaEl) metaEl.textContent = 'Saved locally · ' + (bodyEl?.value.trim().split(/\s+/).filter(Boolean).length ?? 0) + ' words';
    });

    bodyEl?.addEventListener('input', () => {
      const v = bodyEl.value;
      store.updateSilent((dd) => {
        const n = dd.notes.find((x) => x.id === selected.id);
        if (n) {
          n.body = v;
          n.updatedAt = Date.now();
        }
      });
      saveFlash = 'Saved locally';
      if (metaEl) metaEl.textContent = 'Saved locally · ' + v.trim().split(/\s+/).filter(Boolean).length + ' words';
    });

    qs<HTMLButtonElement>(container, '#notePinBtn')?.addEventListener('click', () => {
      store.update((dd) => {
        const n = dd.notes.find((x) => x.id === selected.id);
        if (n) n.pinned = !n.pinned;
      });
    });

    qs<HTMLButtonElement>(container, '#noteDeleteBtn')?.addEventListener('click', () => {
      const id = selected.id;
      store.update((dd) => {
        dd.notes = dd.notes.filter((x) => x.id !== id);
      });
      selectedId = null;
      saveFlash = '';
      ctx.toast('Note deleted.');
    });

  }
}