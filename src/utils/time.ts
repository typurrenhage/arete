export function timeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

// Returns Date object for the next Wednesday at 7pm local time.
// If today is Wednesday and it's before 7pm, returns today at 7pm.
export function nextWednesday7PM(): Date {
  const now = new Date();
  const day = now.getDay(); // 0=Sun, 3=Wed
  let daysUntil = (3 - day + 7) % 7;
  if (daysUntil === 0 && now.getHours() >= 19) daysUntil = 7;
  const target = new Date(now);
  target.setDate(now.getDate() + daysUntil);
  target.setHours(19, 0, 0, 0);
  return target;
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
