// Where a household's income falls in TÜİK's income distribution. Nothing typed here leaves the page.
// The data files are in turkiye-incomes/data/ and scripts/update_incomes.py refreshes them.
(() => {
const DATA = 'turkiye-incomes/data/';
const $ = (id) => document.getElementById(id);
const TITLES = {en: 'Where are you in Türkiye’s income distribution?', tr: 'Türkiye’nin gelir dağılımında neredesiniz?'};
let lang = new URLSearchParams(location.search).get('lang');
if (lang !== 'tr' && lang !== 'en') { try { lang = localStorage.getItem('incomes-lang'); } catch { lang = null; } }
if (lang !== 'tr') lang = 'en';
const t = (en, tr) => lang === 'tr' ? tr : en;
const num = (v, d = 0) => v.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-GB', {minimumFractionDigits: d, maximumFractionDigits: d});
const tl = (v) => `${num(v)} TL`;
const pct = (v) => t(`${v}%`, `%${v}`);
const MONTHS = {en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  tr: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']};
const month = (r) => `${MONTHS[lang][r.month - 1]} ${r.year}`;
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

// TÜİK gives the averages of 20 equal groups. Below the 95th percentile I place each average in the
// middle of its group and interpolate in logs. The 95% cut-off comes from a Pareto tail fitted to the top 10%.
const curve = (m) => {
  const b = Math.log2(m[19] / ((m[18] + m[19]) / 2));
  return [...m.slice(0, 19).map((v, i) => [2.5 + 5 * i, v]), [95, m[19] * (1 - b)]];
};
const rank = (x, pts) => {
  if (x >= pts[19][1]) return 95;
  if (x <= pts[0][1]) return Math.max(0, 2.5 * x / pts[0][1]);
  const i = pts.findIndex((p) => x <= p[1]), [a, u] = pts[i - 1], [c, v] = pts[i];
  return a + (c - a) * Math.log(x / u) / Math.log(v / u);
};
const cutoff = (q, pts) => {
  const i = pts.findIndex((p) => q <= p[0]), [a, u] = pts[i - 1], [c, v] = pts[i];
  return u * Math.exp(Math.log(v / u) * (q - a) / (c - a));
};

const MONEY = ['rk-income', 'rk-rent', 'rk-interest'];
let year, cpi, baseIndex, people, households, median;
const periods = () => {
  const last = cpi[cpi.length - 1], recent = cpi.slice(-12), list = [];
  list.push({id: 'last', name: t(`${month(last)} (latest)`, `${month(last)} (en son)`), of: month(last), index: last.index});
  if (recent.length === 12) list.push({id: 'avg12', name: t('Average of the last 12 months', 'Son 12 ayın ortalaması'), of: t('the last 12 months', 'son 12 ay'), index: mean(recent.map((r) => r.index))});
  list.push({id: 'base', name: t(`Average of ${year}`, `${year} ortalaması`), of: String(year), index: baseIndex});
  cpi.slice(0, -1).reverse().forEach((r) => list.push({id: `${r.year}-${r.month}`, name: month(r), of: month(r), index: r.index}));
  return list;
};
// 90.000, 90,000, 90 000 and 90.000,50 all read as ninety thousand.
const read = (s) => { const v = +s.trim().replace(/[.,]\d{1,2}$/, '').replace(/\D/g, ''); return Number.isFinite(v) && v < 1e11 ? v : 0; };
const options = (el, list, keep) => { el.replaceChildren(...list.map(([v, n]) => new Option(n, v))); el.value = list.some(([v]) => String(v) === keep) ? keep : list[0][0]; };

const draw = () => {
  // As TÜİK does: owners and rent-free households get the rent of their home, minus mortgage interest.
  const home = $('rk-home').value, owns = home !== 'rent', loan = home === 'loan';
  $('rk-rent-field').hidden = $('rk-rent-help').hidden = !owns;
  $('rk-interest-field').hidden = $('rk-int-en').hidden = $('rk-int-tr').hidden = !loan;
  const cash = read($('rk-income').value), rent = owns ? read($('rk-rent').value) : 0, interest = loan ? read($('rk-interest').value) : 0;
  const income = Math.max(0, cash + rent - interest), adults = +$('rk-adults').value, kids = +$('rk-kids').value;
  const period = periods().find((p) => p.id === $('rk-when').value), k = baseIndex / period.index;
  const size = 1 + 0.5 * (adults - 1) + 0.3 * kids, real = income * k, equiv = real * 12 / size;
  const p = rank(equiv, people), h = rank(real * 12, households), r = Math.min(94, Math.max(5, Math.round(p)));
  const has = cash > 0;
  $('rk-answer').innerHTML = !has ? t('Enter your household’s income to see where you are.', 'Yerinizi görmek için hanenizin gelirini girin.')
    : p >= 95 ? t('Your income is in the <b>highest 5%</b> in Türkiye.', 'Geliriniz Türkiye’de <b>en yüksek %5’in</b> içinde.')
    : p < 5 ? t('Your income is in the <b>lowest 5%</b> in Türkiye.', 'Geliriniz Türkiye’de <b>en düşük %5’in</b> içinde.')
    : t(`Your income is higher than that of about <b>${r}%</b> of people in Türkiye.`, `Türkiye’de her 100 kişiden yaklaşık <b>${r} kişinin</b> geliri sizinkinden düşük.`);
  const spot = p >= 95 ? [95, 99] : p < 5 ? [0, 4] : [r, r];
  $('rk-bar').replaceChildren(...Array.from({length: 100}, (_, i) => { const e = document.createElement('i'); if (has) e.className = i >= spot[0] && i <= spot[1] ? 'me' : i < spot[0] ? 'on' : ''; return e; }));
  if (has) { const m = document.createElement('em'); m.style.left = `${(spot[0] + spot[1] + 1) / 2}%`; $('rk-bar').append(m); }
  $('rk-bar').setAttribute('aria-label', $('rk-answer').textContent);
  $('rk-more').hidden = !has;
  if (has) {
    const hr = Math.min(94, Math.max(5, Math.round(h)));
    $('rk-house').textContent = h >= 95 ? t('Without adjusting for household size, your household is in the highest-income 5% of households.', 'Hanehalkı büyüklüğünü hesaba katmazsak haneniz en yüksek gelirli %5’lik hanehalkı grubunda.')
      : h < 5 ? t('Without adjusting for household size, your household is in the lowest-income 5% of households.', 'Hanehalkı büyüklüğünü hesaba katmazsak haneniz en düşük gelirli %5’lik hanehalkı grubunda.')
      : t(`Without adjusting for household size, your household’s income is higher than that of about ${hr}% of households.`, `Hanehalkı büyüklüğünü hesaba katmazsak her 100 haneden yaklaşık ${hr} hanenin geliri sizinkinden düşük.`);
    const change = 100 * (1 / k - 1), same = Math.abs(change) < 0.05;
    const moved = change > 0 ? t(`Prices in ${period.of} were ${pct(num(change, 1))} above the ${year} average.`, `${period.of} döneminde fiyatlar ${year} ortalamasının ${pct(num(change, 1))} üzerindeydi.`)
      : t(`Prices in ${period.of} were ${pct(num(-change, 1))} below the ${year} average.`, `${period.of} döneminde fiyatlar ${year} ortalamasının ${pct(num(-change, 1))} altındaydı.`);
    const steps = [
      ...(rent || interest ? [t(`${tl(cash)} plus ${tl(rent)} in rental value${interest ? `, minus ${tl(interest)} in mortgage interest,` : ''} makes ${tl(income)} a month.`, `${tl(cash)} gelire ${tl(rent)} kira değeri ekleyip${interest ? ` ${tl(interest)} kredi faizini düşünce` : ''} aylık gelir ${tl(income)} olur.`)]
        : owns ? [t('You have not entered a rent for your home yet, so this result is too low.', 'Konutunuzun kirasını henüz girmediniz, bu yüzden sonuç olduğundan düşük.')] : []),
      same ? t(`Your income is already at ${year} prices: ${tl(income)} a month.`, `Geliriniz zaten ${year} fiyatlarıyla: ayda ${tl(income)}.`)
        : `${moved} ${t(`So ${tl(income)} a month equals ${tl(real)} at ${year} prices.`, `Buna göre aylık ${tl(income)}, ${year} fiyatlarıyla ${tl(real)} eder.`)}`,
      t(`Over a year that makes ${tl(real * 12)}.`, `Bu, yılda ${tl(real * 12)} demektir.`),
      size === 1 ? t(`You live alone, so your equivalised income is the same: ${tl(equiv)}.`, `Tek kişilik bir hane olduğunuz için eşdeğer fert geliriniz de aynı: ${tl(equiv)}.`)
        : t(`TÜİK counts your household as ${num(size, 1)} people, so your equivalised income is ${tl(equiv)}.`, `TÜİK’in ölçeğinde hanenizin büyüklüğü ${num(size, 1)}. Buna göre eşdeğer fert geliriniz ${tl(equiv)}.`),
      t(`The median in Türkiye is ${tl(median)}. You have ${pct(num(100 * equiv / median))} of it.`, `Türkiye’de medyan gelir ${tl(median)}. Sizin geliriniz medyanın ${pct(num(100 * equiv / median))} düzeyinde.`)];
    $('rk-steps').replaceChildren(...steps.map((s) => { const li = document.createElement('li'); li.textContent = s; return li; }));
  }
  const nearest = (v) => { const u = v >= 1e5 ? 1000 : 500; return Math.round(v / u) * u; }, monthly = (v) => tl(nearest(v * size / 12 / k));
  $('rk-take').textContent = t(`Approximate net monthly income for a household like yours (${adults} aged 14 and over, ${kids} younger), at ${period.of} prices.${owns ? ' It includes the rental value of your home.' : ''}`,
    `Sizinki gibi bir hane için (14 yaş ve üzeri ${adults} kişi, daha küçük ${kids} çocuk) yaklaşık net aylık gelir, ${period.of} fiyatlarıyla.${owns ? ' Konutunuzun kira değeri dahildir.' : ''}`);
  $('rk-cuts').innerHTML = [[t('Higher than 20% of people', 'Her 100 kişiden 20’sinin üzerinde'), cutoff(20, people)], [t('Median: the middle', 'Medyan: tam orta'), median], [t('Highest 20% starts at', 'En yüksek %20’nin başladığı yer'), cutoff(80, people)],
    [t('Highest 10% starts at', 'En yüksek %10’un başladığı yer'), cutoff(90, people)], [t('Highest 5% starts at', 'En yüksek %5’in başladığı yer'), people[19][1]]].map(([n, v]) => `<tr><td>${n}</td><td>${monthly(v)}</td></tr>`).join('');
};
const language = () => {
  document.body.classList.toggle('iv-tr', lang === 'tr');
  document.title = `${TITLES[lang]} – Ata Can Bertay`;
  document.querySelectorAll('.quarto-title h1.title').forEach((h) => { h.textContent = TITLES[lang]; h.lang = lang; });
  document.querySelectorAll('.iv, .iv-credit').forEach((e) => { e.lang = lang; });
  document.querySelectorAll('[data-lang-set]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.langSet === lang)));
  document.querySelectorAll('[data-v=baseYear]').forEach((e) => { e.textContent = year; });
  const last = cpi[cpi.length - 1];
  $('rk-stamp').textContent = t(`Incomes: TÜİK ${year}. Prices: up to ${month(last)}.`, `Gelirler: TÜİK ${year}. Fiyatlar: ${month(last)} itibarıyla.`);
  options($('rk-when'), periods().map((p) => [p.id, p.name]), $('rk-when').value);
  $('rk-income').placeholder = num(90000);
  options($('rk-home'), [['rent', t('We rent it', 'Kiracıyız')], ['own', t('We own it, no mortgage', 'Bizim, kredi borcu yok')], ['loan', t('We own it, with a mortgage', 'Bizim, kredi borcu var')], ['free', t('We live in it rent-free', 'Kira ödemeden oturuyoruz')]], $('rk-home').value);
  MONEY.forEach((id) => { const v = read($(id).value); if (v) $(id).value = num(v); });
  draw();
};

const table = async (f) => {
  const r = await fetch(`${DATA}${f}.csv`, {cache: 'no-cache'}); if (!r.ok) throw new Error(f);
  const [head, ...rows] = (await r.text()).trim().split(/\r?\n/).map((l) => l.split(','));
  return rows.map((c) => Object.fromEntries(head.map((h, i) => [h, +c[i]])));
};
document.querySelector('.navbar a[href$="tools.html"]')?.classList.add('active');
document.getElementById('title-block-header')?.before(document.querySelector('.iv-back'));
Promise.all(['tuik_people', 'tuik_households', 'cpi_monthly'].map(table)).then(([ppl, hh, prices]) => {
  year = Math.max(...ppl.map((r) => r.income_year));
  const latest = (rows) => rows.filter((r) => r.income_year === year).sort((a, b) => a.vigintile - b.vigintile);
  cpi = prices.filter((r) => r.year >= year);
  const base = cpi.filter((r) => r.year === year).map((r) => r.index);
  if (latest(ppl).length !== 20 || latest(hh).length !== 20 || base.length !== 12) throw new Error('data incomplete');
  baseIndex = mean(base); people = curve(latest(ppl).map((r) => r.mean_tl)); households = curve(latest(hh).map((r) => r.mean_tl)); median = latest(ppl)[0].median_all_tl;
  options($('rk-adults'), Array.from({length: 10}, (_, i) => [i + 1, i + 1])); options($('rk-kids'), Array.from({length: 9}, (_, i) => [i, i]));
  $('rk-form').addEventListener('input', draw);
  $('rk-form').addEventListener('submit', (e) => e.preventDefault());
  MONEY.forEach((id) => $(id).addEventListener('change', () => { const v = read($(id).value); $(id).value = v ? num(v) : ''; draw(); }));
  document.querySelectorAll('[data-lang-set]').forEach((b) => b.addEventListener('click', () => {
    lang = b.dataset.langSet;
    try { localStorage.setItem('incomes-lang', lang); } catch {}
    const url = new URL(location.href);
    if (lang === 'tr') url.searchParams.set('lang', 'tr'); else url.searchParams.delete('lang');
    history.replaceState(null, '', url);
    language();
  }));
  language();
}).catch((e) => { console.error(e); $('rank').innerHTML = '<p class="iv-fail">The data did not load. Please refresh the page.</p>'; });
})();
