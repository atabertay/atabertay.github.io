// Data loading and drawing for the income page. The data files are in turkiye-incomes/data/ and
// scripts/update_incomes.py refreshes them. Years and price bases follow the data.
(() => {
const dash = (() => {
  const base = document.currentScript ? new URL('.', document.currentScript.src).href : 'turkiye-incomes/';
  let updated = '';
  const files = {tuik: 'tuik_households', person: 'tuik_people', wid: 'wid_percentiles', deflators: 'deflators', match: 'country_match'};
  const state = {source: 'tuik', view: 'share', year: 'latest', base: 'prev', fit: true};
  const rows = {}, calcs = {}, cache = {}, draws = {}, after = [], made = new WeakMap();
  const data = (id) => {
    if (id in rows) return {status: 'ok', data: rows[id]};
    if (!(id in calcs)) return {status: 'missing', data: null};
    if (!(id in cache)) cache[id] = {status: 'ok', data: calcs[id].fn(...calcs[id].inputs.map((i) => data(i).data))};
    return cache[id];
  };
  const run = () => {
    for (const k of Object.keys(cache)) if (!/^real_/.test(k)) delete cache[k];
    after.forEach((f) => f());
    for (const [n, f] of Object.entries(draws)) document.querySelectorAll(`.iv [data-draw="${n}"]`).forEach((el) => {
      if (el.closest('[hidden]')) return;
      if (typeof f === 'function') return f(el);
      if (!made.has(el)) { el.replaceChildren(); made.set(el, f.mount(el)); }
      f.update(el, made.get(el));
    });
  };
  const start = async () => {
    try {
      await Promise.all(Object.entries(files).map(async ([id, f]) => { const r = await fetch(`${base}data/${f}.csv`, {cache: 'no-cache'}); if (!r.ok) throw new Error(f); rows[id] = d3.csvParse(await r.text()); }));
      const u = await fetch(`${base}data/updated.txt`, {cache: 'no-cache'});
      if (u.ok) updated = (await u.text()).trim();
      run();
      let w = 0;
      const ro = new ResizeObserver(([e]) => { if (Math.abs(e.contentRect.width - w) > 1) { w = e.contentRect.width; run(); } });
      document.querySelectorAll('.iv').forEach((el) => ro.observe(el));
    } catch (e) { console.error(e); document.querySelectorAll('.iv').forEach((el) => { el.innerHTML = '<p class="iv-fail">The data did not load. Please refresh the page.</p>'; }); }
  };
  return {params: () => ({...state}), setParams: (o) => { Object.assign(state, o); run(); }, calc: (id, c) => { calcs[id] = c; }, data, draw: (n, f) => { draws[n] = f; }, onData: (f) => { after.push(f); }, updated: () => updated, start};
})();

const fromTuik = (rows, deflators) => {
  const by = new Map(deflators.map((d) => [+d.income_year, {tr: +d.cpi_turkiye_2010, us: +d.cpi_us_2010, fx: +d.try_per_usd}]));
  const last = by.get(Math.max(...by.keys()));
  return rows.map((r) => {
    const d = by.get(+r.income_year), toTl = last.tr / d.tr, toUsd = last.us / d.us / d.fx;
    return {year: +r.income_year, group: +r.vigintile, share: +r.share_pct, tl: r.mean_tl * toTl, usd: r.mean_tl * toUsd,
      average_tl: r.mean_all_tl * toTl, average_usd: r.mean_all_tl * toUsd, median_tl: r.median_all_tl * toTl, median_usd: r.median_all_tl * toUsd};
  });
};
dash.calc('real_tuik', {
  title: 'TÜİK real income by household group',
  description: 'Share of income, and average and median household income in TL and US dollars at latest-year prices, for each 5% of households.',
  inputs: ['tuik', 'deflators'],
  fn: fromTuik,
});
dash.calc('real_person', {
  title: 'TÜİK real income by group of people',
  description: 'Share of income, and average and median equivalised income per person in TL and US dollars at latest-year prices, for each 5% of people.',
  inputs: ['person', 'deflators'],
  fn: fromTuik,
});
dash.calc('real_wid', {
  title: 'WID real income by group',
  description: 'Five single percentiles averaged into each 5% group: share of income, and average income per adult in TL and US dollars at latest-year prices.',
  inputs: ['wid', 'deflators'],
  fn: (wid, deflators) => {
    const by = new Map(deflators.map((d) => [+d.income_year, {tr: +d.cpi_turkiye_2010, us: +d.cpi_us_2010, fx: +d.try_per_usd}]));
    const last = by.get(Math.max(...by.keys())), cell = new Map(wid.map((r) => [r.year + '|' + r.percentile, +r.value]));
    const years = [...new Set(wid.map((r) => +r.year))].sort((a, b) => a - b);
    return years.flatMap((year) => {
      const d = by.get(year), index = cell.get(year + '|price_index'), all = cell.get(year + '|p0p100');
      const toTl = index * last.tr / d.tr, toUsd = index * last.us / d.us / d.fx;
      const mid = (cell.get(year + '|p49p50') + cell.get(year + '|p50p51')) / 2;
      return Array.from({length: 20}, (_, i) => {
        let mean = 0;
        for (let k = 5 * i; k < 5 * i + 5; k++) mean += cell.get(`${year}|p${k}p${k + 1}`) / 5;
        return {year, group: i + 1, share: 100 * mean / (20 * all), tl: mean * toTl, usd: mean * toUsd, average_tl: all * toTl, average_usd: all * toUsd, median_tl: mid * toTl, median_usd: mid * toUsd};
      });
    });
  },
});
dash.calc('real', {
  title: 'Selected source',
  description: 'The household, people or adult rows, whichever source is selected on the page.',
  inputs: ['real_tuik', 'real_person', 'real_wid'],
  fn: (households, people, adults) => ({person: people, wid: adults})[dash.params().source] ?? households,
});
dash.calc('middle', {
  title: 'Median and average by year',
  description: 'Median and average income in the selected source, in TL and US dollars at latest-year prices.',
  inputs: ['real'],
  fn: (real) => real.filter((r) => r.group === 1).map(({year, median_tl, median_usd, average_tl, average_usd}) => ({year, median_tl, median_usd, average_tl, average_usd})),
});
dash.calc('median', {
  title: 'Median in this comparison',
  description: 'Median income in the selected year, its change and the change in the average, and the median as a percentage of the average.',
  inputs: ['middle'],
  fn: (middle) => {
    const p = dash.params(), year = p.year === 'latest' ? Math.max(...middle.map((r) => r.year)) : +p.year, from = p.base === 'prev' ? year - 1 : +p.base, unit = p.view === 'usd' ? 'usd' : 'tl';
    const now = middle.find((r) => r.year === year), was = middle.find((r) => r.year === from), m = 'median_' + unit, a = 'average_' + unit;
    return now && was ? [{median: now[m], median_pct: 100 * (now[m] / was[m] - 1), average_pct: 100 * (now[a] / was[a] - 1), ratio: 100 * now[m] / now[a]}] : [];
  },
});
dash.calc('change', {
  title: 'Change by group',
  description: 'The selected measure for each 5% group in the two years compared, and the change between them.',
  inputs: ['real'],
  fn: (real) => {
    const p = dash.params(), year = p.year === 'latest' ? Math.max(...real.map((r) => r.year)) : +p.year, from = p.base === 'prev' ? year - 1 : +p.base;
    const pick = (y, g) => real.find((r) => r.year === y && r.group === g)?.[p.view];
    return Array.from({length: 20}, (_, i) => {
      const before = pick(from, i + 1), now = pick(year, i + 1);
      return {group: i + 1, before, now, change: now - before, pct: 100 * (now / before - 1)};
    });
  },
});
dash.calc('summary', {
  title: 'Summary of the comparison',
  description: 'For the selected source: the highest-income 5% share, average income (per household, person or adult) and the number of groups that gained.',
  inputs: ['real'],
  fn: (real) => {
    const p = dash.params(), year = p.year === 'latest' ? Math.max(...real.map((r) => r.year)) : +p.year, from = p.base === 'prev' ? year - 1 : +p.base;
    const at = (y) => real.filter((r) => r.year === y), now = at(year), was = at(from);
    if (!now.length || !was.length) return [];
    const top = (rows) => rows.find((r) => r.group === 20).share, key = p.view === 'usd' ? 'average_usd' : 'average_tl';
    return [{top_share: top(now), top_change: top(now) - top(was), average: now[0][key],
      average_pct: 100 * (now[0][key] / was[0][key] - 1),
      gained: now.filter((r) => r[p.view] - was.find((w) => w.group === r.group)[p.view] > 1e-9).length}];
  },
});

const lastYear = (source) => { const d = dash.data('real_' + (source === 'tuik' ? 'tuik' : source)); return d.status === 'ok' && d.data ? Math.max(...d.data.map((r) => r.year)) : 2025; };
const params = () => {
  const p = dash.params(), source = p.source in START ? p.source : 'tuik', year = p.year === 'latest' ? lastYear(source) : +p.year;
  return {source, view: p.view, year, base: p.base, from: p.base === 'prev' ? year - 1 : +p.base, fit: !!p.fit};
};
const START = {tuik: 2005, person: 2005, wid: 2002};
const minYear = (base, source = params().source) => base === 'prev' ? START[source] + 1 : Math.max(START[source], +base) + 1;
// Language: ?lang=tr in the address opens the page in Turkish; the choice is remembered in the browser.
const TITLES = {en: 'How has Türkiye’s income distribution changed?', tr: 'Türkiye’de gelir dağılımı nasıl değişti?'};
let lang = new URLSearchParams(location.search).get('lang');
if (!(lang in TITLES)) { try { lang = localStorage.getItem('incomes-lang'); } catch { lang = null; } }
if (!(lang in TITLES)) lang = 'en';
const TR = () => lang === 'tr';
const t = (en, tr) => TR() ? tr : en;
const num = (v, d = 0) => v.toLocaleString(TR() ? 'tr-TR' : 'en-US', {minimumFractionDigits: d, maximumFractionDigits: d});
const percent = (v, d) => TR() ? '%' + num(v, d) : num(v, d) + '%';
// One rule for rise, fall and no change, used by the headline, bars, labels and table.
const dir = (v) => v > 1e-9 ? 1 : v < -1e-9 ? -1 : 0;
const sign = (v, s) => ['−', '', '+'][dir(v) + 1] + s;
// TÜİK gives most shares to three decimals only from 2023 incomes on.
const places = () => { const p = params(); return p.source === 'wid' || Math.min(p.from, p.year) >= 2023 ? 3 : 2; };
const compact = (a) => a >= 999500 ? num(a / 1e6, 2) + t('M', ' mn') : num(a / 1e3, a >= 9999.5 ? 0 : 1) + t('K', ' bin');
const short = (view, v) => {
  const a = Math.abs(v);
  if (view === 'share') return dir(v) && +a.toFixed(places()) === 0 ? '≈0' : sign(v, num(a, places()));
  if (view === 'tl') return sign(v, compact(a));
  return sign(v, a >= 9999.5 ? num(a / 1e3, 1) + t('K', ' bin') : num(a));
};
const axis = (view, v) => {
  const a = Math.abs(v), s = v < 0 ? '−' : '', dec = (x) => +x.toFixed(2) === Math.round(x) ? 0 : +x.toFixed(2) === +x.toFixed(1) ? 1 : 2;
  return s + (a >= 1e6 ? num(a / 1e6, dec(a / 1e6)) + t('M', ' mn') : a >= 1e3 ? num(a / 1e3, dec(a / 1e3)) + t('K', ' bin') : num(a));
};
const level = (view, v) => view === 'share' ? percent(v, places()) : view === 'tl' ? num(v) + ' TL' : t('$' + num(v), num(v) + ' $');
const tiny = (v, s) => dir(v) > 0 ? t(`up <${s}`, `<${s} artış`) : t(`down <${s}`, `<${s} azalış`);
const full = (view, v) => view === 'share' ? (short(view, v) === '≈0' ? tiny(v, num(10 ** -places(), places())) : short(view, v)) : sign(v, level(view, Math.abs(v)));
const pct = (v) => dir(v) && Math.abs(v) < 0.05 ? tiny(v, percent(0.1, 1)) : sign(v, percent(Math.abs(v), 1));
const name = (g) => g === 1 ? t('Lowest-income 5%', 'En düşük gelirli %5') : g === 20 ? t('Highest-income 5%', 'En yüksek gelirli %5') : t(`Group ${g} of 20`, `20 grubun ${g}. grubu`);
const moved = (v) => {
  const n = percent(Math.abs(v), 1);
  if (Math.abs(v) < 0.05) return dir(v) ? t('almost unchanged', 'neredeyse değişmedi') : t('unchanged', 'değişmedi');
  return v > 0 ? t(`up ${n}`, `${n} arttı`) : t(`down ${n}`, `${n} azaldı`);
};
dash.draw('stamp', (el) => {
  const day = dash.updated(), last = (id) => Math.max(...dash.data(id).data.map((r) => r.year));
  const date = /^\d{4}-\d\d-\d\d$/.test(day) ? new Date(day + 'T12:00:00').toLocaleDateString(t('en-GB', 'tr-TR'), {day: 'numeric', month: 'long', year: 'numeric'}) : '—';
  el.textContent = t(`Data updated ${date}. Latest income year: TÜİK ${last('real_tuik')}, WID ${last('real_wid')}.`, `Veri güncellemesi: ${date}. Son gelir yılı: TÜİK ${last('real_tuik')}, WID ${last('real_wid')}.`);
});
const sum = () => { const s = dash.data('summary'); return s.status === 'ok' && s.data && s.data.length ? s.data[0] : null; };
const word = (n, f) => dash.draw(n, (el) => { const s = sum(); el.textContent = s ? f(s, params()) : '—'; });

word('topShare', (s) => percent(s.top_share, 2));
word('topMove', (s) => {
  const v = s.top_change, n = num(Math.abs(v), 2);
  if (Math.abs(v) < 0.005) return dir(v) ? t('almost unchanged', 'neredeyse değişmedi') : t('unchanged', 'değişmedi');
  return v > 0 ? t(`up ${n} points`, `${n} puan arttı`) : t(`down ${n} points`, `${n} puan azaldı`);
});
word('avg', (s, p) => level(p.view, s.average));
word('avgMove', (s) => moved(s.average_pct));
word('gained', (s) => String(s.gained));
// Turkish needs a different ending for each number: 13’ünün, 14’ünün, 16’sının.
const ENDS = ['', 'inin', 'sinin', 'ünün', 'ünün', 'inin', 'sının', 'sinin', 'inin', 'unun', 'unun', 'inin', 'sinin', 'ünün', 'ünün', 'inin', 'sının', 'sinin', 'inin', 'unun'];
word('gainedTr', (s, p) => {
  const n = s.gained, what = p.view === 'share' ? 'payı' : 'ortalama reel geliri';
  return n === 0 ? `Hiçbir gelir grubunun ${what} artmadı.` : n === 20 ? `20 gelir grubunun tamamının ${what} arttı.` : `20 gelir grubundan ${n}’${ENDS[n]} ${what} arttı.`;
});
const medianName = () => params().source === 'wid' ? t('Estimated median', 'Tahmini medyan') : t('Median', 'Medyan');
dash.draw('medianName', (el) => { el.textContent = medianName(); });
// Growth of the average between two years: nominal, consumer prices, real, and with WID's own price index.
const growth = (from, to) => {
  const {source} = params(), prices = (y) => +dash.data('deflators').data.find((r) => +r.income_year === y).cpi_turkiye_2010;
  const wid = (y, k) => +dash.data('wid').data.find((r) => +r.year === y && r.percentile === k).value;
  const mean = (y) => source === 'wid' ? wid(y, 'p0p100') * wid(y, 'price_index') : +dash.data(source).data.find((r) => +r.income_year === y).mean_all_tl;
  const up = (f) => 100 * (f(to) / f(from) - 1);
  return {nominal: () => up(mean), prices: () => up(prices), real: () => up((y) => mean(y) / prices(y)), own: () => up((y) => wid(y, 'p0p100')), widReal: () => up((y) => wid(y, 'p0p100') * wid(y, 'price_index') / prices(y))};
};
for (const [n, k] of [['nom23', 'nominal'], ['cpi23', 'prices'], ['real23', 'real'], ['own23', 'own']]) dash.draw(n, (el) => { el.textContent = percent(growth(2022, 2023)[k](), 1); });
for (const [n, k] of [['ownLong', 'own'], ['cpiLong', 'widReal']]) dash.draw(n, (el) => { el.textContent = percent(growth(2002, lastYear('wid'))[k](), 0); });
dash.draw('widLast', (el) => { el.textContent = lastYear('wid'); });
dash.draw('tableUnit', (el) => {
  const p = params(), y = lastPrice();
  el.textContent = p.view === 'share' ? t('Share of total income, %. The change is in percentage points.', 'Toplam gelirden alınan pay, %. Değişim yüzde puan cinsindendir.') : p.view === 'tl' ? t(`Average annual income, TL at ${y} prices.`, `Ortalama yıllık gelir, ${y} fiyatlarıyla TL.`) : t(`Average annual income, US$ at ${y} prices.`, `Ortalama yıllık gelir, ${y} fiyatlarıyla ABD doları.`);
});
const mid = (n, f) => dash.draw(n, (el) => { const d = dash.data('median'), s = d.status === 'ok' && d.data ? d.data[0] : null; el.textContent = s ? f(s, params()) : '—'; });
mid('median', (s, p) => level(p.view === 'usd' ? 'usd' : 'tl', s.median));
mid('medianMove', (s) => moved(s.median_pct));
mid('averageMove', (s) => moved(s.average_pct));
mid('ratio', (s) => percent(s.ratio, 0));
dash.draw('line', {
  mount(el) {
    const svg = d3.select(el).append('svg').attr('role', 'img'), tip = d3.select(el).append('div').attr('class', 'iv-tip');
    d3.select(el).on('pointerleave', () => tip.style('opacity', 0));
    return {svg, tip};
  },
  update(el, {svg, tip}) {
    const d = dash.data('middle'), p = params(), W = el.clientWidth, H = 250;
    if (d.status !== 'ok' || !d.data.length || !W) return;
    const rows = d.data, unit = p.view === 'usd' ? 'usd' : 'tl', keys = [['average_' + unit, 'var(--color-fg-muted)'], ['median_' + unit, 'var(--up)']];
    const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => r[keys[0][0]])]).nice(5).range([H - 30, 22]);
    const text = (v) => unit === 'usd' ? t('$' + axis(unit, v), axis(unit, v) + ' $') : axis(unit, v);
    svg.selectAll('*').remove();
    svg.attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('aria-label', t(`${medianName()} and average real income by year, ${rows[0].year} to ${lastYear(params().source)}.`, `Yıllara göre ${medianName().toLocaleLowerCase('tr')} ve ortalama reel gelir, ${rows[0].year}–${lastYear(params().source)}.`));
    const ml = TR() ? 62 : 48, x = d3.scaleLinear().domain([rows[0].year, lastYear(params().source)]).range([ml, W - 14]);
    for (const v of y.ticks(5)) {
      svg.append('line').attr('x1', ml).attr('x2', W).attr('y1', y(v)).attr('y2', y(v)).style('stroke', 'var(--cds-chart-grid, var(--color-border-line))');
      svg.append('text').attr('class', 'tick').attr('x', ml - 8).attr('y', y(v)).attr('dy', '.32em').attr('text-anchor', 'end').text(text(v));
    }
    for (let t = lastYear(params().source); t >= rows[0].year; t -= 5) svg.append('text').attr('class', 'tick').attr('x', x(t)).attr('y', H - 8).attr('text-anchor', 'middle').text(t);
    for (const [t, o] of [[p.from, 0.3], [p.year, 0.75]]) svg.append('line').attr('x1', x(t)).attr('x2', x(t)).attr('y1', 14).attr('y2', H - 30).style('stroke', 'var(--color-fg)').style('stroke-opacity', o).style('stroke-dasharray', '3 3');
    for (const [k, c] of keys) {
      svg.append('path').attr('d', d3.line().x((r) => x(r.year)).y((r) => y(r[k]))(rows)).style('fill', 'none').style('stroke', c).style('stroke-width', 2.25).style('stroke-linejoin', 'round');
      for (const r of rows) if (r.year === p.year || r.year === p.from) svg.append('circle').attr('cx', x(r.year)).attr('cy', y(r[k])).attr('r', 4.5).style('fill', c).style('stroke', 'var(--color-panel)').style('stroke-width', 2);
    }
    svg.append('rect').attr('x', ml).attr('y', 0).attr('width', Math.max(0, W - ml)).attr('height', H).style('fill', 'transparent').on('pointermove pointerdown', (ev) => {
      const [px] = d3.pointer(ev, el), yr = Math.max(rows[0].year, Math.min(lastYear(params().source), Math.round(x.invert(px)))), r = rows.find((q) => q.year === yr);
      tip.selectAll('*').remove();
      tip.append('b').text(yr);
      for (const [n, k] of [[medianName(), keys[1][0]], [t('Average', 'Ortalama'), keys[0][0]]]) { const s = tip.append('span'); s.append('span').text(n); s.append('span').text(level(unit, r[k])); }
      tip.style('left', Math.max(0, Math.min(W - 216, x(yr) < W / 2 ? x(yr) + 14 : x(yr) - 230)) + 'px').style('top', '24px').style('opacity', 1);
    });
  },
});
dash.draw('year', (el) => { el.textContent = params().year; });
const lastPrice = () => Math.max(...dash.data('deflators').data.map((r) => +r.income_year));
dash.draw('priceYear', (el) => { el.textContent = lastPrice(); });
dash.draw('from', (el) => { el.textContent = params().from; });

dash.draw('base', (el) => {
  const d = dash.data('real');
  const years = d.status === 'ok' ? [...new Set(d.data.map((r) => r.year))].filter((y) => y < lastYear(params().source)) : [];
  el.replaceChildren(new Option(t('the year before', 'bir önceki yıl'), 'prev'), ...years.map((y) => new Option(y, y)));
  el.value = String(params().base);
  el.onchange = () => { const base = el.value === 'prev' ? 'prev' : +el.value; dash.setParams({base, year: Math.max(params().year, minYear(base))}); };
});

dash.draw('slider', {
  mount(el) {
    const s = document.createElement('input');
    Object.assign(s, {type: 'range', id: 'iv-year', step: '1'});
    s.addEventListener('input', () => { stop(); dash.setParams({year: Math.max(+s.value, minYear(params().base))}); });
    el.append(s);
    return s;
  },
  update(el, s) { const p = params(); s.min = START[p.source] + 1; s.max = lastYear(params().source); s.value = p.year; s.setAttribute('aria-label', t('Income year', 'Gelir yılı')); },
});

const hint = () => { const s = document.querySelector('.iv-scroll'); document.querySelector('.iv-swipe').hidden = s.scrollWidth <= s.clientWidth + 1; };
dash.draw('rows', (el) => {
  const d = dash.data('change'), p = params(), plain = (v) => num(v, p.view === 'share' ? places() : 0);
  const rows = d.status === 'ok' ? d.data : [];
  d3.select(el).selectAll('tr').data(rows).join('tr').attr('data-key', (r) => r.group)
    .selectAll('td').data((r) => [r.group === 1 ? t('1 (lowest)', '1 (en düşük)') : r.group === 20 ? t('20 (highest)', '20 (en yüksek)') : String(r.group), plain(r.before), plain(r.now), p.view === 'share' ? full(p.view, r.change) : sign(r.change, plain(Math.abs(r.change))), pct(r.pct)])
    .join('td').text((v) => v);
  hint();
});

const cascade = (rows) => { let c = 0; return rows.map((r) => { const a = c; c += r.change; return {...r, a, b: c}; }); };
const bars = (view, rows) => view === 'share' ? cascade(rows) : rows.map((r) => ({...r, a: 0, b: r.change}));
const extent = (list) => [Math.min(0, d3.min(list, (r) => Math.min(r.a, r.b))), Math.max(0, d3.max(list, (r) => Math.max(r.a, r.b)))];

dash.draw('chart', {
  mount(el) {
    const svg = d3.select(el).append('svg').attr('role', 'img');
    const m = {svg, yr: svg.append('text').attr('class', 'yr'), grid: svg.append('g'), bars: svg.append('g'), zero: svg.append('line'), vals: svg.append('g'), x: svg.append('g'), hit: svg.append('g'),
      tip: d3.select(el).append('div').attr('class', 'iv-tip'), drawn: false};
    d3.select(el).on('pointerleave', () => m.tip.style('opacity', 0));
    return m;
  },
  update(el, m) {
    const d = dash.data('change'), all = dash.data('real'), p = params(), W = el.clientWidth;
    if (d.status !== 'ok' || all.status !== 'ok' || !W) return;
    const rows = bars(p.view, d.data), H = W < 560 ? 400 : 440;
    let dom = extent(rows);
    if (!p.fit) {
      const at = d3.group(all.data, (r) => r.year);
      const of = (y) => at.get(y).map((r) => r[p.view]);
      const every = d3.range(minYear(p.base), lastYear(params().source) + 1).flatMap((y) => { const b = of(y), a = of(p.base === 'prev' ? y - 1 : +p.base); return bars(p.view, b.map((v, i) => ({change: v - a[i]}))); });
      dom = extent(every);
    }
    const mt = 76, mb = 104, y = d3.scaleLinear().domain(dom).range([H - mb, mt]);
    const ticks = y.ticks(6), tickText = (v) => p.view === 'share' ? (v < 0 ? '−' : '') + num(Math.abs(v), d3.precisionFixed(ticks[1] - ticks[0])) : axis(p.view, v);
    m.svg.attr('viewBox', `0 0 ${W} ${H}`).attr('height', H)
      .attr('aria-label', `${t('Change by income group', 'Gelir gruplarına göre değişim')}, ${p.from}–${p.year}. ${name(1)}: ${full(p.view, rows[0].change)}. ${name(20)}: ${full(p.view, rows[19].change)}.`);
    const probe = m.svg.append('text').attr('class', 'tick');
    const ml = Math.ceil(d3.max(ticks, (v) => probe.text(tickText(v)).node().getComputedTextLength())) + 12;
    probe.remove();
    const x = d3.scaleBand().domain(d3.range(1, 21)).range([ml, W - 2]).paddingInner(0.28).paddingOuter(0.1);
    const bw = x.bandwidth(), step = x.step(), flat = step >= (TR() && p.view !== 'share' ? 64 : 48);
    const motion = m.drawn && window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
    const go = (s) => motion ? s.transition().duration(480).ease(d3.easeCubicOut) : s;
    m.yr.attr('x', ml + 8).attr('y', mt + 12).text(p.year);
    m.grid.selectAll('line').data(ticks).join('line').attr('x1', ml).attr('x2', W).attr('y1', y).attr('y2', y).style('stroke', 'var(--cds-chart-grid, var(--color-border-line))');
    m.grid.selectAll('text').data(ticks).join('text').attr('class', 'tick').attr('x', ml - 8).attr('y', y).attr('dy', '.32em').attr('text-anchor', 'end').text(tickText);
    m.zero.attr('x1', ml).attr('x2', W).attr('y1', y(0)).attr('y2', y(0)).style('stroke', 'var(--color-fg)').style('stroke-opacity', 0.55);
    const top = (r) => y(Math.max(r.a, r.b)), h = (r) => Math.max(1.5, Math.abs(y(r.a) - y(r.b)));
    document.getElementById('key-same').hidden = rows.every((r) => dir(r.change));
    go(m.bars.selectAll('rect').data(rows, (r) => r.group).join((e) => e.append('rect').attr('y', y(0)).attr('height', 0)).attr('rx', 2))
      .attr('x', (r) => x(r.group)).attr('width', bw).attr('y', top).attr('height', h).style('fill', (r) => ['var(--down)', 'var(--same)', 'var(--up)'][dir(r.change) + 1]);
    const place = (r) => { const cx = x(r.group) + bw / 2, up = r.change >= 0, cy = up ? top(r) - 7 : top(r) + h(r) + 7; return `translate(${cx},${cy}) rotate(${flat ? 0 : -90})`; };
    go(m.vals.selectAll('text').data(rows, (r) => r.group).join('text').attr('class', 'val')
      .attr('text-anchor', (r) => flat ? 'middle' : r.change >= 0 ? 'start' : 'end')
      .attr('dy', (r) => flat ? (r.change >= 0 ? 0 : '.75em') : '.34em').text((r) => step >= 17 || r.group === 1 || r.group === 20 ? short(p.view, r.change) : '')).attr('transform', place);
    document.getElementById('note-tap').hidden = step >= 17;
    m.x.selectAll('text.n').data(rows).join('text').attr('class', 'n tick').attr('text-anchor', 'middle').attr('x', (r) => x(r.group) + bw / 2).attr('y', H - 28).text((r) => step < 17 && r.group % 2 === 0 && r.group < 20 ? '' : step < 17 && r.group === 19 ? '' : r.group);
    m.x.selectAll('text.e').data((step < 17 ? [[t('Lowest 5%', 'En düşük %5'), ml, 'start'], [t('Highest 5%', 'En yüksek %5'), W, 'end']] : [[name(1), ml, 'start'], [name(20), W, 'end']])).join('text').attr('class', 'e tick').attr('x', (e) => e[1]).attr('text-anchor', (e) => e[2]).attr('y', H - 8).text((e) => e[0]);
    const show = (ev, r) => {
      m.tip.selectAll('*').remove();
      m.tip.append('b').text(name(r.group));
      for (const [k, v] of [[p.from, level(p.view, r.before)], [p.year, level(p.view, r.now)], [t('Change', 'Değişim'), full(p.view, r.change)], [t('Change, %', 'Değişim, %'), pct(r.pct)]]) { const s = m.tip.append('span'); s.append('span').text(k); s.append('span').text(v); }
      const cx = x(r.group) + bw / 2;
      m.tip.style('left', Math.max(0, Math.min(W - 216, cx < W / 2 ? cx + 18 : cx - 234)) + 'px').style('top', Math.max(0, Math.min(H - 130, d3.pointer(ev, el)[1] - 60)) + 'px').style('opacity', 1);
    };
    m.hit.selectAll('rect').data(rows).join('rect').attr('x', (r) => x(r.group) - (step - bw) / 2).attr('width', step).attr('y', 0).attr('height', H).style('fill', 'transparent').on('pointermove pointerdown', show);
    m.drawn = true;
  },
});

// ---- Which country's average is closest to each group's income? (scripts/update_country_match.py) ----
const place = {};
const country = (code) => {
  if (code === 'HK') return 'Hong Kong';
  place[lang] ||= new Intl.DisplayNames([lang], {type: 'region'});
  return place[lang].of(code === 'KS' ? 'XK' : code).replace(/ \(.*\)$/, '');
};
const ppp = (v) => '$' + num(v);
const groupName = (g) => g === 20 ? (TR() ? 'En yüksek %5' : 'Top 5%') : g === 1 ? (TR() ? 'En düşük %5' : 'Bottom 5%') : TR() ? `%${g * 5 - 5}–${g * 5}` : `${g * 5 - 5}–${g * 5}%`;
let basis = 'adult'; // or 'person'
const matched = (year, g) => { const r = dash.data('match').data.find((d) => d.basis === basis && +d.year === year && +d.vigintile === g); return {...r, income: +r.income, average: +r.country_income, poorer: +r.poorer_countries, all: +r.countries}; };
const groups20 = d3.range(20, 0, -1);
const spot = (v) => (Math.log10(v / 120) / Math.log10(500000 / 120)) * 100;
dash.draw('match', (el) => {
  const cell = (r) => {
    const name = r.place === 'match' ? country(r.country) : r.place === 'above' ? (TR() ? `Karşılaştırılan ${r.all} ülkenin üstünde` : `Above all ${r.all} countries compared`) : (TR() ? `Karşılaştırılan ${r.all} ülkenin altında` : `Below all ${r.all} countries compared`);
    const gap = Math.round(100 * (r.average / r.income - 1)), far = r.place === 'match' && Math.abs(r.average / r.income - 1) > 0.05; // a loose match: say how far off it is
    const own = `${TR() ? 'Türkiye’deki grup' : 'Group in Türkiye'}: ${ppp(r.income)}`;
    const more = r.place === 'match' ? (TR() ? `geçtiği ülke: ${r.poorer}/${r.all}` : `above ${r.poorer} of ${r.all} countries`)
      : `${r.place === 'above' ? (TR() ? 'en yüksek' : 'highest') : (TR() ? 'en düşük' : 'lowest')}: ${country(r.country)}, ${ppp(r.average)}`;
    return `<td class="iv-m${r.place === 'match' ? '' : ' iv-off'}"><b>${name}</b>${r.place === 'match' ? `<span>${ppp(r.average)}</span>` : ''}<small>${own}</small>${far ? `<small class="iv-loose">${TR() ? `ülke ortalaması grubun gelirinden %${Math.abs(gap)} ${gap < 0 ? 'düşük' : 'yüksek'}` : `country average ${Math.abs(gap)}% ${gap < 0 ? 'below' : 'above'} the group’s income`}</small>` : ''}<small>${more}</small></td>`;
  };
  const ticks = [1000, 10000, 100000], closest = `<small>${TR() ? 'En yakın ülke ve ortalaması' : 'Closest country and its average'}</small>`;
  el.innerHTML = `<table class="iv-match"><thead><tr><th scope="col">${TR() ? 'Gelir grubu' : 'Income group'}</th><th scope="col">2005${closest}</th><th class="iv-track" aria-hidden="true"><div>${ticks.map((v) => `<i style="left:${spot(v)}%">${ppp(v)}</i>`).join('')}</div></th><th scope="col">2025${closest}</th></tr></thead><tbody>${groups20.map((g) => {
    const a = matched(2005, g), b = matched(2025, g), x = spot(a.income), y = spot(b.income);
    return `<tr><th scope="row">${groupName(g)}</th>${cell(a)}<td class="iv-track" aria-hidden="true"><div>${ticks.map((v) => `<u style="left:${spot(v)}%"></u>`).join('')}<s style="left:${Math.min(x, y)}%;width:${Math.abs(y - x)}%"></s><em class="iv-then" style="left:${x}%"></em><em style="left:${y}%"></em></div></td>${cell(b)}</tr>`;
  }).join('')}</tbody></table>`;
});
dash.draw('matchLead', (el) => {
  const g = 11, a = matched(2005, g), b = matched(2025, g);
  el.innerHTML = TR() ? `2005’te ortanın hemen üstündeki grubun (%50–55) ortalama geliri <b>${country(a.country)}</b> ortalamasına en yakındı ve ${a.all} ülkenin ${a.poorer} tanesinin ortalamasını geçiyordu. 2025’te en yakın ülke <b>${country(b.country)}</b>, geçilen ülke sayısı ise ${b.poorer}.`
    : `In 2005, the average income of the group just above the middle (50–55%) was closest to the average in <b>${country(a.country)}</b>, and it was higher than the average in ${a.poorer} of ${a.all} countries. In 2025 the closest country is <b>${country(b.country)}</b>, and the count is ${b.poorer}.`;
});
dash.draw('matchUnit', (el) => { el.textContent = TR() ? `${basis === 'adult' ? 'Yetişkin' : 'Kişi'} başına yıllık gelir, satın alma gücüne göre düzeltilmiş ABD doları (PPP), 2025 fiyatlarıyla` : `Yearly income per ${basis}, US dollars adjusted for purchasing power (PPP), 2025 prices`; });
dash.draw('matchBasis', (el) => {
  el.textContent = basis === 'adult'
    ? (TR() ? 'Bu görünüm geliri 20 yaş ve üstündeki yetişkinlere böler. Çocuklar hesaba girmediği için genç nüfuslu ülkeler, kişi başına hesaba göre daha zengin görünür.' : 'This view divides income by adults aged 20 or over. It leaves out children, so countries with young populations look richer than they do per person.')
    : (TR() ? 'Bu görünüm geliri çocuklar dahil herkese böler. WID grup bazında çocuk sayısı yayımlamadığı için her gruba Türkiye’nin ortalama yetişkin payını uyguladım. Yoksul hanelerde genelde daha çok çocuk olduğundan, en düşük grupların geliri muhtemelen burada gösterilenden de düşüktür.' : 'This view divides income by everyone, children included. WID does not publish the number of children by group, so I apply Türkiye’s average share of adults to every group. Poorer households usually have more children, so the lowest groups’ incomes are probably even lower than shown.');
});
// The same group's real growth with WID's own price index (this section) and with consumer prices (the rest of the page).
dash.draw('matchPrices', (el) => {
  const own = (y) => +dash.data('match').data.find((d) => d.basis === 'adult' && +d.year === y && +d.vigintile === 11).income;
  const cpi = (y) => dash.data('real_wid').data.find((d) => d.year === y && d.group === 11).tl;
  const a = num(own(2025) / own(2005), 1), b = num(cpi(2025) / cpi(2005), 1);
  el.textContent = TR() ? `Bu bölüm her ülke için WID’in kendi fiyat endeksini, sayfanın geri kalanı ise tüketici fiyatlarını (TÜFE) kullanır. Bu yüzden reel artışlar farklıdır: %50–55 grubunun yetişkin başına reel geliri 2005’ten 2025’e burada ${a} katına, TÜFE ile ${b} katına çıkıyor.`
    : `This section uses WID’s own price index for every country, while the rest of the page uses consumer prices. Real growth therefore differs: from 2005 to 2025, real income per adult in the 50–55% group multiplies by ${a} here and by ${b} with consumer prices.`;
});
dash.draw('matchCount', (el) => { el.textContent = matched(2025, 1).all; });
dash.draw('matchNear', (el) => {
  const list = (r) => r.also_close ? r.also_close.split(' ').map(country).join(', ') : '–';
  el.innerHTML = groups20.map((g) => `<tr><td>${groupName(g)}</td><td>${list(matched(2005, g))}</td><td>${list(matched(2025, g))}</td></tr>`).join('');
});

let timer = null;
const each = (q, f) => document.querySelectorAll('.iv ' + q).forEach(f);
const playing = (on) => each('[data-play]', (s) => { s.hidden = (s.dataset.play === 'on') !== on; });
const stop = () => { clearInterval(timer); timer = null; playing(false); };
const start = () => {
  const p = params(), lo = minYear(p.base);
  dash.setParams({fit: false, year: p.year >= lastYear(params().source) ? lo : p.year + 1});
  playing(true);
  timer = setInterval(() => { const y = params().year; if (y >= lastYear(params().source)) stop(); else dash.setParams({year: y + 1}); }, 1100);
};
each('.iv-play', (b) => b.addEventListener('click', () => timer ? stop() : start()));
each('[data-source-set]', (b) => b.addEventListener('click', () => {
  const source = b.dataset.sourceSet, p = params();
  const base = p.base === 'prev' ? 'prev' : Math.min(lastYear(source) - 1, Math.max(START[source], +p.base));
  stop();
  dash.setParams({source, base, year: Math.min(lastYear(source), Math.max(p.year, minYear(base, source)))});
}));
each('[data-basis-set]', (b) => b.addEventListener('click', () => { basis = b.dataset.basisSet; dash.setParams({}); }));
each('#iv-fit', (c) => c.addEventListener('change', () => dash.setParams({fit: !c.checked})));
each('[data-set]', (b) => b.addEventListener('click', () => dash.setParams({view: b.dataset.set})));
each('[data-lang-set]', (b) => b.addEventListener('click', () => {
  lang = b.dataset.langSet;
  try { localStorage.setItem('incomes-lang', lang); } catch { /* the choice just isn't remembered */ }
  const url = new URL(location.href);
  if (TR()) url.searchParams.set('lang', 'tr'); else url.searchParams.delete('lang');
  history.replaceState(null, '', url);
  dash.setParams({});
}));
dash.onData(() => {
  document.body.classList.toggle('iv-tr', TR());
  document.title = `${TITLES[lang]} – Ata Can Bertay`;
  document.querySelectorAll('.quarto-title h1.title').forEach((h) => { h.textContent = TITLES[lang]; h.lang = lang; });
  each('[data-lang-set]', (b) => b.setAttribute('aria-pressed', String(b.dataset.langSet === lang)));
  document.querySelectorAll('.iv, .iv-credit').forEach((e) => { e.lang = lang; });
  each('[data-aria-en]', (e) => e.setAttribute('aria-label', e.getAttribute('data-aria-' + lang)));
  const p = params();
  each('[data-view], [data-src]', (e) => {
    const {view, src} = e.dataset;
    e.hidden = (view && !view.split(' ').includes(p.view)) || (src && !src.split(' ').includes(p.source)) || false;
  });
  each('[data-source-set]', (b) => b.setAttribute('aria-pressed', String(b.dataset.sourceSet === p.source)));
  each('[data-basis-set]', (b) => b.setAttribute('aria-pressed', String(b.dataset.basisSet === basis)));
  each('[data-set]', (b) => b.setAttribute('aria-pressed', String(b.dataset.set === p.view)));
  each('#iv-fit', (c) => { c.checked = !p.fit; });
});

document.getElementById('numbers').addEventListener('toggle', hint);

// The tool sits under Tools in the site menu, with its back link above the title.
document.querySelector('.navbar a[href$="tools.html"]')?.classList.add('active');
document.getElementById('title-block-header')?.before(document.querySelector('.iv-back'));

window.dash = dash; // for trying things out in the browser console
dash.start();
})();
