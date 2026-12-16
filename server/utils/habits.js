
const addDays = (dateStr, n) => {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};


export function periodKey(frequency, dateStr) {
  if (frequency === 'monthly') return dateStr.slice(0, 7);
  if (frequency === 'weekly') {
    const weekday = (new Date(`${dateStr}T00:00:00Z`).getUTCDay() + 6) % 7; // Mon = 0
    return addDays(dateStr, -weekday);
  }
  return dateStr;
}

function previousKey(frequency, key) {
  if (frequency === 'monthly') {
    const d = new Date(`${key}-01T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - 1);
    return d.toISOString().slice(0, 7);
  }
  return addDays(key, frequency === 'weekly' ? -7 : -1);
}

// Consecutive finished periods. The streak stays alive if the current period isn't done yet.
export function currentStreak(frequency, completions, todayStr) {
  const done = new Set(completions.map((d) => periodKey(frequency, d)));
  let key = periodKey(frequency, todayStr);
  if (!done.has(key)) key = previousKey(frequency, key);
  let streak = 0;
  while (done.has(key)) {
    streak++;
    key = previousKey(frequency, key);
  }
  return streak;
}