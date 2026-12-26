"""Refresh the data behind bank-monitor.qmd.

Bank data: BDDK's Interactive Monthly Bulletin (advanced view), free and without a key.
and BDDK's Weekly Bulletin (also the advanced view), from January 2014.
Prices: TÜİK's consumer price index as passed on by the OECD.
Writes bank-monitor/data/monthly.csv (one row per month and bank group), weekly.csv (per week) and macro.csv.
"""
import csv, datetime as dt, html, io, json, pathlib, re, sys, time, urllib.parse, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'bank-monitor' / 'data'
BASE = 'https://www.bddk.org.tr/BultenAylik/tr/Home/'
GROUPS = {'10001': ('Sektör', 'sector'), '10006': ('Kamu', 'state'), '10005': ('Yerli Özel', 'private'),
          '10007': ('Yabancı', 'foreign'), '10003': ('Katılım', 'participation'), '10004': ('Kalkınma ve Yatırım', 'development')}
# name in our file: (BDDK's label, column, share of months since 2010 that must be present)
ITEMS = {
    'assets': ('Bilanço-Toplam Aktifler', 'Toplam'),
    'loans_tl': ('Krediler-Toplam Krediler', 'ToplamTp'),
    'loans_fx': ('Krediler-Toplam Krediler', 'ToplamYp'),
    'consumer': ('Tüketici Kredileri-Tüketici Kredileri', 'Toplam'),
    'cards': ('Tüketici Kredileri-Bireysel Kredi Kartları', 'Toplam'),
    'sme': ('KOBİ Kredileri -Toplam KOBİ Kredileri', 'NakdiKrediToplam'),
    'npl_consumer': ('Tüketici Kredileri-Takipteki Tüketici Krd.', 'Toplam'),
    'npl_cards': ('Tüketici Kredileri-Takipteki Bireysel Kredi Kartları', 'Toplam'),
    'npl_sme': ('KOBİ Kredileri -Toplam KOBİ Kredileri', 'TakipKrediToplam'),
    'deposits_tl': ('Bilanço-Mevduat (Katılım Fonu)', 'Tp'),
    'deposits_fx': ('Bilanço-Mevduat (Katılım Fonu)', 'Yp'),
    'bank_debt': ('Bilanço-Bankalara Borçlar', 'Toplam'),
    'equity': ('Bilanço-Toplam Özkaynaklar', 'Toplam'),
    'net_interest': ('Kar Zarar-Net Faiz (Kar Payı) Geliri (Gideri)', 'Toplam'),
    'net_profit': ('Kar Zarar-DÖNEM NET KARI (ZARARI)', 'Toplam'),
    'npl_ratio': ('Rasyolar-Takipteki Alacaklar (Brüt) / Toplam Nakdi Krediler (%)', 'Rasyo'),
    'coverage': ('Rasyolar-Takipteki Alacaklar Karşılığı / Brüt Takipteki Alacaklar (%)', 'Rasyo'),
    'car': ('Rasyolar-Yasal Özkaynak / Risk Ağırlıklı Kalemler Toplamı (%)', 'Rasyo'),
    'demand_share': ('Rasyolar-Vadesiz Mevduat / Toplam Mevduat (%)', 'Rasyo'),
    'fx_position': ('Yabancı Para Pozisyonu-Yabancı Para Net Genel Pozisyon / Yasal Özkaynak Standart Oranı (Yüzde)', 'Toplam'),
    'liquidity_1m': ('Likidite Durumu-Likidite Yeterlilik Oranı', 'BirAy'),
    # The parts of that ratio, to leave out debts to public bodies (see liquid in bank-monitor/app.js).
    'liquid_assets_1m': ('Likidite Durumu-Toplam Varlıklar', 'BirAy'),
    'liquid_debts_1m': ('Likidite Durumu-Toplam Yükümlülükler', 'BirAy'),
    'public_debts_1m': ('Likidite Durumu-Kamu Kurum ve Kuruluşlarına Borçlar', 'BirAy'),
}
RATIOS = {'npl_ratio', 'coverage', 'car', 'demand_share', 'fx_position', 'liquidity_1m'}

# The weekly bulletin: name in our file: (item number, start of BDDK's label, column). It numbers the bank groups differently.
WEEKLY = 'https://www.bddk.org.tr/BultenHaftalik/tr/Gelismis'
COLUMN = {'TP': 1, 'YP': 2, 'Toplam': 3}
WEEKLY_ITEMS = {
    'loans_tl': ('1.0.1', 'Toplam Krediler', 'TP'),
    'loans_fx': ('1.0.1', 'Toplam Krediler', 'YP'),
    'consumer': ('1.0.3', 'Tüketici Kredileri', 'Toplam'),
    'cards': ('1.0.8', 'Bireysel Kredi Kartları', 'Toplam'),
    'sme': ('1.0.11', 'KOBİ Kredileri', 'Toplam'),
    'business_tl': ('1.0.12', 'Ticari ve Diğer Krediler', 'TP'),
    'npl': ('2.0.1', 'Takipteki Alacaklar', 'Toplam'),
    'npl_consumer': ('2.0.2', 'Tüketici Kredileri', 'Toplam'),
    'npl_cards': ('2.0.3', 'Bireysel Kredi Kartları', 'Toplam'),
    'npl_sme': ('2.0.4', 'KOBİ Kredileri', 'Toplam'),
    'provisions': ('2.0.6', 'Takipteki Alacaklar Özel Karşılığı', 'Toplam'),
    'deposits_tl': ('4.0.1', 'Mevduat (Katılım Fonu)', 'TP'),
    'deposits_fx': ('4.0.1', 'Mevduat (Katılım Fonu)', 'YP'),
    'bank_debt': ('5.0.9', 'Bankalara Borçlar', 'Toplam'),
}


def fetch(url, data=None, tries=5):
    body = urllib.parse.urlencode(data).encode() if data else None
    for k in range(tries):
        try:
            r = urllib.request.Request(url, body, {'User-Agent': 'atabertay.com data updater', 'X-Requested-With': 'XMLHttpRequest'})
            with urllib.request.urlopen(r, timeout=120) as f:
                return f.read().decode('utf-8', 'replace')
        except Exception as e:
            print(f'  attempt {k + 1} failed: {e!r}', flush=True)
            if k == tries - 1:
                raise
            time.sleep(10 * (k + 1))


def codes():
    page = fetch(BASE + 'Gelismis')
    block = re.search(r'<select[^>]*id="ddlTabloKalem".*?</select>', page, re.S).group(0)
    out = {}
    for value, label in re.findall(r'<option value="([^"]+)"[^>]*>(.*?)</option>', block, re.S):
        out.setdefault(html.unescape(label).strip(), value)
    return out


def last_period():
    today = dt.date.today()
    for back in range(0, 8):
        k = today.year * 12 + today.month - 1 - back
        y, m = k // 12, k % 12 + 1
        d = {'tabloNo': 15, 'yil': y, 'ay': m, 'paraBirimi': 'TL', 'taraf[0]': '10001'}
        if json.loads(fetch(BASE + 'BasitRaporGetir', d)).get('success'):
            return y, m
    sys.exit('BDDK shows no month in the last eight.')


def series(ids, groups, end, currency='TL'):
    d = [('baslangicYil', 2003), ('baslangicAy', 1), ('bitisYil', end[0]), ('bitisAy', end[1]), ('periyot', 1),
         ('paraBirimi', currency), ('gosterimTuru', 'Grid')] + [('taraf', g) for g in groups] + [('kalemSutun', i) for i in ids]
    j = json.loads(fetch(BASE + 'GelismisRaporGetir', d))
    if not j.get('success'):
        raise RuntimeError(j.get('error'))
    out = []
    for s in j['Json']['Series']:
        pts = {}
        for ms, v in s['data']:
            if v is None:
                continue
            # BDDK stamps a month with the first day of the next one, Istanbul time.
            t = dt.datetime.fromtimestamp(ms / 1000, dt.timezone.utc) + dt.timedelta(hours=12) - dt.timedelta(days=15)
            pts[f'{t.year}-{t.month:02}'] = float(v)
        out.append((s['name'], pts))
    return out


def weekly(monthly, last):
    """The whole weekly history, one request for each item and bank group."""
    page = fetch(WEEKLY)
    code = {html.unescape(n).strip(): c for c, n in re.findall(r"TarafSec\('(\d+)', ?'([^']+)'\)", page)}
    ends = [dt.datetime.strptime(d, '%d.%m.%Y').date() for d in re.findall(r'<option value="(\d{1,2}\.\d{2}\.\d{4}) 00:00:00"', page)]
    end = max(ends)
    groups = {key: code[tr] for tr, key in GROUPS.values() if key != 'development'}

    def one(item, label, col, group, money='TRY'):
        d = {'dil': 'tr', 'baslangicTarihi': '3.01.2014', 'bitisTarihi': f'{end.day}.{end.month:02}.{end.year}',
             'id': item, 'parabirimi': money, 'sutun': COLUMN[col], 'tarafKodu': group}
        j = json.loads(fetch(WEEKLY + '/KiyaslamaJsonGetir', d))
        title = j['Baslik'].strip()
        if not re.sub(r'^[a-z]\) ', '', title).startswith(label) or f'[{col}]' not in title or f'({money})' not in title:
            sys.exit(f'Weekly item {item} is now called {title!r}, not {label} [{col}]')
        if len(j['XEkseni']) != len(j['YEkseni']):
            sys.exit(f'{title}: {len(j["XEkseni"])} dates and {len(j["YEkseni"])} values')
        time.sleep(0.25)
        return {dt.datetime.strptime(x, '%d.%m.%Y').date().isoformat(): v for x, v in zip(j['XEkseni'], j['YEkseni'])}

    rows = {}
    for name, (item, label, col) in WEEKLY_ITEMS.items():
        for g, c in groups.items():
            for day, v in one(item, label, col, c).items():
                rows.setdefault((day, g), {})[name] = v
    tl, usd = one('1.0.1', 'Toplam Krediler', 'Toplam', groups['sector']), one('1.0.1', 'Toplam Krediler', 'Toplam', groups['sector'], 'USD')
    days = sorted({d for d, _ in rows})
    total = lambda g, d: rows[(d, g)]['loans_tl'] + rows[(d, g)]['loans_fx']
    for a, b in zip(days, days[1:]):
        if (dt.date.fromisoformat(b) - dt.date.fromisoformat(a)).days > 16:
            sys.exit(f'Weeks are missing between {a} and {b}')
    for d in (days[0], days[-1]):
        share = sum(total(g, d) for g in ('state', 'private', 'foreign')) / total('sector', d)
        if abs(share - 1) > 0.005:
            sys.exit(f'Weekly owners add up to {share:.3%} of the sector on {d}')
    # The last week of the latest monthly month must look like the monthly figure, group by group.
    near = max(d for d in days if d[:7] == last)
    for g in groups:
        m = monthly[(last, g)]
        k = total(g, near) / (m['loans_tl'] + m['loans_fx'])
        print(f'  weekly {near} against monthly {last}, {g}: loans {k:.3f}')
        if not 0.93 < k < 1.07:
            sys.exit(f'Weekly and monthly loans differ for {g}: are the group codes right?')
    with open(OUT / 'weekly.csv', 'w', newline='') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(['date', 'group', *WEEKLY_ITEMS, 'usdtry'])
        for d in days:
            for g in groups:
                r = rows[(d, g)]
                w.writerow([d, g] + ['' if r.get(n) is None else f'{r[n]:.0f}' for n in WEEKLY_ITEMS] + [f'{tl[d] / usd[d]:.5f}' if g == 'sector' else ''])
    print('Saved', len(days), 'weeks from', days[0], 'to', days[-1])


def prices():
    """TÜİK's consumer prices from the OECD, chained if the newer series starts late."""
    got = {}
    for flow in ('DSD_PRICES_COICOP2018@DF_PRICES_C2018_ALL,1.0', 'DSD_PRICES@DF_PRICES_ALL,1.0'):
        url = f'https://sdmx.oecd.org/public/rest/data/OECD.SDD.TPS,{flow}/TUR.M.N.CPI.IX._T.N._Z?startPeriod=2003-01&dimensionAtObservation=AllDimensions&format=csvfile'
        new = {r['TIME_PERIOD']: float(r['OBS_VALUE']) for r in csv.DictReader(io.StringIO(fetch(url))) if r.get('OBS_VALUE')}
        print(' prices', flow, min(new), max(new), len(new))
        if not got:
            got = new
        elif min(new) < min(got):
            both = sorted(set(got) & set(new))
            k = got[both[0]] / new[both[0]]
            print(f'  chained at {both[0]}; widest gap where they overlap {max(abs(new[m] * k / got[m] - 1) for m in both):.4%}')
            got = {**{m: v * k for m, v in new.items() if m < both[0]}, **got}
        if min(got) <= '2003-01':
            break
    return got


def main():
    code, end = codes(), last_period()
    print('BDDK has data to', end)
    missing = [l for l, _ in ITEMS.values() if l not in code]
    if missing:
        sys.exit(f'BDDK renamed these items: {missing}')
    rows = {}
    for name, (label, col) in ITEMS.items():
        got = series([f'{code[label]}?{col}'], GROUPS, end)
        for full, pts in got:
            g = next((key for tr, key in GROUPS.values() if full.startswith(tr + '-')), None)
            if g is None:
                sys.exit(f'Unknown group in {full}')
            for m, v in pts.items():
                rows.setdefault((m, g), {})[name] = v
        s = next(p for f, p in got if f.startswith('Sektör-'))
        print(f'  {name}: {len(got)} groups, {min(s)} to {max(s)}, latest {s[max(s)]:,.2f}', flush=True)
        time.sleep(0.5)
    usd = series([f"{code['Bilanço-Toplam Aktifler']}?Toplam"], ['10001'], end, 'USD')[0][1]
    months = sorted({m for m, _ in rows})
    last = f'{end[0]}-{end[1]:02}'
    # Checks before anything is saved.
    if months[-1] != last or len(months) != (end[0] - 2003) * 12 + end[1]:
        sys.exit(f'Months are missing: {len(months)} from {months[0]} to {months[-1]}')
    for g in ('sector', 'state', 'private', 'foreign'):
        gone = [n for n in ITEMS if n not in rows[(last, g)]]
        if gone:
            sys.exit(f'No {last} value for {g}: {gone}')
    parts = sum(rows[(last, g)]['assets'] for g in ('state', 'private', 'foreign'))
    whole = rows[(last, 'sector')]['assets']
    if abs(parts / whole - 1) > 0.005:
        sys.exit(f'The three ownership groups add up to {parts / whole:.3%} of the sector.')
    r = rows[(last, 'sector')]
    if not (0 < r['npl_ratio'] < 50 and 5 < r['car'] < 60 and r['equity'] > 0):
        sys.exit(f'Implausible sector values: {r}')
    OUT.mkdir(parents=True, exist_ok=True)
    with open(OUT / 'monthly.csv', 'w', newline='') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(['month', 'group', *ITEMS])
        for m in months:
            for _, g in GROUPS.values():
                r = rows.get((m, g))
                if r:
                    w.writerow([m, g] + ['' if n not in r else f'{r[n]:.3f}' if n in RATIOS else f'{r[n]:.0f}' for n in ITEMS])
    weekly(rows, last)
    cpi = prices()
    with open(OUT / 'macro.csv', 'w', newline='') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(['month', 'usdtry', 'cpi'])
        for m in months + sorted(k for k in cpi if k > last):  # prices usually run ahead of the bank data
            w.writerow([m, f"{rows[(m, 'sector')]['assets'] / usd[m]:.5f}" if usd.get(m) else '', f'{cpi[m]:.4f}' if m in cpi else ''])
    print('Saved', len(months), 'months to', last)


if __name__ == '__main__':
    main()
