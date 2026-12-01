/** Browser-safe check for Lovable editor previews and local dev. Selects behaviour only; never authorises anyone. */
const SUFFIXES = ['.lovable.app', '.gpt-eng.com', '.gptengineer.run'];

export function isPreviewHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1') return true;
  if (host.endsWith('.lovableproject.com') || host.endsWith('.lovableproject-dev.com')) return true;
  const suffix = SUFFIXES.find(s => host.endsWith(s));
  if (!suffix) return false;
  const labels = host.slice(0, -suffix.length).split('.');
  const first = labels[0] ?? '';
  if (labels.length <= 2 && /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(first)) return true;
  if (labels.length === 2 && /^live--[0-9a-f-]{36}(?:-thr_[a-z0-9]+)?$/.test(first)) return true;
  if (labels.length === 1 && /^project--[0-9a-f-]{36}-dev$/.test(first)) return true;
  return false;
}

export function inPreview(): boolean {
  return typeof window !== 'undefined' && isPreviewHost(window.location.hostname);
}
