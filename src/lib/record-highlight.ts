/**
 * After a record is created, its card on the main page is scrolled into view and briefly outlined.
 * Cards are found by the record's title, which survives the id change when the server saves it.
 */
import type { RecordKind } from '@/content/platform';

/** Fired by a field's "?" so the form guide steps aside. */
export const FIELD_HELP_EVENT = 'foresite:field-help';
export const RECORD_CREATED_EVENT = 'foresite:record-created';
export const RECORD_VIEW_EVENT = 'foresite:record-view';
export type RecordSignal = { kind: RecordKind; title: string };

export function announceCreated(kind: RecordKind, title: string) {
  window.dispatchEvent(new CustomEvent<RecordSignal>(RECORD_CREATED_EVENT, { detail: { kind, title } }));
}
export function viewRecord(kind: RecordKind, title: string) {
  window.dispatchEvent(new CustomEvent<RecordSignal>(RECORD_VIEW_EVENT, { detail: { kind, title } }));
}

export function findRecordElement(title: string, root: ParentNode = document): HTMLElement | null {
  const quoted = JSON.stringify(title);
  const matches = Array.from(root.querySelectorAll<HTMLElement>(`main [data-record-title=${quoted}], main [aria-label=${JSON.stringify(`Open ${title}`)}]`));
  const visible = matches.find(element => element.offsetParent !== null);
  if (!visible) return null;
  return visible.closest<HTMLElement>('li, tr, a, [role="button"]') ?? visible;
}

/** Looks for the card for up to three seconds (the page may still be drawing), then outlines it. */
export function highlightRecord(title: string): () => void {
  let frame = 0; let timer = 0;
  const started = performance.now();
  const look = () => {
    const element = findRecordElement(title);
    if (element) {
      element.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      element.classList.add('record-new');
      timer = window.setTimeout(() => element.classList.remove('record-new'), 2600);
      return;
    }
    if (performance.now() - started < 3000) frame = requestAnimationFrame(look);
  };
  frame = requestAnimationFrame(look);
  return () => { cancelAnimationFrame(frame); window.clearTimeout(timer); };
}
