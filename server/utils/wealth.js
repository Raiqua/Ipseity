const round2 = (n) => Math.round(n * 100) / 100;

// The last `count` months ending with today's month, e.g. ['2026-01', ..., '2026-12']
export function lastMonths(today, count = 12) {
  const d = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
  const months = [];
  for (let i = 0; i < count; i++) {
    months.unshift(d.toISOString().slice(0, 7));
    d.setUTCMonth(d.getUTCMonth() - 1);
  }
  return months;
}

// net: { '2026-11': 1500 }  = income minus expenses logged in that month
// holdings: [{ kind: 'investment' | 'asset', amount, month: '2026-10' }]
export function buildWealth(net, holdings, today) {
  const thisMonth = today.slice(0, 7);
  const sum = (list) => list.reduce((s, n) => s + n, 0);
  const savingsUpTo = (m) => sum(Object.entries(net).filter(([k]) => k <= m).map(([, v]) => v));
  const holdingsUpTo = (m) => sum(holdings.filter((h) => h.month <= m).map((h) => h.amount));

  const history = lastMonths(today).map((m) => ({
    month: m,
    netWorth: round2(savingsUpTo(m) + holdingsUpTo(m)),
  }));

  const savings = round2(savingsUpTo(thisMonth));
  const investments = round2(sum(holdings.filter((h) => h.kind === 'investment').map((h) => h.amount)));
  const assets = round2(sum(holdings.filter((h) => h.kind === 'asset').map((h) => h.amount)));
  return { totals: { savings, investments, assets, netWorth: round2(savings + investments + assets) }, history };
}