/* Getting a backup off the phone and back on. */
import { el, byId } from './dom.js';

/* phones get the share sheet (Files, Drive, a message to yourself) when they can share files; everything else downloads. False if the person backs out */
export async function save(text, name) {
  const f = new File([text], name, { type: 'application/json' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) {
    try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name == 'AbortError') return false; }
  }
  const a = el(document.body, 'a');
  a.href = URL.createObjectURL(f); a.download = name; a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return true;
}

/* the text of the chosen file. The input has to be on the page: iPhones can ignore one that isn't */
export function pick() {
  byId('pick')?.remove();
  const f = el(document.body, 'input');
  f.id = 'pick'; f.type = 'file'; f.accept = '.json,application/json,text/plain'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true');
  return new Promise(done => {
    f.onchange = async () => { const x = f.files[0]; done(x ? await x.text().catch(() => '') : null); f.remove(); };
    f.oncancel = () => { done(null); f.remove(); };
    f.click();
  });
}
export const NOT_OURS = 'That file isn’t a backup from this app. Nothing changed.';
