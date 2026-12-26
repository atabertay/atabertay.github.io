// Turkish Banking Monitor: BDDK's monthly data by bank group. Data: bank-monitor/data (scripts/update_banks.py).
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
  nplConsumer: {en: 'Consumer loans', tr: 'Tüketici kredileri'}, nplCards: {en: 'Credit cards', tr: 'Bireysel kredi kartları'}, nplSme: {en: 'SME loans', tr: 'KOBİ kredileri'},
  shConsumer: {en: 'Consumer loans', tr: 'Tüketici kredileri'}, shCards: {en: 'Credit cards', tr: 'Bireysel kredi kartları'}, shSme: {en: 'SME loans', tr: 'KOBİ kredileri'}, shOther: {en: 'Other business loans', tr: 'Diğer ticari krediler'},
};
const DIMS = {credit: ['Lending', 'Krediler'], quality: ['Asset quality', 'Aktif kalitesi'], funding: ['Funding and liquidity', 'Fonlama ve likidite'], capital: ['Capital', 'Sermaye'], profit: ['Profit', 'Kârlılık'], market: ['Exchange rate', 'Döviz kuru']};
const FROM = '2006-01';  // the comparison starts after the clean-up of the 2001 crisis

let months, X = {}, S = {}, P = {}, group = GROUP[query.get('banks')] ? query.get('banks') : 'sector', range = 10, tab;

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
  out.usd = make((i) => i < 12 ? null : (usd[i] / usd[i - 12] - 1) * 100);
  const bad = (a, b) => make((i) => ok(a[i]) && ok(b[i]) && a[i] + b[i] > 0 ? a[i] / (a[i] + b[i]) * 100 : null);
  out.nplConsumer = bad(x.npl_consumer, x.consumer); out.nplCards = bad(x.npl_cards, x.cards); out.nplSme = bad(x.npl_sme, x.sme);
  out.shConsumer = make((i) => x.consumer[i] / L[i] * 100); out.shCards = make((i) => x.cards[i] / L[i] * 100); out.shSme = make((i) => ok(x.sme[i]) ? x.sme[i] / L[i] * 100 : null);
  out.shOther = make((i) => ok(out.shSme[i]) ? 100 - out.shConsumer[i] - out.shCards[i] - out.shSme[i] : null);
  return out;
};
// Where a month stands among all months since 2006, from 0 (calmest) to 100 (most stretched).
const place = (a, sign) => {
  const from = months.indexOf(FROM), pool = a.slice(from).filter(ok).sort(d3.ascending), n = pool.length;
  return a.map((v, i) => { if (i < from || !ok(v)) return null; const p = (d3.bisectLeft(pool, v) + d3.bisectRight(pool, v)) / 2 / n * 100; return sign > 0 ? p : 100 - p; });
};
const watch = Object.keys(SERIES).filter((k) => SERIES[k].bad);
const score = (g) => {
  const p = Object.fromEntries(watch.map((k) => [k, place(S[g][k], SERIES[k].bad)])), dims = {};
  for (const d of Object.keys(DIMS)) dims[d] = months.map((m, i) => { const v = watch.filter((k) => SERIES[k].dim === d).map((k) => p[k][i]).filter(ok); return v.length ? d3.mean(v) : null; });
  p.total = months.map((m, i) => { const v = Object.values(dims).map((a) => a[i]); return v.every(ok) ? d3.mean(v) : null; });
  p.dims = dims; return p;
};
const last = () => months.length - 1;
const show = (k, v) => SERIES[k].points ? signed(v, SERIES[k].d ?? 1) : pc(v, SERIES[k].d ?? 1);
const name = (k) => t(SERIES[k].en, SERIES[k].tr), who = (g) => t(GROUP[g].en, GROUP[g].tr);

// ---- Line chart with a reading aid ----
const lines = (box, list, o = {}) => {
  const W = box.clientWidth, H = W < 560 ? 270 : 310, m = {l: 46, r: 10, t: 12, b: 26}, start = range ? at(months[last()]) - range : at(o.from || '2005-01');
  const keep = months.map((k, i) => i).filter((i) => at(months[i]) >= start), values = list.flatMap((s) => keep.map((i) => s.data[i]).filter(ok));
  if (o.zero) values.push(0);
  const x = d3.scaleLinear([Math.max(start, d3.min(keep, (i) => at(months[i]))), at(months[last()])], [m.l, W - m.r]), y = o.domain ? d3.scaleLinear(o.domain, [H - m.b, m.t]) : d3.scaleLinear(d3.extent(values), [H - m.b, m.t]).nice(5);
  const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', `${o.title}. ${list.map((s) => { const i = d3.max(keep.filter((k) => ok(s.data[k]))); return i === undefined ? '' : `${s.name}: ${o.fmt(s.data[i])}`; }).join(', ')}`);
  for (const v of y.ticks(5)) {
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(v)).attr('y2', y(v)).attr('stroke', v === 0 ? '#59636f' : 'var(--cds-chart-grid)');
    svg.append('text').attr('class', 'tick').attr('x', m.l - 7).attr('y', y(v) + 4).attr('text-anchor', 'end').text((o.domain ? num : pc)(v, y.ticks(5).some((k) => k % 1) ? 1 : 0));
  }
  const span = x.domain()[1] - x.domain()[0], step = Math.max(1, Math.ceil(span / (W / 62)));
  for (const v of d3.range(Math.ceil(x.domain()[0]), x.domain()[1] + 0.01)) if ((Math.floor(x.domain()[1]) - v) % step === 0) {
    svg.append('line').attr('x1', x(v)).attr('x2', x(v)).attr('y1', H - m.b).attr('y2', H - m.b + 4).attr('stroke', '#9aa3ad');
    svg.append('text').attr('class', 'tick').attr('x', x(v)).attr('y', H - 7).attr('text-anchor', x(v) > W - 24 ? 'end' : 'middle').text(v);
  }
  (o.events || []).forEach(([when], i) => {
    if (at(when) < x.domain()[0]) return;
    svg.append('line').attr('x1', x(at(when))).attr('x2', x(at(when))).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#59636f').attr('stroke-dasharray', '2 4');
    svg.append('text').attr('class', 'tick').attr('x', x(at(when)) + 4).attr('y', m.t + 8).text(i + 1);
  });
  for (const s of list) svg.append('path').attr('data-line', s.name).attr('fill', 'none').attr('stroke', s.color).attr('stroke-width', s.strong ? 3 : 2).attr('stroke-linejoin', 'round').attr('stroke-dasharray', s.dash || null)
    .attr('d', d3.line().defined((i) => ok(s.data[i])).x((i) => x(at(months[i]))).y((i) => y(s.data[i]))(keep));
  const guide = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#59636f').attr('opacity', 0), tip = document.createElement('div');
  tip.className = 'iv-tip'; tip.setAttribute('role', 'status');
  const hide = () => { tip.style.opacity = 0; guide.attr('opacity', 0); };
  const move = (ev) => {
    const px = d3.pointer(ev, svg.node())[0], i = keep[d3.minIndex(keep, (k) => Math.abs(x(at(months[k])) - px))], c = x(at(months[i]));
    tip.innerHTML = `<b>${monthName(months[i])}</b>` + list.filter((s) => ok(s.data[i])).map((s) => `<span><em style="font-style:normal"><i style="background:${s.color}"></i>${s.name}</em><strong>${o.fmt(s.data[i])}</strong></span>`).join('');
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

const VIEWS = {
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
    card(t(`Return on equity and inflation: ${who(group)}`, `Özkaynak kârlılığı ve enflasyon: ${who(group)}`), t('When the return is below inflation, banks’ equity shrinks in real terms unless owners add capital.', 'Kârlılık enflasyonun altındaysa, ortaklar sermaye eklemedikçe bankaların özkaynağı reel olarak erir.'), [{name: name('inflation'), color: '#d0701a', data: S[group].inflation}, {name: name('roe'), color: '#1f5fb0', data: S[group].roe, strong: true}], {zero: 1, fmt: p1}),
    card(t('Net interest income / assets, by owner', 'Sahipliğe göre net faiz geliri / aktifler'), t('Last 12 months, over average assets.', 'Son 12 ay, ortalama aktiflere oran.'), byOwner('nim'), {fmt: p1})],
};
const draw = (host, cards) => {
  host.innerHTML = `<div class="bm-charts">${cards.map((c, i) => `<section class="iv-card iv-mid"><h2 class="iv-h">${c.title}</h2><div class="iv-key bm-key">${c.list.map((s) => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join('')}</div><div class="bm-line" data-chart="${i}"></div><p class="iv-note">${c.note}</p></section>`).join('')}</div>`;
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
  const p = P[group], i = last(), from = months.indexOf(FROM), n = months.length - from;
  const strip = (a) => `<svg viewBox="0 0 ${n} 10" height="18" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">${runs(a, from).map(([x0, x1, c]) => `<rect x="${x0 - from}" width="${x1 - x0}" height="10" fill="${c}"/>`).join('')}</svg>`;
  const years = d3.range(2006, +months[i].slice(0, 4) + 1, 5);
  host.innerHTML = `<section class="iv-card iv-mid" style="margin-top:0"><h2 class="iv-h">${t(`Average strain: ${who(group)}`, `Ortalama gerilme: ${who(group)}`)}</h2><div class="bm-line" id="bm-total"></div>
  <p class="iv-note">${t('The average of the six areas below, from 0 (calmest months since 2006) to 100 (most stretched). It is not a probability of a crisis.', 'Aşağıdaki altı alanın ortalaması: 0, 2006’dan bu yana en sakin ayları, 100 en gergin ayları gösterir. Bu bir kriz olasılığı değildir.')} ${EVENTS.map((e, k) => !range || at(e[0]) >= at(months[i]) - range ? `${k + 1}: ${t(e[1], e[2])}, ${monthName(e[0])}.` : '').filter(Boolean).join(' ')}</p></section>
  <section class="iv-card iv-mid"><h2 class="iv-h">${t('Which indicators are stretched?', 'Hangi göstergeler gergin?')}</h2>
  <div class="bm-scale">${LEVELS.map((l, k) => `<span><i style="background:${l[1]}"></i>${[t('Normal', 'Normal'), t('Watch', 'Dikkat'), t('Stretched', 'Gergin')][k]} (${l[2]})</span>`).join('')}</div>
  ${Object.entries(DIMS).map(([d, label]) => `<h3 class="bm-dim">${t(...label)}</h3>${watch.filter((k) => SERIES[k].dim === d).map((k) => { const v = S[group][k][i], q = p[k][i], l = ok(q) ? level(q) : null; return `<div class="bm-row" data-watch="${k}"><span>${name(k)}</span><div class="bm-strip">${strip(p[k])}</div><span class="bm-now">${ok(v) ? show(k, v) : '—'}${l ? `<b style="background:${l[1]};color:${l[3]}">${num(q, 0)}</b>` : ''}</span></div>`; }).join('')}`).join('')}
  <div class="bm-row bm-yearrow" style="border:0"><span></span><div class="bm-strip bm-years">${years.map((y) => `<span style="left:${(y - 2006) * 12 / n * 100}%${y === 2006 ? ';transform:none' : ''}">${y}</span>`).join('')}</div><span></span></div>
  <p class="iv-note">${t('Each strip runs from January 2006 to the latest month. The number in the box says where the latest value stands among all months since then: 90 means riskier than in 90% of them.', 'Her şerit Ocak 2006’dan son aya uzanır. Kutudaki sayı, son değerin o tarihten bu yana bütün aylar içindeki yerini gösterir: 90, ayların %90’ından daha riskli demektir.')}</p></section>
  <section class="iv-card iv-mid"><h2 class="iv-h">${t('What this page can and cannot tell you', 'Bu sayfa neyi söyler, neyi söylemez?')}</h2><ul class="bm-limits">
  <li>${t('It compares each indicator only with its own past. A calm past makes small changes look large.', 'Her göstergeyi yalnızca kendi geçmişiyle karşılaştırır. Geçmiş sakinse küçük değişimler büyük görünür.')}</li>
  <li>${t('Türkiye has had no systemic banking crisis since 2001, so I cannot test whether these indicators would announce one.', 'Türkiye 2001’den bu yana sistemik bir bankacılık krizi yaşamadı. Bu yüzden göstergelerin bir krizi önceden haber verip vermeyeceğini sınayamıyorum.')}</li>
  <li>${t('The ranking uses hindsight: it judges 2015 with data up to today.', 'Sıralama bugünün bilgisini kullanır: 2015’i bugüne kadarki verilerle değerlendirir.')}</li>
  <li>${t('All indicators in an area, and all six areas, count equally. That is a simple choice, not an estimate.', 'Bir alandaki göstergeler ve altı alan eşit ağırlıktadır. Bu basit bir tercih, bir tahmin değildir.')}</li>
  <li>${t('The data cover whole groups. Trouble in a single bank can stay hidden.', 'Veriler grupların toplamını gösterir. Tek bir bankadaki sorun gizli kalabilir.')}</li></ul></section>`;
  lines($('bm-total'), [{name: t('Average strain', 'Ortalama gerilme'), color: GROUP[group].color, data: p.total, strong: true}], {fmt: (v) => num(v, 0), title: t('Average strain', 'Ortalama gerilme'), from: FROM, events: EVENTS, domain: [0, 100]});
};

const lead = () => {
  const i = last(), s = S[group], when = monthName(months[i]), up = (a) => s[a][i] - s[a][i - 12], G = t(...GROUP[group].of), b = (v) => `<b>${v}</b>`;
  if (tab === 'stress') {
    const hot = watch.filter((k) => P[group][k][i] >= 80).sort((a, c) => P[group][c][i] - P[group][a][i]), names = hot.map((k) => b(name(k).toLocaleLowerCase(lang === 'tr' ? 'tr' : 'en').replace(/usd\/try/, 'USD/TRY')));
    const all = P[group].total, mean = all[i], top = d3.greatest(d3.range(all.length).filter((k) => ok(all[k])), (k) => all[k]);
    const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} ${t('and', 've')} ${names.at(-1)}` : names[0];
    return t(`${hot.length ? `${hot.length} of ${watch.length} indicators ${hot.length === 1 ? 'is' : 'are'} stretched against their own history: ${list}.` : 'No indicator is stretched against its own history.'} ${ok(mean) ? `Average strain is ${b(num(mean, 0))} out of 100${top === i ? ', the highest since 2006' : `, below the peak of ${num(all[top], 0)} in ${monthName(months[top])}`}.` : ''}`,
      `${hot.length ? `${watch.length} göstergeden ${hot.length} tanesi kendi geçmişine göre gergin: ${list}.` : 'Hiçbir gösterge kendi geçmişine göre gergin değil.'} ${ok(mean) ? `Ortalama gerilme 100 üzerinden ${b(num(mean, 0))}${top === i ? ', 2006’dan bu yana en yüksek değer.' : `. En yüksek değer ${num(all[top], 0)} idi (${monthName(months[top])}).`}` : ''}`);
  }
  if (tab === 'credit') return t(`${when}: loans grew by ${b(pc(s.nominal[i], 0))} in a year. Without exchange-rate effects and inflation, they ${s.real[i] < 0 ? 'shrank' : 'grew'} by ${b(pc(Math.abs(s.real[i])))}.`, `${when}: Krediler bir yılda ${b(pc(s.nominal[i], 0))} büyüdü. Kur ve enflasyon etkisi çıkarılınca ${b(pc(Math.abs(s.real[i])))} ${s.real[i] < 0 ? 'küçüldü' : 'büyüdü'}.`);
  if (tab === 'quality') return t(`${when}: ${b(pc(s.npl[i]))} of loans are bad, against ${pc(s.npl[i - 12])} a year earlier. Banks have set aside provisions for ${b(pc(s.cover[i], 0))} of them.`, `${when}: Kredilerin ${b(pc(s.npl[i]))} kadarı takipte. Bir yıl önce bu oran ${pc(s.npl[i - 12])} idi. Bankalar bunların ${b(pc(s.cover[i], 0))} kadarı için karşılık ayırdı.`);
  if (tab === 'funding') return t(`${when}: loans equal ${b(pc(s.ld[i], 0))} of deposits, and ${b(pc(s.fxdep[i], 0))} of deposits are in foreign currency or precious metals.`, `${when}: Krediler mevduatın ${b(pc(s.ld[i], 0))} kadarı. Mevduatın ${b(pc(s.fxdep[i], 0))} kadarı yabancı para veya kıymetli maden.`);
  if (tab === 'capital') return t(`${when}: the capital adequacy ratio is ${b(pc(s.car[i]))}. Return on equity over 12 months is ${b(pc(s.roe[i]))}, ${s.realroe[i] < 0 ? 'below' : 'above'} inflation of ${pc(s.inflation[i])}.`, `${when}: Sermaye yeterliliği oranı ${b(pc(s.car[i]))}. 12 aylık özkaynak kârlılığı ${b(pc(s.roe[i]))}, yani ${pc(s.inflation[i])} olan enflasyonun ${s.realroe[i] < 0 ? 'altında' : 'üstünde'}.`);
  return t(`${G}, ${when}: real lending ${s.real[i] < 0 ? 'shrank' : 'grew'} by ${b(pc(Math.abs(s.real[i])))} in a year, and the bad-loan ratio ${up('npl') > 0 ? 'rose' : 'fell'} from ${pc(s.npl[i - 12])} to ${b(pc(s.npl[i]))}.`, `${G}, ${when}: Krediler bir yılda reel olarak ${b(pc(Math.abs(s.real[i])))} ${s.real[i] < 0 ? 'küçüldü' : 'büyüdü'}. Takipteki alacak oranı ${pc(s.npl[i - 12])} düzeyinden ${b(pc(s.npl[i]))} düzeyine ${up('npl') > 0 ? 'çıktı' : 'indi'}.`);
};
const render = () => {
  tab = ['overview', 'credit', 'quality', 'funding', 'capital', 'stress'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
  document.querySelectorAll('[data-tab]').forEach((a) => { if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const tabs = $('bm-tabs'), on = tabs.querySelector('[aria-current]'); tabs.scrollLeft = on.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2;
  $('bm-tabs').setAttribute('aria-label', t('Sections', 'Bölümler')); $('bm-range').setAttribute('aria-label', t('Period', 'Dönem'));
  document.querySelectorAll('[data-range]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.range === range)));
  document.querySelectorAll('#bm-group option').forEach((o) => { o.textContent = o.dataset[lang]; }); $('bm-group').value = group;
  $('bm-stamp').textContent = t(`Data up to ${monthName(months[last()])}. Source: BDDK.`, `Son veri: ${monthName(months[last()])}. Kaynak: BDDK.`);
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
Promise.all([read('monthly'), read('macro')]).then(([rows, macro]) => {
  months = macro.map((r) => r.month);
  const v = (s) => s === '' || s === undefined ? null : +s, cols = rows.columns.slice(2), where = new Map(months.map((m, i) => [m, i]));
  X.macro = {usdtry: macro.map((r) => v(r.usdtry)), cpi: macro.map((r) => v(r.cpi))};
  for (const g of Object.keys(GROUP)) X[g] = Object.fromEntries(cols.map((c) => [c, months.map(() => null)]));
  for (const r of rows) if (X[r.group]) for (const c of cols) X[r.group][c][where.get(r.month)] = v(r[c]);
  for (const g of Object.keys(GROUP)) S[g] = derive(g);
  for (const g of Object.keys(GROUP)) P[g] = score(g);
  window.bankMonitor = {months, S, P};
  $('bm-group').addEventListener('change', (e) => { group = e.target.value; address(); render(); });
  document.querySelectorAll('[data-range]').forEach((b) => b.addEventListener('click', () => { range = +b.dataset.range; render(); }));
  document.querySelectorAll('[data-lang-set]').forEach((b) => b.addEventListener('click', () => { lang = b.dataset.langSet; try { localStorage.setItem('incomes-lang', lang); } catch {} address(); language(); }));
  // Change section without jumping down the page.
  document.addEventListener('click', (e) => { const a = e.target.closest('#bm a[href^="#"]'); if (!a) return; e.preventDefault(); history.pushState(null, '', a.getAttribute('href')); render(); if (a.classList.contains('bm-tile')) $('bm').scrollIntoView(); });
  addEventListener('popstate', render);
  language();
  let w = $('bm').clientWidth;
  new ResizeObserver(([e]) => { if (Math.abs(e.contentRect.width - w) > 1) { w = e.contentRect.width; render(); } }).observe($('bm'));
}).catch((e) => { console.error(e); $('bm').innerHTML = '<p class="iv-fail">The data did not load. Please refresh the page.</p>'; });
})();
