/**
 * "Your day" track on the Dashboard.
 *
 * The track follows the employee's shift (night shifts cross midnight) with one
 * hour of padding on each side. Without a shift it falls back to 08:00-20:00.
 * If the punch-in or the current time falls outside that window, the window
 * grows to include it, so the needle is never pinned to an edge by mistake.
 */

const HOUR_MS = 60 * 60 * 1000;
const DEFAULT_START = '08:00';
const DEFAULT_END = '20:00';
const PADDING_HOURS = 1;
const LABEL_COUNT = 7;
const MIN_LABEL_GAP_PCT = 11;

const parseHm = (value) => {
  const match = /^(\d{1,2}):(\d{2})/.exec(String(value || '').trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return { hours, minutes };
};

const atTime = (base, hm) => {
  const date = new Date(base);
  date.setHours(hm.hours, hm.minutes, 0, 0);
  return date.getTime();
};

const formatHour = (ms) => {
  const date = new Date(ms);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};

/**
 * @param {object} params
 * @param {{startTime?: string, endTime?: string}|null} params.shift
 * @param {string|Date|null} params.punchIn
 * @param {Date} params.now
 * @returns {{ startMs: number, endMs: number, percent: number, labels: Array<{pct: number, text: string}> }}
 */
export const buildDayTimeline = ({ shift = null, punchIn = null, now = new Date() } = {}) => {
  const startHm = parseHm(shift?.startTime) || parseHm(DEFAULT_START);
  const endHm = parseHm(shift?.endTime) || parseHm(DEFAULT_END);
  const anchor = punchIn ? new Date(punchIn) : new Date(now);
  const crossesMidnight =
    endHm.hours * 60 + endHm.minutes <= startHm.hours * 60 + startHm.minutes;

  let startMs = atTime(anchor, startHm);
  let endMs = atTime(anchor, endHm);
  if (crossesMidnight) {
    // Early-morning part of a night shift belongs to the shift that began yesterday.
    if (anchor.getTime() < endMs) startMs -= 24 * HOUR_MS;
    else endMs += 24 * HOUR_MS;
  }

  startMs -= PADDING_HOURS * HOUR_MS;
  endMs += PADDING_HOURS * HOUR_MS;

  const punchMs = punchIn ? new Date(punchIn).getTime() : null;
  const nowMs = new Date(now).getTime();
  if (punchMs !== null && Number.isFinite(punchMs)) {
    startMs = Math.min(startMs, Math.floor(punchMs / HOUR_MS) * HOUR_MS);
    endMs = Math.max(endMs, Math.ceil(nowMs / HOUR_MS) * HOUR_MS);
  }

  const span = Math.max(HOUR_MS, endMs - startMs);
  const clampedNow = Math.min(Math.max(nowMs, punchMs ?? nowMs), startMs + span);
  const percent = Math.min(100, Math.max(0, ((clampedNow - startMs) / span) * 100));

  const labels = Array.from({ length: LABEL_COUNT }, (_, index) => {
    const pct = (index / (LABEL_COUNT - 1)) * 100;
    const raw = startMs + (span * index) / (LABEL_COUNT - 1);
    // Round inner labels to the nearest half hour so they read cleanly.
    const ms = index === 0 || index === LABEL_COUNT - 1 ? raw : Math.round(raw / (HOUR_MS / 2)) * (HOUR_MS / 2);
    return { pct: ((ms - startMs) / span) * 100 || pct, text: formatHour(ms) };
  });

  // Drop labels that would sit on top of each other (e.g. "07:0009:30"
  // when the window grows around an early punch-in). The last label wins.
  const spaced = [];
  labels.forEach((label) => {
    const prev = spaced[spaced.length - 1];
    if (prev && label.pct - prev.pct < MIN_LABEL_GAP_PCT) {
      if (label.pct >= 100) spaced[spaced.length - 1] = label;
      return;
    }
    if (prev && prev.text === label.text) return;
    spaced.push(label);
  });

  return { startMs, endMs: startMs + span, percent, labels: spaced };
};

export default buildDayTimeline;
