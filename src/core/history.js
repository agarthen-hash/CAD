// history.js – Undo/Redo-Stapel.
//
// Ein Eintrag ist eine abgeschlossene Transaktion: { label, ops }.
// Jede Operation in ops kennt apply(store) und revert(store). Undo nimmt
// die Operationen rückwärts zurück, Redo führt sie vorwärts erneut aus.
// Der Stapel weiß nichts über Punkte oder Linien – das macht ihn
// unabhängig testbar und später auch für andere Dinge nutzbar.

export const DEFAULT_HISTORY_LIMIT = 200;

export class History {
  /** @param {number} [limit] maximale Zahl an Undo-Schritten */
  constructor(limit = DEFAULT_HISTORY_LIMIT) {
    this.limit = limit;
    this.undoStack = [];
    this.redoStack = [];
  }

  /** Legt eine neue, bereits ausgeführte Transaktion ab. Redo verfällt. */
  push(entry) {
    this.undoStack.push(entry);
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack.length = 0;
  }

  canUndo() { return this.undoStack.length > 0; }
  canRedo() { return this.redoStack.length > 0; }

  /** Bezeichnung des nächsten Undo-/Redo-Schritts (für Tooltips). */
  peekUndoLabel() { return this.undoStack.at(-1)?.label ?? null; }
  peekRedoLabel() { return this.redoStack.at(-1)?.label ?? null; }

  /**
   * Macht den letzten Schritt rückgängig.
   * @param {object} store das Objekt, auf dem die Operationen arbeiten
   * @returns {object|null} der rückgängig gemachte Eintrag
   */
  undo(store) {
    const entry = this.undoStack.pop();
    if (!entry) return null;
    for (let i = entry.ops.length - 1; i >= 0; i--) entry.ops[i].revert(store);
    this.redoStack.push(entry);
    return entry;
  }

  /** Stellt den zuletzt rückgängig gemachten Schritt wieder her. */
  redo(store) {
    const entry = this.redoStack.pop();
    if (!entry) return null;
    for (const op of entry.ops) op.apply(store);
    this.undoStack.push(entry);
    return entry;
  }

  clear() {
    this.undoStack.length = 0;
    this.redoStack.length = 0;
  }
}
