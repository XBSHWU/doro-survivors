// Take the save along as a file: browsers forget it when their data is cleared.
import { cleanSave } from './save.js';
import { dayKey } from './modes.js';

const GAME = 'doro-survivors';
const MAX_BYTES = 12 * 1024 * 1024; // a custom avatar can make it large

export function offerDownload(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

export function downloadBackup(save) {
  const content = JSON.stringify({ game: GAME, savedOn: dayKey(), save });
  offerDownload(new Blob([content], { type: 'application/json' }), `doro-save-${dayKey()}.json`);
}

/** { savedOn, save } from a backup file, or null when it is something else */
export async function readBackup(file) {
  if (!file || file.size > MAX_BYTES) return null;
  try {
    const content = JSON.parse(await file.text());
    if (content?.game !== GAME || !content.save || typeof content.save !== 'object') return null;
    const savedOn = /^\d{4}-\d\d-\d\d$/.test(content.savedOn) ? content.savedOn : '?';
    return { savedOn, save: cleanSave(content.save) };
  } catch (_) {
    return null;
  }
}
