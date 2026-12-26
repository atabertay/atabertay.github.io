// CBRT output gap forecasts by Inflation Report against the latest estimate.
// Data: output-gap/data/forecasts.csv and realised.csv, read by hand from the reports' charts.
(() => {
const DATA = 'output-gap/data/';
const $ = (id) => document.getElementById(id);
const TITLES = {en: 'Output gap: forecasts and outcomes since the U-turn', tr: 'Çıktı açığı: politika dönüşünden bu yana tahminler ve gerçekleşmeler'};
let lang = new URLSearchParams(location.search).get('lang');
if (lang !== 'tr' && lang !== 'en') { try { lang = localStorage.getItem('incomes-lang'); } catch { lang = null; } }
if (lang !== 'tr') lang = 'en';
const t = (en, tr) => lang === 'tr' ? tr : en;
const num = (v, d = 1) => { const r = Number(Math.abs(v).toFixed(d)); return (v < 0 && r > 0 ? '−' : '') + r.toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-GB', {minimumFractionDigits: d, maximumFractionDigits: d}); };
const signed = (v, d = 1) => (v > 0 && Number(v.toFixed(d)) > 0 ? '+' : '') + num(v, d);
const pc = (v, d = 1) => t(`${num(v, d)}%`, v < 0 ? `−%${num(-v, d)}` : `%${num(v, d)}`);
const at = (q) => +q.slice(0, 4) + (+q.slice(5) - 0.5) / 4;  // the middle of the quarter
const quarter = (q) => t(`Q${q.slice(5)} ${q.slice(0, 4)}`, `${q.slice(0, 4)} ${q.slice(5)}. çeyrek`);
const day = (s) => { const d = new Date(s + 'T00:00:00Z'), y = d.getUTCFullYear(); return y + (d - Date.UTC(y, 0, 1)) / (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)); };
const EVENTS = [day('2023-05-14'), day('2023-06-03'), day('2024-03-31'), day('2026-02-28'), [day('2028-03-01'), day('2028-05-14')]];
const RANGE = [2023, 2029.75];

let reports, real, byQuarter, mode = 'all', timer = null;
const latest = () => reports.length - 1;
const picked = () => typeof mode === 'number' ? mode : mode === 'latest' ? latest() : null;
const shown = (i) => mode === 'all' ? true : mode === 'year' ? i === 0 || i === latest() || /-I$/.test(reports[i].name) : i === picked();
const shade = (i) => d3.interpolateRgb('#c3cedc', '#12406f')(i / latest());

const setMode = (m) => { mode = m; draw(); };
const stop = () => { clearInterval(timer); timer = null; label(); };
const label = () => { $('og-play').textContent = timer ? t('Pause', 'Durdur') : t('Play', 'Oynat'); };
const play = () => {
  if (timer) return stop();
  let i = picked() === null || picked() === latest() ? 0 : picked() + 1;
  setMode(i);
  timer = setInterval(() => { if (i >= latest()) return stop(); setMode(++i); }, 1300);
  label();
};

const chart = () => {
  const box = $('og-chart'), W = box.clientWidth, narrow = W < 560, H = narrow ? 380 : 440, m = {l: 34, r: 6, t: 30, b: 28};
  const x = d3.scaleLinear(RANGE, [m.l, W - m.r]), y = d3.scaleLinear([-3.3, 3.9], [H - m.b, m.t]);
  const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img')
    .attr('aria-label', t('Line chart of output gap forecasts in each Inflation Report and the latest estimate of the outcome.', 'Her Enflasyon Raporu’ndaki çıktı açığı tahminleri ile en son gerçekleşme tahminini gösteren çizgi grafik.'));
  svg.append('clipPath').attr('id', 'og-clip').append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b);
  for (const v of d3.range(-3, 4)) {
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(v)).attr('y2', y(v)).attr('stroke', v ? 'var(--cds-chart-grid)' : '#59636f');
    svg.append('text').attr('class', 'tick').attr('x', m.l - 8).attr('y', y(v) + 4).attr('text-anchor', 'end').text(num(v, 0));
  }
  for (const v of d3.range(2023, 2030)) {
    svg.append('line').attr('x1', x(v)).attr('x2', x(v)).attr('y1', H - m.b).attr('y2', H - m.b + 5).attr('stroke', '#9aa3ad');
    svg.append('text').attr('class', 'tick').attr('x', x(Math.min(v + 0.5, (v + RANGE[1]) / 2))).attr('y', H - 8).attr('text-anchor', 'middle').text(narrow ? `’${String(v).slice(2)}` : v);
  }
  const plot = svg.append('g').attr('clip-path', 'url(#og-clip)');
  plot.append('path').attr('fill', 'var(--band)').attr('opacity', 0.65).attr('d', d3.area((d) => x(at(d.quarter)), (d) => y(d.low), (d) => y(d.high))(real));
  let last = -99;
  EVENTS.forEach((e, i) => {
    const span = Array.isArray(e), c = span ? (x(e[0]) + x(e[1])) / 2 : x(e);
    if (span) svg.append('rect').attr('x', x(e[0])).attr('width', x(e[1]) - x(e[0])).attr('y', m.t).attr('height', H - m.t - m.b).attr('fill', '#59636f').attr('opacity', 0.13);
    else svg.append('line').attr('x1', c).attr('x2', c).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#59636f').attr('stroke-dasharray', '2 4');
    const cx = Math.max(c, last + 21); last = cx;
    svg.append('circle').attr('cx', cx).attr('cy', m.t - 14).attr('r', 9).attr('fill', '#59636f');
    svg.append('text').attr('x', cx).attr('y', m.t - 10).attr('text-anchor', 'middle').style('fill', '#fff').style('font-size', '11.5px').text(i + 1);
  });
  const line = d3.line((d) => x(at(d.quarter)), (d) => y(d.gap)), one = picked() !== null;
  reports.forEach((r, i) => {
    if (!shown(i) && !(one && mode !== 'latest')) return;
    const faint = !shown(i), g = plot.append('g').attr('fill', 'none').attr('stroke', faint ? '#dfe4ea' : one ? '#12406f' : shade(i));
    if (!faint) g.attr('data-report', r.name);
    g.append('path').attr('d', line(r.estimate)).attr('stroke-width', faint ? 1 : one ? 2 : 1.4);
    g.append('path').attr('d', line([r.estimate[r.estimate.length - 1], ...r.forecast])).attr('stroke-width', faint ? 1 : one ? 2.75 : 1.8).attr('stroke-dasharray', '6 4');
    if (!faint) { g.append('circle').attr('cx', x(at(r.low.quarter))).attr('cy', y(r.low.gap)).attr('r', one ? 5 : 3.5).attr('fill', one ? '#12406f' : shade(i)).attr('stroke', '#fff').attr('stroke-width', 1.2); g.raise(); }
  });
  plot.append('path').attr('id', 'og-real').attr('fill', 'none').attr('stroke', 'var(--real)').attr('stroke-width', 3.5).attr('stroke-linejoin', 'round').attr('d', d3.line((d) => x(at(d.quarter)), (d) => y(d.average))(real));

  // Reading aid: the values for the quarter under the pointer.
  const guide = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#59636f').attr('opacity', 0), tip = document.createElement('div');
  tip.className = 'iv-tip'; tip.setAttribute('role', 'status');
  const quarters = d3.range(0, 27).map((k) => `${2023 + Math.floor(k / 4)}Q${k % 4 + 1}`);
  const show = (ev) => {
    const px = d3.pointer(ev, svg.node())[0], q = quarters[d3.minIndex(quarters, (k) => Math.abs(x(at(k)) - px))], r = byQuarter.get(q), i = picked();
    const rows = [];
    if (r) rows.push([t('Outcome', 'Gerçekleşme'), num(r.average)], [t('Range', 'Aralık'), `${num(r.low)} ${t('to', '–')} ${num(r.high)}`]);
    const all = reports.flatMap((p, k) => shown(k) ? [...p.estimate.map((d) => ({...d, k, e: 1})), ...p.forecast.map((d) => ({...d, k, e: 0}))].filter((d) => d.quarter === q) : []);
    if (i !== null) all.forEach((d) => rows.push([`${reports[i].name}${d.e ? t(' estimate', ' o günkü tahmin') : t(' forecast', ' tahmini')}`, num(d.gap)]));
    else { const f = all.filter((d) => !d.e); if (f.length) { rows.push([t('Forecasts', 'Tahmin sayısı'), String(f.length)]); if (f.length > 1) rows.push([t('Lowest', 'En düşük'), num(d3.min(f, (d) => d.gap))], [t('Highest', 'En yüksek'), num(d3.max(f, (d) => d.gap))]); } }
    if (!rows.length) return hide();
    tip.innerHTML = `<b>${quarter(q)}</b>` + rows.map(([a, b]) => `<span><em style="font-style:normal">${a}</em><strong>${b}</strong></span>`).join('');
    guide.attr('x1', x(at(q))).attr('x2', x(at(q))).attr('opacity', 0.5);
    tip.style.opacity = 1; tip.style.left = `${Math.max(0, x(at(q)) > W / 2 ? x(at(q)) - 228 : Math.min(W - 216, x(at(q)) + 12))}px`; tip.style.top = `${m.t + 6}px`;
  };
  const hide = () => { tip.style.opacity = 0; guide.attr('opacity', 0); };
  svg.on('pointermove', show).on('pointerdown', show).on('pointerleave', hide);
  box.replaceChildren(svg.node(), tip);
};

// Forecast minus outcome for each report (rows) and distance from the report (columns).
const COLS = d3.range(-1, 7);
const tint = (v) => d3.interpolateRgb('#f6f7f9', v < 0 ? '#1d4f91' : '#b87708')(Math.min(1, Math.abs(v) / 2.8));
const errors = () => {
  const cell = (r, h) => {
    const m = r.misses.find((k) => k.h === h);
    if (!m) return '<td class="og-none"></td>';
    const tip = t(`${quarter(m.quarter)}: forecast ${pc(m.gap)}, outcome ${pc(m.real)}`, `${quarter(m.quarter)}: tahmin ${pc(m.gap)}, gerçekleşme ${pc(m.real)}`);
    return `<td title="${tip}" style="background:${tint(m.miss)};color:${d3.lab(tint(m.miss)).l < 56 ? '#fff' : '#1f2328'}">${signed(m.miss)}</td>`;
  };
  const mean = (h) => { const m = reports.flatMap((r) => r.misses.filter((k) => k.h === h)); return m.length ? `<td title="${t(`${m.length} reports`, `${m.length} rapor`)}">${num(d3.mean(m, (k) => Math.abs(k.miss)))}</td>` : '<td></td>'; };
  $('og-errors').innerHTML = `<table class="og-grid"><thead><tr><td></td><th colspan="${COLS.length}" scope="colgroup">${t('Quarters after the report', 'Rapordan sonraki çeyrek sayısı')}</th></tr>
    <tr><th scope="col">${t('Report', 'Rapor')}</th>${COLS.map((h) => `<th scope="col">${h > 0 ? '+' : ''}${num(h, 0)}</th>`).join('')}</tr></thead>
    <tbody>${reports.map((r, i) => `<tr data-row="${i}"${picked() !== null && picked() !== i ? ' class="og-dim"' : ''}><th scope="row"><button type="button">${r.name}</button></th>${COLS.map((h) => cell(r, h)).join('')}</tr>`).join('')}</tbody>
    <tfoot><tr><th scope="row">${t('Average size', 'Ortalama büyüklük')}</th>${COLS.map(mean).join('')}</tr></tfoot></table>`;
};

// The quarter in which each report's path is lowest, against the quarter of the report itself.
const index = (q) => +q.slice(0, 4) * 4 + +q.slice(5) - 1;
const troughs = () => {
  const box = $('og-trough'), W = box.clientWidth, H = 340, narrow = W < 560, m = {l: 58, r: 4, t: 14, b: narrow ? 58 : 30};
  const x = d3.scaleBand(reports.map((r) => r.name), [m.l, W - m.r]).padding(0.28), mid = (r) => x(r.name) + x.bandwidth() / 2;
  const lo = d3.min(reports, (r) => r.issued), hi = d3.max(reports, (r) => r.near[1]), y = d3.scaleLinear([lo - 0.6, hi + 0.8], [H - m.b, m.t]);
  const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'group').attr('aria-label', t('Quarter of the forecast low point, by report', 'Raporlara göre öngörülen dip çeyreği'));
  for (let k = lo; k <= hi; k++) {
    const first = k % 4 === 0;
    if (k % 2 && !first) continue;
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(k)).attr('y2', y(k)).attr('stroke', first ? '#c9cfd6' : 'var(--cds-chart-grid)');
    svg.append('text').attr('class', 'tick').attr('x', m.l - 6).attr('y', y(k) + 4).attr('text-anchor', 'end').text(t(`Q${k % 4 + 1} ${Math.floor(k / 4)}`, `${Math.floor(k / 4)} Ç${k % 4 + 1}`));
  }
  svg.append('path').attr('fill', 'none').attr('stroke', '#59636f').attr('stroke-width', 1.5).attr('stroke-dasharray', '5 4').attr('d', d3.line(mid, (r) => y(r.issued))(reports));
  reports.forEach((r, i) => {
    const k = index(r.low.quarter), g = svg.append('g').attr('role', 'button').attr('tabindex', 0).attr('data-low', r.low.quarter).attr('opacity', picked() !== null && picked() !== i ? 0.35 : 1)
      .attr('aria-label', `${r.name}: ${quarter(r.low.quarter)}, ${pc(r.low.gap)}`);
    g.append('rect').attr('x', x(r.name)).attr('width', x.bandwidth()).attr('y', m.t).attr('height', H - m.t - m.b).attr('fill', 'transparent');
    if (r.near[1] > r.near[0]) g.append('rect').attr('class', 'near').attr('x', mid(r) - 4).attr('width', 8).attr('rx', 4).attr('y', y(r.near[1]) - 4).attr('height', y(r.near[0]) - y(r.near[1]) + 8).attr('fill', '#bfd2ea');
    g.append('circle').attr('cx', mid(r)).attr('cy', y(k)).attr('r', narrow ? 5 : 6).attr('fill', '#2a68b8').attr('stroke', '#fff').attr('stroke-width', 1.5);
    // On a phone the numbers would run into each other, so only the first, the last, the deepest and the chosen one show.
    if (!narrow || i === picked() || (picked() === null && (i === 0 || i === latest() || r === d3.least(reports, (q) => q.low.gap)))) g.append('text').attr('x', mid(r)).attr('y', y(r.near[1]) - 10).attr('text-anchor', 'middle').style('font-weight', 600).style('font-size', narrow ? '10.5px' : '12.5px').text(num(r.low.gap));
    const lab = g.append('text').attr('class', 'tick').attr('text-anchor', narrow ? 'end' : 'middle').text(r.name);
    if (narrow) lab.attr('transform', `translate(${mid(r) + 4},${H - m.b + 8}) rotate(-90)`); else lab.attr('x', mid(r)).attr('y', H - 8);
    const go = () => { if (timer) stop(); setMode(i); };
    g.on('click', go).on('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });
  box.replaceChildren(svg.node());
};

const text = () => {
  const i = picked(), r = i === null ? null : reports[i], end = real[real.length - 1];
  const low = d3.least(reports.flatMap((q) => q.forecast.filter((d) => byQuarter.has(d.quarter)).map((d) => ({...d, name: q.name}))), (d) => d.gap);
  if (!r) $('og-lead').innerHTML = t(`Inflation Reports since late 2023 saw the output gap falling as low as <b>${pc(low.gap)}</b> (report ${low.name}). The CBRT now estimates that it was <b>${pc(end.average)}</b> in ${quarter(end.quarter)}, the lowest point so far.`,
    `2023 sonundan bu yana Enflasyon Raporları çıktı açığının <b>${pc(low.gap)}</b> düzeyine kadar düşeceğini öngördü (${low.name} raporu). TCMB’nin bugünkü tahminine göre açık ${quarter(end.quarter)}te <b>${pc(end.average)}</b> oldu ve bu şimdiye kadarki en düşük değer.`);
  else {
    const dip = r.low, big = d3.greatest(r.misses, (k) => Math.abs(k.miss)), far = d3.max(r.misses, (k) => k.h);
    const a = t(`Report <b>${r.name}</b> expected the gap to bottom out at <b>${pc(dip.gap)}</b> in ${quarter(dip.quarter)}.`, `<b>${r.name}</b> raporu, açığın en düşük değerine ${quarter(dip.quarter)}te <b>${pc(dip.gap)}</b> ile ulaşacağını öngördü.`);
    const b = far === undefined || far < 0 ? t('It is too early to judge its forecasts: every quarter with an outcome had already ended when the report came out.', 'Tahminlerini değerlendirmek için henüz erken: Gerçekleşmesi belli olan çeyrekler, rapor yayımlandığında bitmişti.')
      : (Math.abs(big.miss) < 0.1 ? t('So far it is very close to the latest estimate.', 'Şimdiye kadar en son tahmine çok yakın.')
        : t(`Its largest miss so far is for ${quarter(big.quarter)}: it put the gap ${num(Math.abs(big.miss))} points too ${big.miss < 0 ? 'low' : 'high'}.`, `Şimdiye kadarki en büyük sapması ${quarter(big.quarter)} için: Açığı ${num(Math.abs(big.miss))} puan fazla ${big.miss < 0 ? 'düşük' : 'yüksek'} öngördü.`))
        + (far < 3 ? t(' Only near quarters have an outcome yet, so this may change.', ' Henüz yalnızca yakın çeyreklerin gerçekleşmesi belli, bu yüzden değişebilir.') : '');
    $('og-lead').innerHTML = `${a} ${b}`;
  }
  // The same reports at both distances, so that newer reports with only near quarters do not flatter the first number.
  const miss = (q, h) => q.misses.find((k) => k.h === h), both = reports.filter((q) => miss(q, 0) && miss(q, 3)), size = (h) => num(d3.mean(both, (q) => Math.abs(miss(q, h).miss)));
  const allLow = reports.every((q) => q.misses.every((k) => k.h < 2 || k.h > 6 || k.miss < 0));
  $('og-miss').innerHTML = t(`Misses grow with distance. In the ${both.length} reports that have both, they average <b>${size(0)} points</b> for the quarter of the report and <b>${size(3)} points</b> three quarters later.${allLow ? ' Every forecast for two to six quarters ahead has been too low so far.' : ''}`,
    `Uzaklık arttıkça sapma büyüyor. İkisi de bilinen ${both.length} raporda ortalama sapma, raporun yayımlandığı çeyrek için <b>${size(0)} puan</b>, üç çeyrek sonrası için <b>${size(3)} puan</b>.${allLow ? ' İki ila altı çeyrek ilerisi için yapılan her tahmin şimdiye kadar fazla düşük kaldı.' : ''}`);
  const a0 = reports[0], z = reports[latest()], moved = index(z.low.quarter) - index(a0.low.quarter), passed = z.issued - a0.issued, ahead = d3.extent(reports, (q) => index(q.low.quarter) - q.issued);
  const earlier = reports.some((q, k) => k && index(q.low.quarter) < index(reports[k - 1].low.quarter));
  $('og-shift').innerHTML = t(`The CBRT has ${earlier ? 'moved' : 'kept moving'} the low point later: from <b>${quarter(a0.low.quarter)}</b> in report ${a0.name} to <b>${quarter(z.low.quarter)}</b> in report ${z.name}, ${moved} quarters later over ${passed} quarters.${earlier ? '' : ' No report brought it forward.'} It was always ${ahead[0]} to ${ahead[1]} quarters ahead.`,
    `TCMB dip noktasını ${earlier ? '' : 'sürekli '}erteledi: ${a0.name} raporunda <b>${quarter(a0.low.quarter)}</b>, ${z.name} raporunda <b>${quarter(z.low.quarter)}</b>. Yani ${passed} çeyrekte ${moved} çeyrek ileri kaydı.${earlier ? '' : ' Hiçbir rapor dibi öne çekmedi.'} Dip her raporda ${ahead[0]} ila ${ahead[1]} çeyrek ilerideydi.`);
  const nm = reports[latest()].name;
  $('og-stamp').textContent = t(`Up to Inflation Report ${nm}. Outcomes up to ${quarter(end.quarter)}.`, `En son Enflasyon Raporu: ${nm}. Son gerçekleşme: ${quarter(end.quarter)}.`);
  $('og-step').value = i === null ? latest() : i;
  $('og-step').setAttribute('aria-label', t('Inflation Report', 'Enflasyon Raporu'));
  $('og-step').setAttribute('aria-valuetext', i === null ? t('several reports', 'birden çok rapor') : reports[i].name);
  $('og-now').textContent = i === null ? (mode === 'all' ? t('All', 'Tümü') : t('One a year', 'Yılda bir')) : reports[i].name;
  $('og-modes').setAttribute('aria-label', t('Which reports to show', 'Gösterilecek raporlar'));
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
};
const draw = () => { text(); chart(); troughs(); errors(); label(); };
const language = () => {
  document.body.classList.toggle('iv-tr', lang === 'tr');
  document.title = `${TITLES[lang]} – Ata Can Bertay`;
  document.querySelectorAll('.quarto-title h1.title').forEach((h) => { h.textContent = TITLES[lang]; h.lang = lang; });
  document.querySelectorAll('.iv, .iv-credit').forEach((e) => { e.lang = lang; });
  document.querySelectorAll('[data-lang-set]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.langSet === lang)));
  draw();
};

document.querySelector('.navbar a[href$="tools.html"]')?.classList.add('active');
document.getElementById('title-block-header')?.before(document.querySelector('.iv-back'));
const read = async (f, row) => { const r = await fetch(`${DATA}${f}.csv`, {cache: 'no-cache'}); if (!r.ok) throw new Error(f); return d3.csvParse(await r.text(), row); };
Promise.all([read('forecasts', (d) => ({...d, gap: +d.gap})), read('realised', (d) => ({quarter: d.quarter, average: +d.average, low: +d.low, high: +d.high}))]).then(([f, r]) => {
  byQuarter = new Map(r.map((d) => [d.quarter, d]));
  real = r.filter((d) => d.quarter >= '2022Q4');
  reports = d3.groups(f, (d) => d.report).map(([name, d]) => {
    const estimate = d.filter((k) => k.kind === 'estimate'), forecast = d.filter((k) => k.kind === 'forecast');
    const low = d3.least(forecast, (k) => k.gap), j = forecast.indexOf(low), close = (k) => forecast[k] && forecast[k].gap <= low.gap + 0.1001;
    let from = j, to = j;
    while (close(from - 1)) from--;
    while (close(to + 1)) to++;
    const [year, part] = name.split('-'), issued = +year * 4 + ['I', 'II', 'III', 'IV'].indexOf(part);
    const misses = forecast.filter((k) => byQuarter.has(k.quarter)).map((k) => { const out = byQuarter.get(k.quarter).average; return {quarter: k.quarter, gap: k.gap, real: out, miss: k.gap - out, h: index(k.quarter) - issued}; });
    return {name, estimate, forecast, low, near: [index(forecast[from].quarter), index(forecast[to].quarter)], issued, misses};
  });
  $('og-step').max = latest();
  $('og-step').addEventListener('input', (e) => { if (timer) stop(); setMode(+e.target.value); });
  $('og-play').addEventListener('click', play);
  // Open each pop-up just below its button, inside the window.
  document.querySelectorAll('.og-pop').forEach((p) => p.addEventListener('toggle', (e) => {
    if (e.newState !== 'open') return;
    const b = document.querySelector(`.og-help[popovertarget="${p.id}"]`).getBoundingClientRect(), wide = document.documentElement.clientWidth;
    p.style.left = `${scrollX + Math.max(12, Math.min(b.left, wide - p.offsetWidth - 12))}px`;
    p.style.top = `${scrollY + b.bottom + 6}px`;
  }));
  $('og-errors').addEventListener('click', (e) => { const row = e.target.closest('[data-row]'); if (!row) return; if (timer) stop(); const i = +row.dataset.row, key = e.target.closest('button'); setMode(i); if (key) document.querySelector(`#og-errors [data-row="${i}"] button`).focus(); });
  document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => { if (timer) stop(); setMode(b.dataset.mode); }));
  document.querySelectorAll('[data-lang-set]').forEach((b) => b.addEventListener('click', () => {
    lang = b.dataset.langSet;
    try { localStorage.setItem('incomes-lang', lang); } catch {}
    const url = new URL(location.href);
    if (lang === 'tr') url.searchParams.set('lang', 'tr'); else url.searchParams.delete('lang');
    history.replaceState(null, '', url);
    language();
  }));
  language();
  let w = $('gap').clientWidth;
  new ResizeObserver(([e]) => { if (Math.abs(e.contentRect.width - w) > 1) { w = e.contentRect.width; draw(); } }).observe($('gap'));
}).catch((e) => { console.error(e); $('gap').innerHTML = '<p class="iv-fail">The data did not load. Please refresh the page.</p>'; });
})();
