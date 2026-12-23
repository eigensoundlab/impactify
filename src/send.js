// SPDX-License-Identifier: Apache-2.0
/**
 * Send to SFX Workbench: opens (or reuses) a window named "sfxworkbench" on the same site and posts WAV files to it, as the
 * Ballistic Foley Lab does. The message is described in SFX Workbench's src/app/sendlink.js; change it only together:
 *   { type: 'sfxworkbench:import', v: 1, id, from, group, files: [{ name, bytes, role: 'mix' | 'stem' }] }
 * SFX Workbench answers 'sfxworkbench:ready' once it has loaded, and 'sfxworkbench:imported' when the files are in.
 */
export const MAX_FILES = 32;

/** The message for some files. group: the library group they go into. */
export function importMessage(files, group, now = Date.now()) {
  if (!files.length || files.length > MAX_FILES) throw new Error(`SFX Workbench takes 1 to ${MAX_FILES} files at a time.`);
  const id = `impactify-${files[0].name}`.replace(/[^\w.-]+/g, '-').slice(0, 120) + '-' + now.toString(36);
  return { type: 'sfxworkbench:import', v: 1, id, from: 'Impactify', group: String(group || 'Impactify').slice(0, 60), files: files.map(f => ({ name: f.name, bytes: f.bytes, role: f.role === 'stem' ? 'stem' : 'mix' })) };
}
/** Where SFX Workbench lives on this site, or null (offline file, other hosts). ?workbench=/path/ names another copy, same site only. */
export function workbenchUrl(href) {
  try {
    const here = new URL(href), q = here.searchParams.get('workbench'); if (!/^https?:$/.test(here.protocol)) return null;
    if (q) { const u = new URL(q, here); return u.origin === here.origin ? u.href : null; }
    return /\.github\.io$/.test(here.hostname) ? here.origin + '/SFXWorkbench/' : null;
  } catch { return null; }
}

/** The page side. say(text, isError) reports progress. */
export function workbenchLink(say) {
  const url = workbenchUrl(location.href); let win = null, ready = false, wait = null, timer = 0;
  const post = () => { try { win.postMessage(wait.message, location.origin); } catch { /* sent again when it reports ready */ } };
  addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data) return;
    if (e.data.type === 'sfxworkbench:ready') { if (e.source) win = e.source; ready = true; if (wait) post(); }
    else if (e.data.type === 'sfxworkbench:imported' && wait && e.data.id === wait.message.id) { clearTimeout(timer); say(`Sent ${wait.what}. In SFX Workbench's library under ${wait.message.group}.`); wait = null; }
  });
  return {
    url,
    /** Call inside a click, or the browser blocks the window. what: the words for the messages. */
    send(files, group, what) {
      const message = importMessage(files, group);
      if (!win || win.closed) {
        win = window.open('', 'sfxworkbench'); if (!win) { say('The browser blocked the new window. Allow pop-ups for this site, then send again.', true); return; }
        let fresh = false; try { fresh = win.location.href === 'about:blank'; } catch { /* elsewhere */ }
        if (fresh) win.location.href = url; ready = !fresh;
      }
      try { win.focus(); } catch { /* up to the browser */ }
      wait = { message, what }; if (ready) post(); say(`Sending ${what} to SFX Workbench…`);
      clearTimeout(timer); timer = setTimeout(() => { if (wait && wait.message === message) { wait = null; say('SFX Workbench did not answer. Reload it, then send again.', true); } }, 30000);
    },
  };
}
