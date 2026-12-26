// Turkish Banking Monitor: BDDK's monthly and weekly data by bank group, and TCMB's weekly interest rates for the sector.
// Data: bank-monitor/data (scripts/update_banks.py and scripts/update_rates.py).
(() => {
const $ = (id) => document.getElementById(id);
const TITLES = {en: 'Turkish Banking Monitor', tr: 'Türkiye Bankacılık Monitörü'};
const query = new URLSearchParams(location.search);
let lang = query.get('lang');
if (lang !== 'tr' && lang !== 'en') { try { lang = localStorage.getItem('incomes-lang'); } catch { lang = null; } }
if (lang !== 'tr') lang = 'en';
const t = (en, tr) => lang === 'tr' ? tr : en;
const num = (v, d = 1) => { const r = Number(Math.abs(v).toFixed(d)); return (v < 0 && r > 0 ? '−' : '') + r.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-GB', {minimumFractionDigits: d, maximumFractionDigits: d}); };
const signed = (v, d = 1) => (Number(v.toFixed(d)) > 0 ? '+' : '') + num(v, d);
const pc = (v, d = 1) => lang === 'tr' ? `${v < 0 && Number(v.toFixed(d)) < 0 ? '−' : ''}%${num(Math.abs(v), d)}` : `${num(v, d)}%`;
const ok = (v) => v !== null && Number.isFinite(v);
const MONTHS = {en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], tr: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']};
const monthName = (m) => `${MONTHS[lang][+m.slice(5) - 1]} ${m.slice(0, 4)}`;
const at = (m) => +m.slice(0, 4) + (+m.slice(5) - 0.5) / 12;
const dayName = (d, year = true) => `${+d.slice(8)} ${MONTHS[lang][+d.slice(5, 7) - 1]}${year ? ' ' + d.slice(0, 4) : ''}`;
const atDay = (d) => +d.slice(0, 4) + (+d.slice(5, 7) - 1 + (+d.slice(8) - 0.5) / 31) / 12;

const GROUP = {
  sector: {en: 'Sector', tr: 'Sektör', color: '#1f2328', of: ['The banking sector', 'Bankacılık sektörü']},
  state: {en: 'State', tr: 'Kamu', color: '#1f5fb0', of: ['State banks', 'Kamu bankaları']},
  private: {en: 'Domestic private', tr: 'Yerli özel', color: '#d0701a', of: ['Domestic private banks', 'Yerli özel bankalar']},
  foreign: {en: 'Foreign', tr: 'Yabancı', color: '#3a9a78', of: ['Foreign banks', 'Yabancı bankalar']},
  participation: {en: 'Participation', tr: 'Katılım', color: '#8a4fa3', of: ['Participation banks', 'Katılım bankaları']},
};
const OWNERS = ['sector', 'state', 'private', 'foreign'];

// Every derived series. bad: +1 if a high value means more risk, -1 if a low one does.
const SERIES = {
  nominal: {en: 'Nominal growth', tr: 'Nominal büyüme'},
  fxadj: {en: 'Without the exchange-rate effect', tr: 'Kur etkisinden arındırılmış'},
  real: {en: 'Real loan growth', tr: 'Reel kredi büyümesi', bad: 1, dim: 'credit', note: ['12 months, without exchange-rate effects and inflation', '12 aylık, kur ve enflasyon etkisinden arındırılmış']},
  ld: {en: 'Loans / deposits', tr: 'Kredi / mevduat', bad: 1, dim: 'credit', d: 0},
  npl: {en: 'Bad loans / loans', tr: 'Takipteki alacak oranı', bad: 1, dim: 'quality'},
  dnpl: {en: '12-month change in the bad-loan ratio', tr: 'Takipteki alacak oranındaki 12 aylık değişim', bad: 1, dim: 'quality', points: true},
  cover: {en: 'Provisions / bad loans', tr: 'Karşılık / takipteki alacak', bad: -1, dim: 'quality', d: 0},
  fxdep: {en: 'Foreign-currency share of deposits', tr: 'Mevduatta yabancı para payı', bad: 1, dim: 'funding', d: 0},
  bankdebt: {en: 'Borrowing from banks / assets', tr: 'Bankalara borçlar / aktifler', bad: 1, dim: 'funding'},
  liquid: {en: '1-month liquidity ratio', tr: '1 aylık likidite yeterlilik oranı', bad: -1, dim: 'funding', d: 0},
  car: {en: 'Capital adequacy ratio', tr: 'Sermaye yeterliliği oranı', bad: -1, dim: 'capital'},
  lev: {en: 'Equity / assets', tr: 'Özkaynak / aktifler', bad: -1, dim: 'capital'},
  roe: {en: 'Return on equity', tr: 'Özkaynak kârlılığı', note: ['last 12 months', 'son 12 ay']},
  realroe: {en: 'Return on equity minus inflation', tr: 'Özkaynak kârlılığı eksi enflasyon', bad: -1, dim: 'profit', points: true},
  nim: {en: 'Net interest income / assets', tr: 'Net faiz geliri / aktifler', bad: -1, dim: 'profit'},
  usd: {en: 'Rise in USD/TRY, 12 months', tr: 'Dolar/TL’de 12 aylık artış', bad: 1, dim: 'market', d: 0},
  inflation: {en: 'Inflation', tr: 'Enflasyon'},
  realEquity: {en: 'Equity in constant prices', tr: 'Sabit fiyatlarla özkaynak'},
  wAll: {en: 'All loans', tr: 'Toplam krediler'}, wConsumer: {en: 'Consumer loans', tr: 'Tüketici kredileri'}, wCards: {en: 'Credit cards', tr: 'Bireysel kredi kartları'}, wBusiness: {en: 'Business loans in lira', tr: 'TL ticari krediler'},
  nplConsumer: {en: 'Consumer loans', tr: 'Tüketici kredileri'}, nplCards: {en: 'Credit cards', tr: 'Bireysel kredi kartları'}, nplSme: {en: 'SME loans', tr: 'KOBİ kredileri'},
  shConsumer: {en: 'Consumer loans', tr: 'Tüketici kredileri'}, shCards: {en: 'Credit cards', tr: 'Bireysel kredi kartları'}, shSme: {en: 'SME loans', tr: 'KOBİ kredileri'}, shOther: {en: 'Other business loans', tr: 'Diğer ticari krediler'},
};
const DIMS = {credit: ['Lending', 'Krediler'], quality: ['Asset quality', 'Aktif kalitesi'], funding: ['Funding and liquidity', 'Fonlama ve likidite'], capital: ['Capital', 'Sermaye'], profit: ['Profit', 'Kârlılık'], market: ['Exchange rate', 'Döviz kuru']};
const FROM = '2006-01';  // the comparison starts after the clean-up of the 2001 crisis

let months, weeks, fridays, R = {}, extra = [], X = {}, S = {}, P = {}, Y = {}, W = {}, group = GROUP[query.get('banks')] ? query.get('banks') : 'sector', range = 10, tab;

const derive = (g) => {
  const x = X[g], n = months.length, out = {}, back = (a, i, k) => i >= k ? a[i - k] : null;
  const make = (f) => months.map((m, i) => { const v = f(i, m); return ok(v) ? v : null; });
  const L = make((i) => x.loans_tl[i] + x.loans_fx[i]), D = make((i) => x.deposits_tl[i] + x.deposits_fx[i]), usd = X.macro.usdtry, cpi = X.macro.cpi;
  // Growth rates break when a large bank changes group.
  const broken = (m) => (g === 'private' || g === 'foreign') && m >= '2015-07' && m <= '2016-06' || g === 'foreign' && m < '2009-01';
  const year = (a) => make((i, m) => { const k = +m.slice(5); if (k === 12) return a[i]; return i < 12 ? null : a[i] + a[i - k] - a[i - 12]; });
  const mean = (a) => make((i) => { if (i < 12) return null; const w = a.slice(i - 12, i + 1); return w.every(ok) ? d3.mean(w) : null; });
  const inflation = make((i) => i < 12 ? null : (cpi[i] / cpi[i - 12] - 1) * 100), E = mean(x.equity), A = mean(x.assets), profit = year(x.net_profit), interest = year(x.net_interest);
  const growth = (f) => make((i, m) => i < 12 || broken(m) ? null : f(i));
  out.nominal = growth((i) => (L[i] / L[i - 12] - 1) * 100);
  out.fxadj = growth((i) => ((x.loans_tl[i] + x.loans_fx[i] * usd[i - 12] / usd[i]) / L[i - 12] - 1) * 100);
  out.inflation = inflation;
  out.real = make((i) => ok(out.fxadj[i]) && ok(inflation[i]) ? ((1 + out.fxadj[i] / 100) / (1 + inflation[i] / 100) - 1) * 100 : null);
  out.ld = make((i) => L[i] / D[i] * 100);
  out.npl = x.npl_ratio; out.dnpl = make((i) => ok(back(x.npl_ratio, i, 12)) ? x.npl_ratio[i] - x.npl_ratio[i - 12] : null);
  out.cover = x.coverage; out.car = x.car;
  // Without debts to public bodies: that line was under 1% of the total until foreign banks' figure jumped 178-fold in July 2026.
  out.liquid = make((i) => ok(x.liquid_debts_1m[i]) ? x.liquid_assets_1m[i] / (x.liquid_debts_1m[i] - (x.public_debts_1m[i] ?? 0)) * 100 : null);
  out.fxdep = make((i) => x.deposits_fx[i] / D[i] * 100); out.bankdebt = make((i) => x.bank_debt[i] / x.assets[i] * 100);
  out.lev = make((i) => x.equity[i] / x.assets[i] * 100);
  out.roe = make((i) => ok(profit[i]) && ok(E[i]) ? profit[i] / E[i] * 100 : null);
  out.realroe = make((i) => ok(out.roe[i]) && ok(inflation[i]) ? out.roe[i] - inflation[i] : null);
  out.nim = make((i) => ok(interest[i]) && ok(A[i]) ? interest[i] / A[i] * 100 : null);
  // Trillion lira, in the prices of the latest month of bank data.
  out.realEquity = make((i) => x.equity[i] / cpi[i] * cpi[n - 1] / 1e6);
  out.usd = make((i) => i < 12 ? null : (usd[i] / usd[i - 12] - 1) * 100);
  const bad = (a, b) => make((i) => ok(a[i]) && ok(b[i]) && a[i] + b[i] > 0 ? a[i] / (a[i] + b[i]) * 100 : null);
  out.nplConsumer = bad(x.npl_consumer, x.consumer); out.nplCards = bad(x.npl_cards, x.cards); out.nplSme = bad(x.npl_sme, x.sme);
  out.shConsumer = make((i) => x.consumer[i] / L[i] * 100); out.shCards = make((i) => x.cards[i] / L[i] * 100); out.shSme = make((i) => ok(x.sme[i]) ? x.sme[i] / L[i] * 100 : null);
  out.shOther = make((i) => ok(out.shSme[i]) ? 100 - out.shConsumer[i] - out.shCards[i] - out.shSme[i] : null);
  return out;
};
// Yearly inflation in the month of a given day, or the latest one known.
const inflationOn = (d) => { let k = X.prices.findIndex((r) => r[0] === d.slice(0, 7)); if (k < 0) k = d < X.prices[0][0] ? 0 : X.prices.length - 1; return k < 12 ? null : X.prices[k][1] / X.prices[k - 12][1] - 1; };
// ---- Weekly series ----
const FRESH = ['real', 'ld', 'npl', 'dnpl', 'fxdep', 'usd'];  // indicators that the weekly bulletin also gives
const SPLIT = '2015-07-16';  // the week a large bank moved from domestic private to foreign
const deriveWeek = (g) => {
  const x = Y[g], usd = Y.sector.usdtry, make = (f) => weeks.map((d, i) => { const v = f(i, d); return ok(v) ? v : null; });
  const crosses = (i, k) => (g === 'private' || g === 'foreign') && weeks[i] >= SPLIT && weeks[i - k] < SPLIT;
  const L = make((i) => x.loans_tl[i] + x.loans_fx[i]), D = make((i) => x.deposits_tl[i] + x.deposits_fx[i]), out = {};
  const past = (i, k, f) => i < k || crosses(i, k) ? null : f(i - k);
  const quarter = (a) => make((i) => past(i, 13, (j) => a[j] > 0 ? ((a[i] / a[j]) ** 4 - 1) * 100 : null));
  const steady = (i, j) => (x.loans_tl[i] + x.loans_fx[i] * usd[j] / usd[i]) / L[j];
  out.wAll = make((i) => past(i, 13, (j) => (steady(i, j) ** 4 - 1) * 100));
  out.wConsumer = quarter(x.consumer); out.wCards = quarter(x.cards); out.wBusiness = quarter(x.business_tl);
  out.real = make((i, d) => past(i, 52, (j) => (steady(i, j) / (1 + inflationOn(d)) - 1) * 100));
  out.ld = make((i) => L[i] / D[i] * 100); out.fxdep = make((i) => x.deposits_fx[i] / D[i] * 100);
  const bad = (a, b) => make((i) => a[i] + b[i] > 0 && a[i] > 0 ? a[i] / (a[i] + b[i]) * 100 : null);
  out.npl = bad(x.npl, L); out.nplConsumer = bad(x.npl_consumer, x.consumer); out.nplCards = bad(x.npl_cards, x.cards); out.nplSme = bad(x.npl_sme, x.sme);
  out.dnpl = make((i) => i < 52 ? null : out.npl[i] - out.npl[i - 52]);
  out.usd = make((i) => i < 52 ? null : (usd[i] / usd[i - 52] - 1) * 100);
  return out;
};
const end = () => weeks.length - 1;
// The newest value of an indicator: the latest week where the weekly bulletin has it and is newer, otherwise the latest month.
const newest = (g, k) => FRESH.includes(k) && extra.length && ok(W[g][k][end()]) ? {v: W[g][k][end()], week: weeks[end()]} : {v: S[g][k][last()], month: months[last()]};
const whenText = (n) => n.week ? dayName(n.week, false) : monthName(n.month);

// Where a month stands among all months since 2006, from 0 (calmest) to 100 (most stretched).
const place = (a, sign) => {
  const from = months.indexOf(FROM), pool = a.slice(from).filter(ok).sort(d3.ascending), n = pool.length;
  const rank = (v) => { if (!ok(v)) return null; const p = (d3.bisectLeft(pool, v) + d3.bisectRight(pool, v)) / 2 / n * 100; return sign > 0 ? p : 100 - p; };
  return Object.assign(a.map((v, i) => i < from ? null : rank(v)), {rank});
};
const watch = Object.keys(SERIES).filter((k) => SERIES[k].bad);
const score = (g) => {
  const p = Object.fromEntries(watch.map((k) => [k, place(S[g][k], SERIES[k].bad)])), dims = {};
  for (const d of Object.keys(DIMS)) dims[d] = months.map((m, i) => { const v = watch.filter((k) => SERIES[k].dim === d).map((k) => p[k][i]).filter(ok); return v.length ? d3.mean(v) : null; });
  p.total = months.map((m, i) => { const v = Object.values(dims).map((a) => a[i]); return v.every(ok) ? d3.mean(v) : null; });
  p.dims = dims;
  // Newer months, from the last week in each: fresh indicators move on, the others keep their latest monthly value.
  p.long = Object.fromEntries(watch.map((k) => [k, [...p[k], ...extra.map((m) => FRESH.includes(k) ? p[k].rank(W[g][k][weeks.findLastIndex((d) => d.startsWith(m))]) : null)]]));
  p.now = Object.fromEntries(watch.map((k) => [k, p[k].rank(newest(g, k).v)]));
  p.longTotal = [...p.total, ...extra.map((m, e) => d3.mean(Object.keys(DIMS), (d) => d3.mean(watch.filter((k) => SERIES[k].dim === d), (k) => p.long[k][months.length + e] ?? p[k][last()])))];
  return p;
};
const last = () => months.length - 1;
const show = (k, v) => SERIES[k].points ? signed(v, SERIES[k].d ?? 1) : pc(v, SERIES[k].d ?? 1);
const name = (k) => t(SERIES[k].en, SERIES[k].tr), who = (g) => t(GROUP[g].en, GROUP[g].tr);

// ---- Line chart with a reading aid ----
const lines = (box, list, o = {}) => {
  // The horizontal axis: months unless the chart brings its own dates.
  const axis = o.axis || months, daily = axis[0].length > 7, when = daily ? atDay : at, label = daily ? (d) => dayName(d) : monthName, final = axis.length - 1;
  const W = box.clientWidth, H = W < 560 ? 270 : 310, m = {l: 46, r: 10, t: 12, b: 26}, start = range ? when(axis[final]) - range : daily && !o.from ? when(axis[0]) : at(o.from || '2005-01');
  const keep = axis.map((k, i) => i).filter((i) => when(axis[i]) >= start), values = list.flatMap((s) => keep.map((i) => s.data[i]).filter(ok));
  if (o.zero) values.push(0);
  const x = d3.scaleLinear([Math.max(start, d3.min(keep, (i) => when(axis[i]))), when(axis[final])], [m.l, W - m.r]), y = o.domain ? d3.scaleLinear(o.domain, [H - m.b, m.t]) : d3.scaleLinear(d3.extent(values), [H - m.b, m.t]).nice(5);
  const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', `${o.title}. ${list.map((s) => { const i = d3.max(keep.filter((k) => ok(s.data[k]))); return i === undefined ? '' : `${s.name}: ${o.fmt(s.data[i])}`; }).join(', ')}`);
  for (const v of y.ticks(5)) {
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(v)).attr('y2', y(v)).attr('stroke', v === 0 ? '#59636f' : 'var(--cds-chart-grid)');
    svg.append('text').attr('class', 'tick').attr('x', m.l - 7).attr('y', y(v) + 4).attr('text-anchor', 'end').text((o.domain || o.plain ? num : pc)(v, y.ticks(5).some((k) => k % 1) ? 1 : 0));
  }
  const span = x.domain()[1] - x.domain()[0], step = Math.max(1, Math.ceil(span / (W / 62)));
  const half = span < 3;  // label every half year on short views
  for (const v of half ? d3.range(Math.ceil(x.domain()[0] * 2) / 2, x.domain()[1] + 0.001, 0.5) : d3.range(Math.ceil(x.domain()[0]), x.domain()[1] + 0.01)) if (half || (Math.floor(x.domain()[1]) - v) % step === 0) {
    svg.append('line').attr('x1', x(v)).attr('x2', x(v)).attr('y1', H - m.b).attr('y2', H - m.b + 4).attr('stroke', '#9aa3ad');
    svg.append('text').attr('class', 'tick').attr('x', x(v)).attr('y', H - 7).attr('text-anchor', x(v) > W - 24 ? 'end' : 'middle').text(half ? `${MONTHS[lang][v % 1 ? 6 : 0].slice(0, 3)} ${Math.floor(v)}` : v);
  }
  (o.events || []).forEach(([date], i) => {
    if (at(date) < x.domain()[0]) return;
    svg.append('line').attr('x1', x(at(date))).attr('x2', x(at(date))).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#59636f').attr('stroke-dasharray', '2 4');
    svg.append('text').attr('class', 'tick').attr('x', x(at(date)) + 4).attr('y', m.t + 8).text(i + 1);
  });
  for (const s of list) svg.append('path').attr('data-line', s.name).attr('fill', 'none').attr('stroke', s.color).attr('stroke-width', s.strong ? 3 : 2).attr('stroke-linejoin', 'round').attr('stroke-dasharray', s.dash || null)
    .attr('d', d3.line().defined((i) => ok(s.data[i])).x((i) => x(when(axis[i]))).y((i) => y(s.data[i]))(keep));
  const guide = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#59636f').attr('opacity', 0), tip = document.createElement('div');
  tip.className = 'iv-tip'; tip.setAttribute('role', 'status');
  const hide = () => { tip.style.opacity = 0; guide.attr('opacity', 0); };
  const move = (ev) => {
    const px = d3.pointer(ev, svg.node())[0], i = keep[d3.minIndex(keep, (k) => Math.abs(x(when(axis[k])) - px))], c = x(when(axis[i]));
    tip.innerHTML = `<b>${label(axis[i])}</b>` + list.filter((s) => ok(s.data[i])).map((s) => `<span><em style="font-style:normal"><i style="background:${s.color}"></i>${s.name}</em><strong>${o.fmt(s.data[i])}</strong></span>`).join('');
    guide.attr('x1', c).attr('x2', c).attr('opacity', 0.5); tip.style.opacity = 1;
    tip.style.left = `${Math.max(0, c > W / 2 ? c - tip.offsetWidth - 12 : Math.min(W - tip.offsetWidth, c + 12))}px`; tip.style.top = `${m.t + 4}px`;
  };
  svg.on('pointermove', move).on('pointerdown', move).on('pointerleave', hide);
  box.replaceChildren(svg.node(), tip);
};
const card = (title, note, list, o = {}) => ({title, note, list, o});
const byOwner = (k) => [...OWNERS, ...(group === 'participation' ? ['participation'] : [])].map((g) => ({name: who(g), color: GROUP[g].color, data: S[g][k], strong: g === group}));
const own = (keys, colors) => keys.map((k, i) => ({name: name(k), color: colors[i], data: S[group][k], strong: i === keys.length - 1 && keys.length < 4}));
const C3 = ['#1f5fb0', '#d0701a', '#3a9a78', '#8a4fa3'], p1 = (v) => pc(v), p0 = (v) => pc(v, 0);

const weekOwner = (k) => [...OWNERS, ...(group === 'participation' ? ['participation'] : [])].map((g) => ({name: who(g), color: GROUP[g].color, data: W[g][k], strong: g === group}));
const weekOwn = (keys, colors) => keys.map((k, i) => ({name: name(k), color: colors[i], data: W[group][k]}));
const trillion = (v) => t(`TL ${num(v, 2)} trillion`, `${num(v, 2)} trilyon TL`);
const RATE = {
  personal: ['Personal loans', 'İhtiyaç kredisi', '#d0701a'], housing: ['Housing loans', 'Konut kredisi', '#3a9a78'], vehicle: ['Vehicle loans', 'Taşıt kredisi', '#8a4fa3'], commercial: ['Commercial loans', 'Ticari krediler', '#1f5fb0'],
  deposit: ['Lira deposits', 'TL mevduat', '#1f2328'], funding: ['Central bank’s average funding cost', 'TCMB ortalama fonlama maliyeti', '#b03a5b'], policy: ['Policy rate', 'Politika faizi', '#8a939d'],
};
// What to take off the interest rate. The surveys ask what consumer inflation will be 12 months ahead.
const INFLATION = {
  market: {en: ['Market participants', 'what market participants expect'], tr: ['Piyasa katılımcıları', 'piyasa katılımcılarının beklentisiyle'], color: '#1f5fb0', note: ['The central bank asks experts from the financial and real sectors what they expect inflation to be in 12 months.', 'Merkez Bankası, finans ve reel sektör uzmanlarına 12 ay sonrası için enflasyon beklentilerini soruyor.']},
  firms: {en: ['Firms', 'what firms expect'], tr: ['Reel sektör (firmalar)', 'firmaların beklentisiyle'], color: '#d0701a', note: ['The central bank asks manufacturing firms what they expect inflation to be in 12 months.', 'Merkez Bankası, imalat sanayi firmalarına 12 ay sonrası için enflasyon beklentilerini soruyor.']},
  households: {en: ['Households', 'what households expect'], tr: ['Hanehalkı', 'hanehalkının beklentisiyle'], color: '#3a9a78', note: ['A survey asks households what they expect inflation to be in 12 months. A new survey replaced the old one in January 2026, so compare earlier years with care.', 'Bir anket, hanehalkına 12 ay sonrası için enflasyon beklentisini soruyor. Ocak 2026’da yeni bir anket eskisinin yerini aldı, bu yüzden önceki yıllarla karşılaştırırken dikkatli olun.']},
  past: {en: ['Past inflation', 'past inflation'], tr: ['Geçmiş enflasyon', 'geçmiş enflasyonla'], color: '#1f2328', note: ['This version uses the change in consumer prices over the past 12 months, not what anyone expects.', 'Bu seçenek beklentileri değil, son 12 aydaki tüketici fiyat artışını kullanır.']},
};
let price = 'market';
// The exact real rate: at high inflation, simply subtracting inflation overstates it.
const realRate = (k, by) => R[k].map((v, i) => ok(v) && ok(R.prices[by][i]) ? ((1 + v / 100) / (1 + R.prices[by][i] / 100) - 1) * 100 : null);
const realTable = () => {
  const e = fridays.length - 1, cols = ['personal', 'housing', 'commercial', 'deposit'];
  return `<h3 class="bm-dim">${t(`Real rates in the week of ${dayName(fridays[e])}`, `${dayName(fridays[e])} haftasında reel faizler`)}</h3><div class="iv-scroll" tabindex="0" role="region" aria-label="${t('Table', 'Tablo')}"><table class="iv-table"><thead><tr><th>${t('Inflation measure', 'Enflasyon ölçüsü')}</th><th>${t('Inflation', 'Enflasyon')}</th>${cols.map((k) => `<th>${t(RATE[k][0], RATE[k][1])}</th>`).join('')}</tr></thead><tbody>${Object.entries(INFLATION).map(([k, m]) => `<tr${k === price ? ' class="bm-on"' : ''}><td>${t(m.en[0], m.tr[0])} (${monthName(R.latest[k])})</td><td>${pc(R.prices[k][e])}</td>${cols.map((c) => `<td>${pc(realRate(c, k)[e])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
};
const rate = (k, data = R[k]) => ({name: t(RATE[k][0], RATE[k][1]), color: RATE[k][2], data, strong: k === 'deposit'});
const points = (v) => t(`${signed(v)} points`, `${signed(v)} puan`);
const VIEWS = {
  rates: () => [
    card(t('What do new lira loans cost?', 'Yeni TL krediler ne kadara mal oluyor?'), t('Average yearly rates on loans that banks granted in that week, without fees and taxes. Commercial and vehicle loan rates jump from week to week, so look at the trend rather than a single week.', 'Bankaların o hafta verdiği kredilerin ortalama yıllık faizi, masraf ve vergiler hariç. Ticari kredi ve taşıt kredisi faizleri haftadan haftaya oynar, bu yüzden tek bir haftaya değil eğilime bakın.'), ['personal', 'housing', 'vehicle', 'commercial'].map((k) => rate(k)), {fmt: p1, zero: 1, axis: fridays}),
    card(t('Gap between loan and deposit rates, percentage points', 'Kredi ve mevduat faizi farkı, yüzde puan'), t('Below zero, new loans cost less than new deposits pay. That was true for commercial loans from December 2022 to July 2023, when central bank rules made banks that charged firms high rates hold extra lira securities.', 'Sıfırın altında, yeni krediler yeni mevduatın getirisinden ucuzdur. Aralık 2022 ile Temmuz 2023 arasında ticari kredilerde durum buydu. O dönemde Merkez Bankası, firmalara yüksek faizle kredi veren bankaları ek menkul kıymet tutmaya zorluyordu.'), ['personal', 'housing', 'commercial'].map((k) => rate(k, R[k].map((v, i) => v - R.deposit[i]))), {zero: 1, plain: 1, fmt: points, axis: fridays}),
    card(t('Do deposit rates follow the central bank?', 'Mevduat faizleri Merkez Bankası’nı izliyor mu?'), t('The funding cost is what banks actually pay the central bank on average, and it can differ from the policy rate. For the policy rate I have only month-end values, so its changes can appear up to a month early. Funding cost data start in 2011.', 'Fonlama maliyeti, bankaların Merkez Bankası’na ortalamada fiilen ödediği faizdir ve politika faizinden farklı olabilir. Politika faizinde yalnızca ay sonu değerleri var, bu yüzden değişiklikler bir aya kadar erken görünebilir. Fonlama maliyeti verileri 2011’de başlıyor.'), ['policy', 'funding', 'deposit'].map((k) => rate(k)), {zero: 1, fmt: p1, axis: fridays, from: '2011-01'}),
    {...card(t(`Real interest rates, using ${INFLATION[price].en[1]}`, `Reel faizler: ${INFLATION[price].tr[1]}`), `${t(...INFLATION[price].note)} ${t('Rates are yearly simple rates. Savers who renew short deposits also earn interest on interest, and they pay withholding tax; the chart leaves both out.', 'Faizler yıllık basit faizdir. Kısa vadeli mevduatını yenileyenler faizin faizini de kazanır ve stopaj öder; grafik ikisini de içermez.')}`, ['personal', 'commercial', 'deposit'].map((k) => rate(k, realRate(k, price))), {zero: 1, fmt: p1, axis: fridays, from: price === 'past' ? '2004-01' : '2015-01'}),
      head: `<label class="iv-lab bm-pick">${t('Inflation measure', 'Enflasyon ölçüsü')} <select class="dash-select" id="bm-price">${Object.entries(INFLATION).map(([k, m]) => `<option value="${k}"${k === price ? ' selected' : ''}>${t(m.en[0], m.tr[0])}</option>`).join('')}</select></label>`, foot: realTable},
    card(t('How far apart are the inflation measures?', 'Enflasyon ölçüleri ne kadar farklı?'), t('Past inflation looks back 12 months. The three surveys look 12 months ahead, so the lines answer different questions about the same date.', 'Geçmiş enflasyon son 12 aya, üç anket ise gelecek 12 aya bakar. Yani çizgiler aynı tarihte farklı sorulara yanıt verir.'), Object.entries(INFLATION).map(([k, m]) => ({name: t(m.en[0], m.tr[0]), color: m.color, data: R.prices[k], strong: k === price})), {zero: 1, fmt: p1, axis: fridays, from: '2015-01'})],
  pulse: () => [
    card(t('Loan growth by owner, 13 weeks, yearly rate', 'Sahipliğe göre kredi büyümesi, 13 haftalık, yıllık oran'), t('Without the exchange-rate effect. This includes inflation, so compare it with yearly inflation, not with zero.', 'Kur etkisinden arındırılmış. Enflasyonu içerir, bu yüzden sıfırla değil yıllık enflasyonla karşılaştırın.'), weekOwner('wAll'), {zero: 1, fmt: p1, axis: weeks}),
    card(t(`Which loans are growing? 13 weeks, yearly rate: ${who(group)}`, `Hangi krediler büyüyor? 13 haftalık, yıllık oran: ${who(group)}`), t('Business loans include loans to SMEs. Sudden steps can come from banks reclassifying loans.', 'Ticari krediler KOBİ kredilerini de içerir. Ani sıçramalar, bankaların kredileri yeniden sınıflandırmasından kaynaklanabilir.'), weekOwn(['wConsumer', 'wCards', 'wBusiness'], C3), {zero: 1, fmt: p1, axis: weeks}),
    card(t(`Bad loans by type of loan: ${who(group)}`, `Kredi türüne göre takip oranı: ${who(group)}`), t('Bad loans as a share of each type of loan, including the bad ones. SME data start later.', 'Her kredi türünde, takiptekiler dahil toplam içindeki takip oranı. KOBİ verileri daha geç başlıyor.'), [{name: name('wAll'), color: '#1f2328', data: W[group].npl, strong: true}, ...weekOwn(['nplConsumer', 'nplCards', 'nplSme'], C3)], {zero: 1, fmt: (v) => pc(v, 2), axis: weeks}),
    card(t('Foreign-currency share of deposits, by owner', 'Sahipliğe göre mevduatta yabancı para payı'), t('Includes precious metal accounts, so a rising gold price or dollar lifts the share even if nobody moves money.', 'Kıymetli maden hesapları dahil. Altın veya dolar değer kazandığında, kimse para taşımasa da pay yükselir.'), weekOwner('fxdep'), {fmt: p1, axis: weeks})],
  credit: () => [
    card(t(`Loan growth, 12 months: ${who(group)}`, `Kredi büyümesi, 12 aylık: ${who(group)}`), t('The gap between nominal and real growth shows how much inflation and the exchange rate inflate the headline.', 'Nominal ve reel büyüme arasındaki fark, enflasyonun ve kurun manşet rakamı ne kadar şişirdiğini gösterir.'), own(['nominal', 'fxadj', 'real'], C3), {zero: 1, fmt: p1}),
    card(t('Real loan growth by owner, 12 months', 'Sahipliğe göre reel kredi büyümesi, 12 aylık'), t('Between 2018 and 2020, and again in 2023, state banks’ lending held up better than that of other banks.', '2018–2020 arasında ve 2023’te kamu bankalarının kredileri diğer bankalarınkinden daha güçlü seyretti.'), byOwner('real'), {zero: 1, fmt: p1}),
    card(t(`Who borrows? Share of loans: ${who(group)}`, `Kredileri kim kullanıyor? Kredilerdeki pay: ${who(group)}`), t('SME data start in December 2006.', 'KOBİ verileri Aralık 2006’da başlıyor.'), own(['shConsumer', 'shCards', 'shSme', 'shOther'], C3), {zero: 1, fmt: p1, from: '2006-12'})],
  quality: () => [
    card(t('Bad loans / loans, by owner', 'Sahipliğe göre takipteki alacak oranı'), t('Gross bad loans as a share of cash loans.', 'Brüt takipteki alacakların nakdi kredilere oranı.'), byOwner('npl'), {zero: 1, fmt: p1}),
    card(t(`Where are the bad loans? ${who(group)}`, `Sorun hangi kredilerde? ${who(group)}`), t('Bad loans as a share of each type of loan, including the bad ones.', 'Her kredi türünde, takiptekiler dahil toplam içindeki takip oranı.'), own(['nplConsumer', 'nplCards', 'nplSme'], C3), {zero: 1, fmt: p1}),
    card(t('Provisions / bad loans, by owner', 'Sahipliğe göre karşılık / takipteki alacak'), t('How much of their bad loans banks have already set aside.', 'Bankaların takipteki alacakları için ayırdığı karşılık.'), byOwner('cover'), {fmt: p0})],
  funding: () => [
    card(t('Loans / deposits, by owner', 'Sahipliğe göre kredi / mevduat'), t('Above 100%, banks fund part of their loans from other sources. These rest on borrowing that can dry up faster.', '%100’ün üstünde bankalar kredilerin bir kısmını mevduat dışından fonlar. Bu kaynaklar daha hızlı kuruyabilir.'), byOwner('ld'), {fmt: p0}),
    card(t('Foreign-currency share of deposits, by owner', 'Sahipliğe göre mevduatta yabancı para payı'), t('Includes precious metal accounts. Between December 2021 and 2025, FX-protected lira deposits lowered this share without removing the currency risk from the economy.', 'Kıymetli maden hesapları dahil. Aralık 2021 ile 2025 arasında kur korumalı mevduat bu payı düşürdü, ama kur riskini ekonomiden kaldırmadı.'), byOwner('fxdep'), {fmt: p0}),
    card(t('1-month liquidity ratio, by owner', 'Sahipliğe göre 1 aylık likidite yeterlilik oranı'), t('Assets maturing within a month against liabilities due within a month. The series starts in April 2007 and leaves out debts to public bodies (see “How I built this”).', 'Bir ay içinde vadesi gelen varlıkların yükümlülüklere oranı. Seri Nisan 2007’de başlıyor ve kamu kurumlarına borçları içermiyor (bkz. “Nasıl hazırladım?”).'), byOwner('liquid'), {fmt: p0, from: '2007-04'})],
  capital: () => [
    card(t('Capital adequacy ratio, by owner', 'Sahipliğe göre sermaye yeterliliği oranı'), t('The ratio has dropped every January since 2023, so compare the same month across years.', 'Oran 2023’ten bu yana her ocakta düşüyor, bu yüzden farklı yılların aynı ayını karşılaştırın.'), byOwner('car'), {fmt: p1}),
    card(t(`Return on equity and inflation: ${who(group)}`, `Özkaynak kârlılığı ve enflasyon: ${who(group)}`), t('When the return is below inflation, profit alone does not keep up with rising prices. The next chart shows what happened to equity itself.', 'Kârlılık enflasyonun altındaysa, kâr tek başına fiyat artışlarına yetişmez. Sonraki grafik özkaynağın kendisine ne olduğunu gösterir.'), [{name: name('inflation'), color: '#d0701a', data: S[group].inflation}, {name: name('roe'), color: '#1f5fb0', data: S[group].roe, strong: true}], {zero: 1, fmt: p1}),
    card(t(`Did equity shrink in real terms? TL trillion, ${monthName(months[last()])} prices`, `Özkaynak reel olarak eridi mi? Trilyon TL, ${monthName(months[last()])} fiyatlarıyla`), t('Adjusted for consumer prices. New capital and securities gains booked directly in equity also raise it, and dividends lower it.', 'Tüketici fiyatlarıyla düzeltilmiştir. Yeni sermaye ve doğrudan özkaynağa yazılan menkul kıymet kazançları özkaynağı artırır, temettü azaltır.'), byOwner('realEquity'), {zero: 1, plain: 1, fmt: trillion}),
    card(t('Net interest income / assets, by owner', 'Sahipliğe göre net faiz geliri / aktifler'), t('Last 12 months, over average assets.', 'Son 12 ay, ortalama aktiflere oran.'), byOwner('nim'), {fmt: p1})],
};
const draw = (host, cards) => {
  host.innerHTML = `<div class="bm-charts">${cards.map((c, i) => `<section class="iv-card iv-mid"><h2 class="iv-h">${c.title}</h2>${c.head || ''}<div class="iv-key bm-key">${c.list.map((s) => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join('')}</div><div class="bm-line" data-chart="${i}"></div><p class="iv-note">${c.note}</p>${c.foot ? c.foot() : ''}</section>`).join('')}</div>`;
  $('bm-price')?.addEventListener('change', (e) => { price = e.target.value; render(); $('bm-price').focus({preventScroll: true}); });
  cards.forEach((c, i) => lines(host.querySelector(`[data-chart="${i}"]`), c.list, {...c.o, title: c.title}));
};

// ---- Overview ----
const TILES = [['real', 'credit'], ['npl', 'quality'], ['cover', 'quality'], ['ld', 'funding'], ['fxdep', 'funding'], ['car', 'capital'], ['roe', 'capital'], ['nim', 'capital']];
const spark = (a) => {
  const from = Math.max(0, last() - (range ? range * 12 : 999)), k = d3.range(from, last() + 1).filter((i) => ok(a[i])), x = d3.scaleLinear([from, last()], [3, 237]), y = d3.scaleLinear(d3.extent(k, (i) => a[i]), [40, 5]);
  return `<svg viewBox="0 0 240 44" preserveAspectRatio="none" aria-hidden="true"><path d="${d3.line().defined((i) => ok(a[i])).x((i) => x(i)).y((i) => y(a[i]))(d3.range(from, last() + 1)) || ''}" fill="none" stroke="${GROUP[group].color}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
};
const rankText = (k) => { const p = place(S[group][k], 1)[last()]; return !ok(p) ? '' : p >= 50 ? t(`Higher than in ${num(p, 0)}% of months since 2006`, `2006’dan bu yana ayların %${num(p, 0)}’${suffix(p)} yüksek`) : t(`Lower than in ${num(100 - p, 0)}% of months since 2006`, `2006’dan bu yana ayların %${num(100 - p, 0)}’${suffix(100 - p)} düşük`); };
// Turkish ablative with the possessive: %81'inden, %99'undan, %60'ından.
const suffix = (v) => { const n = Math.round(v), ones = ['', 'inden', 'sinden', 'ünden', 'ünden', 'inden', 'sından', 'sinden', 'inden', 'undan'], tens = {10: 'undan', 20: 'sinden', 30: 'undan', 40: 'ından', 50: 'sinden', 60: 'ından', 70: 'inden', 80: 'inden', 90: 'ından', 100: 'ünden'}; return n % 10 ? ones[n % 10] : tens[n] || 'ından'; };
const overview = (host) => {
  const i = last(), s = S[group];
  const cols = ['sector', 'state', 'private', 'foreign', 'participation'], rows = ['real', 'npl', 'cover', 'ld', 'fxdep', 'liquid', 'car', 'lev', 'roe', 'nim'];
  host.innerHTML = `<div class="bm-grid">${TILES.map(([k, to]) => { const v = s[k][i], was = s[k][i - 12]; return `<a class="bm-tile" href="#${to}"><h3>${name(k)}</h3><div class="bm-big">${ok(v) ? show(k, v) : '—'}</div><p>${ok(v) && ok(was) ? t(`${signed(v - was, SERIES[k].d ?? 1)} points in a year`, `bir yılda ${signed(v - was, SERIES[k].d ?? 1)} puan`) : ''}</p>${spark(s[k])}<p>${rankText(k)}</p></a>`; }).join('')}</div>
  <section class="iv-card iv-mid"><h2 class="iv-h">${t(`Bank groups side by side, ${monthName(months[i])}`, `Banka grupları yan yana, ${monthName(months[i])}`)}</h2><div class="iv-scroll" tabindex="0" role="region" aria-label="${t('Table', 'Tablo')}"><table class="iv-table"><thead><tr><th>${t('Indicator', 'Gösterge')}</th>${cols.map((g) => `<th>${who(g)}</th>`).join('')}</tr></thead><tbody>
  <tr><td>${t('Share of sector assets', 'Sektör aktiflerindeki pay')}</td>${cols.map((g) => `<td>${pc(X[g].assets[i] / X.sector.assets[i] * 100, 0)}</td>`).join('')}</tr>
  ${rows.map((k) => `<tr><td>${name(k)}</td>${cols.map((g) => `<td>${ok(S[g][k][i]) ? show(k, S[g][k][i]) : '—'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
  <p class="iv-note">${t('Participation banks also count in the three ownership groups.', 'Katılım bankaları üç sahiplik grubunun içinde de yer alır.')}</p></section>`;
};

// ---- Early warning ----
const LEVELS = [[0, '#e9eef4', '0–59', '#1f2328'], [60, '#f3cf8e', '60–79', '#1f2328'], [80, '#c2572b', '80–100', '#fff']];
const level = (p) => LEVELS.findLast((l) => p >= l[0]);
// Neighbouring months with the same colour, drawn as one block.
const runs = (a, from) => { const out = []; for (let k = from; k < a.length; k++) { if (!ok(a[k])) continue; const c = level(a[k])[1], l = out.at(-1); if (l && l[1] === k && l[2] === c) l[1] = k + 1; else out.push([k, k + 1, c]); } return out; };
const EVENTS = [['2008-09', 'Global financial crisis', 'Küresel finans krizi'], ['2018-08', 'Currency shock', 'Kur şoku'], ['2021-12', 'Currency crash and FX-protected deposits', 'Kur çöküşü ve kur korumalı mevduat'], ['2023-06', 'Policy U-turn', 'Politika dönüşü']];
const stress = (host) => {
  const p = P[group], i = last(), long = [...months, ...extra], from = months.indexOf(FROM), n = long.length - from;
  const strip = (a) => `<svg viewBox="0 0 ${n} 10" height="18" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">${runs(a, from).map(([x0, x1, c]) => `<rect x="${x0 - from}" width="${x1 - x0}" height="10" fill="${c}"/>`).join('')}</svg>`;
  const years = d3.range(2006, +long.at(-1).slice(0, 4) + 1, 5), mixed = extra.length ? t(` After ${monthName(months[i])}, the line uses weekly data where they exist and keeps the latest monthly value for the rest.`, ` ${monthName(months[i])} sonrasında çizgi, varsa haftalık verileri kullanır, diğer göstergelerde son aylık değeri korur.`) : '';
  host.innerHTML = `<section class="iv-card iv-mid" style="margin-top:0"><h2 class="iv-h">${t(`Average strain: ${who(group)}`, `Ortalama gerilme: ${who(group)}`)}</h2><div class="bm-line" id="bm-total"></div>
  <p class="iv-note">${t('The average of the six areas below, from 0 (calmest months since 2006) to 100 (most stretched). It is not a probability of a crisis.', 'Aşağıdaki altı alanın ortalaması: 0, 2006’dan bu yana en sakin ayları, 100 en gergin ayları gösterir. Bu bir kriz olasılığı değildir.')}${mixed} ${EVENTS.map((e, k) => !range || at(e[0]) >= at(months[i]) - range ? `${k + 1}: ${t(e[1], e[2])}, ${monthName(e[0])}.` : '').filter(Boolean).join(' ')}</p></section>
  <section class="iv-card iv-mid"><h2 class="iv-h">${t('Which indicators are stretched?', 'Hangi göstergeler gergin?')}</h2>
  <div class="bm-scale">${LEVELS.map((l, k) => `<span><i style="background:${l[1]}"></i>${[t('Normal', 'Normal'), t('Watch', 'Dikkat'), t('Stretched', 'Gergin')][k]} (${l[2]})</span>`).join('')}</div>
  ${Object.entries(DIMS).map(([d, label]) => `<h3 class="bm-dim">${t(...label)}</h3>${watch.filter((k) => SERIES[k].dim === d).map((k) => { const now = newest(group, k), v = now.v, q = p.now[k], l = ok(q) ? level(q) : null; return `<div class="bm-row" data-watch="${k}"><span>${name(k)}<small>${whenText(now)}</small></span><div class="bm-strip">${strip(p.long[k])}</div><span class="bm-now">${ok(v) ? show(k, v) : '—'}${l ? `<b style="background:${l[1]};color:${l[3]}">${num(q, 0)}</b>` : ''}</span></div>`; }).join('')}`).join('')}
  <div class="bm-row bm-yearrow" style="border:0"><span></span><div class="bm-strip bm-years">${years.map((y) => `<span style="left:${(y - 2006) * 12 / n * 100}%${y === 2006 ? ';transform:none' : ''}">${y}</span>`).join('')}</div><span></span></div>
  <p class="iv-note">${t('Each strip runs from January 2006 to today, and a gap at the end means that the monthly figure is not out yet. The date under each name is the date of the latest value. The number in the box says where that value stands among all months since then: 90 means riskier than in 90% of them.', 'Her şerit Ocak 2006’dan bugüne uzanır, sondaki boşluk henüz yayımlanmamış aylık verilerdir. Adın altındaki tarih, son değerin tarihidir. Kutudaki sayı, bu değerin o tarihten bu yana bütün aylar içindeki yerini gösterir: 90, ayların %90’ından daha riskli demektir.')}</p></section>
  <section class="iv-card iv-mid"><h2 class="iv-h">${t('What this page can and cannot tell you', 'Bu sayfa neyi söyler, neyi söylemez?')}</h2><ul class="bm-limits">
  <li>${t('It compares each indicator only with its own past. A calm past makes small changes look large.', 'Her göstergeyi yalnızca kendi geçmişiyle karşılaştırır. Geçmiş sakinse küçük değişimler büyük görünür.')}</li>
  <li>${t('Türkiye has had no systemic banking crisis since 2001, so I cannot test whether these indicators would announce one.', 'Türkiye 2001’den bu yana sistemik bir bankacılık krizi yaşamadı. Bu yüzden göstergelerin bir krizi önceden haber verip vermeyeceğini sınayamıyorum.')}</li>
  <li>${t('The ranking uses hindsight: it judges 2015 with data up to today.', 'Sıralama bugünün bilgisini kullanır: 2015’i bugüne kadarki verilerle değerlendirir.')}</li>
  <li>${t('All indicators in an area, and all six areas, count equally. That is a simple choice, not an estimate.', 'Bir alandaki göstergeler ve altı alan eşit ağırlıktadır. Bu basit bir tercih, bir tahmin değildir.')}</li>
  <li>${t('The data cover whole groups. Trouble in a single bank can stay hidden.', 'Veriler grupların toplamını gösterir. Tek bir bankadaki sorun gizli kalabilir.')}</li></ul></section>`;
  lines($('bm-total'), [{name: t('Average strain', 'Ortalama gerilme'), color: GROUP[group].color, data: p.longTotal, strong: true}], {axis: long, fmt: (v) => num(v, 0), title: t('Average strain', 'Ortalama gerilme'), from: FROM, events: EVENTS, domain: [0, 100]});
};

const lead = () => {
  let equity = '';
  const i = last(), s = S[group], when = monthName(months[i]), up = (a) => s[a][i] - s[a][i - 12], G = t(...GROUP[group].of), b = (v) => `<b>${v}</b>`;
  if (tab === 'stress') {
    const pos = P[group].now, hot = watch.filter((k) => pos[k] >= 80).sort((a, c) => pos[c] - pos[a]), names = hot.map((k) => b(name(k).toLocaleLowerCase(lang === 'tr' ? 'tr' : 'en').replace(/usd\/try/, 'USD/TRY')));
    const all = P[group].longTotal, i = all.length - 1, mean = all[i], long = [...months, ...extra], top = d3.greatest(d3.range(all.length).filter((k) => ok(all[k])), (k) => all[k]);
    const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} ${t('and', 've')} ${names.at(-1)}` : names[0];
    return t(`${hot.length ? `${hot.length} of ${watch.length} indicators ${hot.length === 1 ? 'is' : 'are'} stretched against their own history: ${list}.` : 'No indicator is stretched against its own history.'} ${ok(mean) ? `Average strain is ${b(num(mean, 0))} out of 100${top === i ? ', the highest since 2006' : `, below the peak of ${num(all[top], 0)} in ${monthName(long[top])}`}.` : ''}`,
      `${hot.length ? `${watch.length} göstergeden ${hot.length} tanesi kendi geçmişine göre gergin: ${list}.` : 'Hiçbir gösterge kendi geçmişine göre gergin değil.'} ${ok(mean) ? `Ortalama gerilme 100 üzerinden ${b(num(mean, 0))}${top === i ? ', 2006’dan bu yana en yüksek değer.' : `. En yüksek değer ${num(all[top], 0)} idi (${monthName(long[top])}).`}` : ''}`);
  }
  if (tab === 'pulse') {
    const e = end(), w = W[group], c = (k) => b(pc(w[k][e], 0));
    return t(`Week of ${dayName(weeks[e])}: loans are growing at a yearly rate of ${c('wAll')} without exchange-rate effects, against ${pc(w.wAll[e - 13], 0)} 13 weeks earlier. The bad-loan ratio is ${b(pc(w.npl[e], 2))}, ${signed(w.npl[e] - w.npl[e - 13], 2)} points in 13 weeks.`,
      `${dayName(weeks[e])} haftası: Krediler kur etkisinden arındırılmış olarak yıllık ${c('wAll')} hızla büyüyor. 13 hafta önce bu hız ${pc(w.wAll[e - 13], 0)} idi. Takipteki alacak oranı ${b(pc(w.npl[e], 2))}, 13 haftada ${signed(w.npl[e] - w.npl[e - 13], 2)} puan değişti.`);
  }
  if (tab === 'rates') {
    const e = fridays.length - 1, d = R.deposit[e], c = R.commercial[e], real = realRate('deposit', price)[e], q = pc(R.prices[price][e]), month = monthName(R.latest[price]);
    return t(`Week of ${dayName(fridays[e])}: banks lent to firms at ${b(pc(c))} and paid ${b(pc(d))} on new lira deposits, a gap of ${num(c - d)} points. The central bank’s funding cost them ${b(pc(R.funding[e]))}. ${{market: `Market participants expect ${q} inflation in 12 months`, firms: `Firms expect ${q} inflation in 12 months`, households: `Households expect ${q} inflation in 12 months`, past: `Inflation over the past 12 months was ${q}`}[price]} (${month}), which puts the real deposit rate at ${b(pc(real))}. The central bank publishes these rates only for the whole sector.`,
      `${dayName(fridays[e])} haftası: Bankalar firmalara ${b(pc(c))} faizle kredi verdi, yeni TL mevduata ${b(pc(d))} ödedi. Aradaki fark ${num(c - d)} puan. Merkez Bankası fonlamasının maliyeti ${b(pc(R.funding[e]))}. ${{market: 'Piyasa katılımcılarının 12 ay sonrası enflasyon beklentisi', firms: 'Firmaların 12 ay sonrası enflasyon beklentisi', households: 'Hanehalkının 12 ay sonrası enflasyon beklentisi', past: 'Son 12 ayın enflasyonu'}[price]} ${q} (${month}). Buna göre reel mevduat faizi ${b(pc(real))}. Merkez Bankası bu faizleri yalnızca sektörün tamamı için yayımlıyor.`);
  }
  if (tab === 'credit') return t(`${when}: loans grew by ${b(pc(s.nominal[i], 0))} in a year. Without exchange-rate effects and inflation, they ${s.real[i] < 0 ? 'shrank' : 'grew'} by ${b(pc(Math.abs(s.real[i])))}.`, `${when}: Krediler bir yılda ${b(pc(s.nominal[i], 0))} büyüdü. Kur ve enflasyon etkisi çıkarılınca ${b(pc(Math.abs(s.real[i])))} ${s.real[i] < 0 ? 'küçüldü' : 'büyüdü'}.`);
  if (tab === 'quality') return t(`${when}: ${b(pc(s.npl[i]))} of loans are bad, against ${pc(s.npl[i - 12])} a year earlier. Banks have set aside provisions for ${b(pc(s.cover[i], 0))} of them.`, `${when}: Kredilerin ${b(pc(s.npl[i]))} kadarı takipte. Bir yıl önce bu oran ${pc(s.npl[i - 12])} idi. Bankalar bunların ${b(pc(s.cover[i], 0))} kadarı için karşılık ayırdı.`);
  if (tab === 'funding') return t(`${when}: loans equal ${b(pc(s.ld[i], 0))} of deposits, and ${b(pc(s.fxdep[i], 0))} of deposits are in foreign currency or precious metals.`, `${when}: Krediler mevduatın ${b(pc(s.ld[i], 0))} kadarı. Mevduatın ${b(pc(s.fxdep[i], 0))} kadarı yabancı para veya kıymetli maden.`);
  if (tab === 'capital') {
    const e = s.realEquity, from = months.indexOf('2016-01'), top = d3.greatest(d3.range(from, months.length), (k) => e[k]), gap = (1 - e[i] / e[top]) * 100;
    equity = t(` In ${when} prices, equity is ${b(`TL ${num(e[i])} trillion`)}, ${top === i ? 'its highest level since 2016' : `${pc(gap, 0)} below its highest level since 2016 (${monthName(months[top])})`}.`, ` ${when} fiyatlarıyla özkaynak ${b(`${num(e[i])} trilyon TL`)}, ${top === i ? '2016’dan bu yana en yüksek düzeyinde' : `2016’dan bu yana en yüksek düzeyinin (${monthName(months[top])}) ${pc(gap, 0)} altında`}.`);
  }
  if (tab === 'capital') return t(`${when}: the capital adequacy ratio is ${b(pc(s.car[i]))}. Return on equity over 12 months is ${b(pc(s.roe[i]))}, ${s.realroe[i] < 0 ? 'below' : 'above'} inflation of ${pc(s.inflation[i])}.${equity}`, `${when}: Sermaye yeterliliği oranı ${b(pc(s.car[i]))}. 12 aylık özkaynak kârlılığı ${b(pc(s.roe[i]))}, yani ${pc(s.inflation[i])} olan enflasyonun ${s.realroe[i] < 0 ? 'altında' : 'üstünde'}.${equity}`);
  return t(`${G}, ${when}: real lending ${s.real[i] < 0 ? 'shrank' : 'grew'} by ${b(pc(Math.abs(s.real[i])))} in a year, and the bad-loan ratio ${up('npl') > 0 ? 'rose' : 'fell'} from ${pc(s.npl[i - 12])} to ${b(pc(s.npl[i]))}.${extra.length ? ` By ${dayName(weeks[end()], false)} it was ${b(pc(W[group].npl[end()]))}.` : ''}`, `${G}, ${when}: Krediler bir yılda reel olarak ${b(pc(Math.abs(s.real[i])))} ${s.real[i] < 0 ? 'küçüldü' : 'büyüdü'}. Takipteki alacak oranı ${pc(s.npl[i - 12])} düzeyinden ${b(pc(s.npl[i]))} düzeyine ${up('npl') > 0 ? 'çıktı' : 'indi'}.${extra.length ? ` ${dayName(weeks[end()], false)} haftasında ${b(pc(W[group].npl[end()]))} oldu.` : ''}`);
};
const render = () => {
  tab = ['overview', 'pulse', 'credit', 'rates', 'quality', 'funding', 'capital', 'stress'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
  document.querySelectorAll('[data-tab]').forEach((a) => { if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const tabs = $('bm-tabs'), on = tabs.querySelector('[aria-current]'); tabs.scrollLeft = on.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2;
  $('bm-tabs').setAttribute('aria-label', t('Sections', 'Bölümler')); $('bm-range').setAttribute('aria-label', t('Period', 'Dönem'));
  document.querySelectorAll('[data-range]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.range === range)));
  document.querySelectorAll('#bm-group option').forEach((o) => { o.textContent = o.dataset[lang]; }); $('bm-group').value = tab === 'rates' ? 'sector' : group; $('bm-group').disabled = tab === 'rates';
  $('bm-stamp').textContent = t(`Weekly data up to ${dayName(weeks[end()])}, monthly data up to ${monthName(months[last()])}, interest rates up to ${dayName(fridays.at(-1))}. Sources: BDDK and TCMB.`, `Haftalık veriler: ${dayName(weeks[end()])}. Aylık veriler: ${monthName(months[last()])}. Faizler: ${dayName(fridays.at(-1))}. Kaynaklar: BDDK ve TCMB.`);
  $('bm-lead').innerHTML = lead();
  const host = $('bm-view');
  if (tab === 'overview') overview(host); else if (tab === 'stress') stress(host); else draw(host, VIEWS[tab]());
};
const address = () => { const u = new URL(location.href); if (lang === 'tr') u.searchParams.set('lang', 'tr'); else u.searchParams.delete('lang'); if (group === 'sector') u.searchParams.delete('banks'); else u.searchParams.set('banks', group); history.replaceState(null, '', u); };
const language = () => {
  document.body.classList.toggle('iv-tr', lang === 'tr');
  document.title = `${TITLES[lang]} – Ata Can Bertay`;
  document.querySelectorAll('.quarto-title h1.title').forEach((h) => { h.textContent = TITLES[lang]; h.lang = lang; });
  document.querySelectorAll('.iv, .iv-credit').forEach((e) => { e.lang = lang; });
  document.querySelectorAll('[data-lang-set]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.langSet === lang)));
  render();
};

document.querySelector('.navbar a[href$="tools.html"]')?.classList.add('active');
document.getElementById('title-block-header')?.before(document.querySelector('.iv-back'));
const read = async (f) => { const r = await fetch(`bank-monitor/data/${f}.csv`, {cache: 'no-cache'}); if (!r.ok) throw new Error(f); return d3.csvParse(await r.text()); };
Promise.all([read('monthly'), read('macro'), read('weekly'), read('rates'), read('expectations')]).then(([rows, macro, byWeek, byFriday, expected]) => {
  months = [...new Set(rows.map((r) => r.month))];
  const v = (s) => s === '' || s === undefined ? null : +s, cols = rows.columns.slice(2), where = new Map(months.map((m, i) => [m, i]));
  const macroOf = new Map(macro.map((r) => [r.month, r]));
  X.macro = {usdtry: months.map((m) => v(macroOf.get(m).usdtry)), cpi: months.map((m) => v(macroOf.get(m).cpi))};
  X.prices = macro.filter((r) => r.cpi).map((r) => [r.month, +r.cpi]);
  fridays = byFriday.map((r) => r.date);
  for (const c of byFriday.columns.slice(1)) R[c] = byFriday.map((r) => v(r[c]));
  // Inflation for each week, by measure: the value of its month, or the latest one while that month is not out yet.
  R.prices = {past: fridays.map((d) => { const p = inflationOn(d); return ok(p) ? p * 100 : null; })};
  R.latest = {past: [fridays.at(-1).slice(0, 7), X.prices.at(-1)[0]].sort()[0]};
  for (const k of ['market', 'firms', 'households']) {
    const known = expected.filter((r) => r[k]), value = new Map(known.map((r) => [r.month, +r[k]])), end = known.at(-1).month;
    R.prices[k] = fridays.map((d) => { const m = d.slice(0, 7); return value.get(m > end ? end : m) ?? null; });
    R.latest[k] = [fridays.at(-1).slice(0, 7), end].sort()[0];
  }
  weeks = [...new Set(byWeek.map((r) => r.date))];
  const weekAt = new Map(weeks.map((d, i) => [d, i])), weekCols = byWeek.columns.slice(2);
  for (const g of Object.keys(GROUP)) Y[g] = Object.fromEntries(weekCols.map((c) => [c, weeks.map(() => null)]));
  for (const r of byWeek) for (const c of weekCols) Y[r.group][c][weekAt.get(r.date)] = v(r[c]);
  extra = [...new Set(weeks.map((d) => d.slice(0, 7)))].filter((m) => m > months.at(-1));
  for (const g of Object.keys(GROUP)) X[g] = Object.fromEntries(cols.map((c) => [c, months.map(() => null)]));
  for (const r of rows) if (X[r.group]) for (const c of cols) X[r.group][c][where.get(r.month)] = v(r[c]);
  for (const g of Object.keys(GROUP)) { S[g] = derive(g); W[g] = deriveWeek(g); }
  for (const g of Object.keys(GROUP)) P[g] = score(g);
  window.bankMonitor = {months, weeks, fridays, S, P, W, R};
  $('bm-group').addEventListener('change', (e) => { group = e.target.value; address(); render(); });
  document.querySelectorAll('[data-range]').forEach((b) => b.addEventListener('click', () => { range = +b.dataset.range; render(); }));
  document.querySelectorAll('[data-lang-set]').forEach((b) => b.addEventListener('click', () => { lang = b.dataset.langSet; try { localStorage.setItem('incomes-lang', lang); } catch {} address(); language(); }));
  // Change section without a reload. Quarto turns these links into full addresses, so go by their hash.
  document.addEventListener('click', (e) => { const a = e.target.closest('#bm-tabs a, #bm .bm-tile'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); history.pushState(null, '', a.hash); render(); if (a.classList.contains('bm-tile')) $('bm').scrollIntoView(); });
  addEventListener('popstate', render);
  language();
  let w = $('bm').clientWidth;
  new ResizeObserver(([e]) => { if (Math.abs(e.contentRect.width - w) > 1) { w = e.contentRect.width; render(); } }).observe($('bm'));
}).catch((e) => { console.error(e); $('bm').innerHTML = '<p class="iv-fail">The data did not load. Please refresh the page.</p>'; });
})();
