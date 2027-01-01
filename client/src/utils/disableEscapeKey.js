// Team decision: Escape only leaves full screen (the browser does that itself
// and a page cannot prevent it). It must not do anything else, so its default
// action, such as closing a dialog, is cancelled for the whole application.
function cancelEscape(event) {
  if (event.key === "Escape") event.preventDefault();
}

export function disableEscapeKey() {
  window.addEventListener("keydown", cancelEscape, true);
  return () => window.removeEventListener("keydown", cancelEscape, true);
}
