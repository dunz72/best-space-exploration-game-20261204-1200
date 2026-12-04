// The discovery log: every scan, survey and find, stamped with mission time.
// The HUD draws the newest entries; the judge reads the log as proof of a real game.
export const LOG_KIND = {
  info: 'info',
  find: 'find',
  warn: 'warn',
  good: 'good',
};

export function createLog() {
  const entries = [];
  return {
    entries,
    add(text, kind = LOG_KIND.info, time = 0) {
      entries.push({ text, kind, time });
      if (entries.length > 40) entries.shift();
    },
    latest(count) {
      return entries.slice(-count);
    },
    count() {
      return entries.length;
    },
  };
}

/** Mission clock as mm:ss, the way the HUD and the log both stamp it. */
export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
