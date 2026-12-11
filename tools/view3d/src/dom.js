// DOM references and the small helpers that write to them (screen-reader announcements, loading / error messages).
/* global __BUILD__ */
export const $ = (id) => document.getElementById(id);
export const el = {
  canvas: $("view"), stage: $("stage"), loading: $("loading"), loadBar: $("loadBar"), loadText: $("loadText"),
  pickBox: $("pickBox"), pickText: $("pickText"), pickFile: $("pickFile"), badge: $("regBadge"), title: $("noteTitle"),
  meta: $("noteMeta"), altBtn: $("altBtn"), prevBtn: $("prevBtn"), nextBtn: $("nextBtn"), chips: $("fingerChips"),
  linked: $("linkedText"), picker: $("notePicker"), back: $("backLink"), live: $("live"), build: $("buildInfo"),
};
el.build.textContent = __BUILD__;

export function announce(text) {
  el.live.textContent = "";
  requestAnimationFrame(() => { el.live.textContent = text; });
}

export function fatal(msg) {
  el.loading.hidden = false;
  el.loadText.textContent = msg;
  el.loadBar.parentElement.hidden = true;
}
export function showPicker(reason) {
  el.loadBar.parentElement.hidden = true;
  el.loadText.textContent = reason;
  el.pickBox.hidden = false;
}
