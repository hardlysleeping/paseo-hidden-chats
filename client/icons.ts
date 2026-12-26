import type { HiddenView } from "../shared/hidden";

function svg(paths: string): string {
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    `stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`
  );
}

const EYE_OPEN = '<path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="3"/>';
const SLASH = '<path d="M4 20 20 4"/>';
const EYE_ONLY =
  '<path d="M2 12s3.6-6 10-6c2 0 3.7.6 5.1 1.4M22 12s-3.6 6-10 6c-2 0-3.7-.6-5.1-1.4"/>';

/** The slash means the thing itself is put away: no hidden = eye crossed out; mixed = open eye; hidden only = half eye crossed. */
export const EYE_SVG: Record<HiddenView, string> = {
  hidden: svg(EYE_OPEN + SLASH),
  revealed: svg(EYE_OPEN),
  only: svg(EYE_ONLY + SLASH),
};

export const LOCK_CLOSED_SVG = svg(
  '<rect x="5" y="10" width="14" height="11" rx="1"/><path d="M7 10V7a5 5 0 0 1 10 0v3"/>',
);
export const LOCK_OPEN_SVG = svg(
  '<rect x="5" y="10" width="14" height="11" rx="1"/><path d="M7 10V7a5 5 0 0 1 9.4-2.4"/>',
);
