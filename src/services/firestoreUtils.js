export function toJsDate(value) {
  if (!value) return null;
  if (typeof value?.toDate === 'function') return value.toDate();
  if (value instanceof Date) return value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function sortByCreatedDesc(items = []) {
  return [...items].sort((a, b) => {
    const tA = toJsDate(a?.createdAt)?.getTime() ?? 0;
    const tB = toJsDate(b?.createdAt)?.getTime() ?? 0;
    return tB - tA;
  });
}

export function formatDateTime(value) {
  const d = toJsDate(value);
  if (!d) return 'Just now';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelativeTime(value) {
  const d = toJsDate(value);
  if (!d) return 'Just now';
  const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}
