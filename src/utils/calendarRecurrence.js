export function toYMD(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayYMD() {
  return toYMD(new Date());
}

export function parseYMD(str) {
  if (!str || typeof str !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str.trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function extractItemDate(item) {
  if (!item) return null;
  for (const cand of [item.eventDate, item.date, item.startDate]) {
    if (typeof cand === 'string' && /^\d{4}-\d{2}-\d{2}/.test(cand.trim())) {
      return cand.trim().slice(0, 10);
    }
  }
  if (item.createdAt?.toDate) {
    try { return toYMD(item.createdAt.toDate()); } catch { /* ignore */ }
  }
  if (item.createdAt?.seconds) {
    return toYMD(new Date(item.createdAt.seconds * 1000));
  }
  return null;
}

export function getItemTimestampMs(item) {
  if (!item) return 0;
  for (const ts of [item.updatedAt, item.createdAt]) {
    if (ts?.toMillis) return ts.toMillis();
    if (ts?.seconds) return ts.seconds * 1000;
    if (typeof ts === 'number') return ts;
  }
  const d = parseYMD(item.date || item.eventDate);
  return d ? d.getTime() : 0;
}

const WEEKDAY_MAP = {
  weekly_sunday: 0,
  weekly_monday: 1,
  weekly_tuesday: 2,
  weekly_wednesday: 3,
  weekly_thursday: 4,
  weekly_friday: 5,
  weekly_sabbath: 6,
};

export function doesOccurOnDate(item, targetYMD) {
  const startYMD = extractItemDate(item);
  if (!startYMD || !targetYMD) return false;
  const rec = (item.recurrence || 'none').toLowerCase();
  const endYMD = typeof item.endDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(item.endDate)
    ? item.endDate.slice(0, 10)
    : null;
  const untilYMD = typeof item.repeatUntil === 'string' && /^\d{4}-\d{2}-\d{2}/.test(item.repeatUntil)
    ? item.repeatUntil.slice(0, 10)
    : null;

  if (targetYMD < startYMD) return false;
  if (untilYMD && targetYMD > untilYMD) return false;

  if (rec === 'none' || !rec) {
    if (endYMD && endYMD >= startYMD) {
      return targetYMD >= startDateSafe(startYMD) && targetYMD <= endYMD;
    }
    return targetYMD === startYMD;
  }

  const base = parseYMD(startYMD);
  const target = parseYMD(targetYMD);
  if (!base || !target) return false;

  const targetDow = target.getDay();
  const diffDays = Math.round((target.getTime() - base.getTime()) / 86400000);

  if (rec === 'daily') return true;
  if (rec === 'weekdays') return targetDow >= 1 && targetDow <= 5;
  if (rec === 'weekends') return targetDow === 0 || targetDow === 6;
  if (rec === 'weekly' || rec === 'weekly_same') return targetDow === base.getDay();
  if (rec in WEEKDAY_MAP) return targetDow === WEEKDAY_MAP[rec];
  if (rec === 'biweekly') return diffDays >= 0 && diffDays % 14 === 0;
  if (rec === 'monthly_date' || rec === 'monthly') return target.getDate() === base.getDate();

  if (rec === 'monthly_last_day') {
    const nextDay = new Date(target.getFullYear(), target.getMonth(), target.getDate() + 1);
    return nextDay.getDate() === 1;
  }
  if (rec === 'monthly_first_sunday') return targetDow === 0 && target.getDate() <= 7;
  if (rec === 'monthly_first_sabbath') return targetDow === 6 && target.getDate() <= 7;
  if (rec === 'monthly_second_sabbath') return targetDow === 6 && target.getDate() > 7 && target.getDate() <= 14;
  if (rec === 'monthly_third_sabbath') return targetDow === 6 && target.getDate() > 14 && target.getDate() <= 21;
  if (rec === 'monthly_last_sabbath') {
    const inWeek = new Date(target.getFullYear(), target.getMonth(), target.getDate() + 7);
    return targetDow === 6 && inWeek.getMonth() !== target.getMonth();
  }
  if (rec === 'annual_date' || rec === 'yearly') {
    return target.getMonth() === base.getMonth() && target.getDate() === base.getDate();
  }

  return targetYMD === startYMD;
}

function startDateSafe(s) {
  return s;
}

export function doesOccurInRange(item, fromYMD, toYMD) {
  const startYMD = extractItemDate(item);
  if (!startYMD) return false;
  const rec = (item.recurrence || 'none').toLowerCase();
  if (rec === 'none' || !rec) {
    const endYMD = typeof item.endDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(item.endDate)
      ? item.endDate.slice(0, 10)
      : startYMD;
    return endYMD >= fromYMD && startYMD <= toYMD;
  }
  const fromD = parseYMD(fromYMD);
  const toD = parseYMD(toYMD);
  if (!fromD || !toD || fromD > toD) return false;
  const cursor = new Date(Math.max(fromD.getTime(), (parseYMD(startYMD) || fromD).getTime()));
  let guard = 0;
  while (cursor <= toD && guard < 400) {
    if (doesOccurOnDate(item, toYMD(cursor))) return true;
    cursor.setDate(cursor.getDate() + 1);
    guard += 1;
  }
  return false;
}

export function getNextOccurrenceYMD(item, fromYMD = getTodayYMD()) {
  const startYMD = extractItemDate(item);
  if (!startYMD) return null;
  const rec = (item.recurrence || 'none').toLowerCase();
  if (rec === 'none' || !rec) return startYMD;
  const start = parseYMD(startYMD);
  const from = parseYMD(fromYMD);
  if (!start || !from) return startYMD;
  const cursor = new Date(Math.max(start.getTime(), from.getTime()));
  for (let i = 0; i < 370; i += 1) {
    const ymd = toYMD(cursor);
    if (doesOccurOnDate(item, ymd)) return ymd;
    cursor.setDate(cursor.getDate() + 1);
  }
  return startYMD;
}

export function formatHumanDate(ymd, isTelugu = false) {
  const d = parseYMD(ymd);
  if (!d) return ymd || '';
  return d.toLocaleDateString(isTelugu ? 'te-IN' : 'en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getRelativeDayBadge(ymd) {
  const today = getTodayYMD();
  if (!ymd) return null;
  if (ymd === today) return { label: 'Today', tone: 'bg-emerald-100 text-emerald-800 border-emerald-300' };
  const d = parseYMD(ymd);
  const t = parseYMD(today);
  if (!d || !t) return null;
  const diff = Math.round((d.getTime() - t.getTime()) / 86400000);
  if (diff === 1) return { label: 'Tomorrow', tone: 'bg-amber-100 text-amber-900 border-amber-300' };
  if (diff > 1 && diff <= 14) return { label: `In ${diff} days`, tone: 'bg-blue-50 text-blue-700 border-blue-200' };
  if (diff < 0) return { label: 'Past', tone: 'bg-slate-100 text-slate-600 border-slate-200' };
  return null;
}

export function getWeekBounds(baseYMD = getTodayYMD()) {
  const d = parseYMD(baseYMD) || new Date();
  const sun = new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay());
  const sat = new Date(sun.getFullYear(), sun.getMonth(), sun.getDate() + 6);
  return { from: toYMD(sun), to: toYMD(sat) };
}

export function getMonthBounds(baseYMD = getTodayYMD()) {
  const d = parseYMD(baseYMD) || new Date();
  const first = new Date(d.getFullYear(), d.getMonth(), 1);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return { from: toYMD(first), to: toYMD(last) };
}

export function getYearBounds(baseYMD = getTodayYMD()) {
  const d = parseYMD(baseYMD) || new Date();
  return { from: `${d.getFullYear()}-01-01`, to: `${d.getFullYear()}-12-31` };
}
