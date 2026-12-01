/**
 * Generates deterministic-safe unique identifiers and human-readable submission references.
 */
export function createUniqueId(prefix = 'cb'): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${random}`;
}

export function createSubmissionReference(sessionId: string): string {
  const suffix = sessionId
    .slice(-6)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, 'X');
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `CB-${stamp}-${suffix}`;
}
