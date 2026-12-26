"""Refresh the interest rates in bank-monitor.qmd.

Source: the central bank's data service, EVDS (https://evds3.tcmb.gov.tr). It needs a free key, which GitHub keeps
as the repository secret EVDS_KEY. Writes bank-monitor/data/rates.csv, one row per week (Fridays, from January 2002),
and expectations.csv, one row per month: the inflation that three groups expect 12 months ahead (from January 2015).
"""
import csv, datetime as dt, json, os, pathlib, sys, time, urllib.error, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
FILE = ROOT / 'bank-monitor' / 'data' / 'rates.csv'
BASE = 'https://evds3.tcmb.gov.tr/igmevdsms-dis/'
KEY = os.environ.get('EVDS_KEY', '').strip()
START = dt.date(2002, 1, 4)
# name in our file: (TCMB's code, its data group, start of its label)
WEEKLY = {
    'personal': ('TP.KTF10', 'bie_kt100h', 'İhtiyaç Kredisi (TL'),
    'vehicle': ('TP.KTF11', 'bie_kt100h', 'Taşıt Kredisi (TL'),
    'housing': ('TP.KTF12', 'bie_kt100h', 'Konut Kredisi (TL'),
    'commercial': ('TP.KTF17', 'bie_kt100h', 'Ticari Krediler (TL'),
    'deposit': ('TP.TRY.MT06', 'bie_mt100h', 'Toplam (TL Mevduat'),
}
FUNDING = ('TP.APIFON4', 'bie_apifon', 'TCMB Ağırlıklı Ortalama Fonlama Maliyeti')  # business days, from 2011
POLICY = ('TP.BISPOLFAIZ.TUR', 'bie_bispolfaiz', 'Türkiye (TUR) Merkez Bankası Politika Faiz Oranı')  # months, value at the end of each

EXPECT = {
    'market': ('TP.ENFBEK.PKA12ENF', 'Piyasa katılımcılarının 12 ay sonrası yıllık enflasyon beklentileri'),
    'firms': ('TP.ENFBEK.IYA12ENF', 'Reel sektörün 12 ay sonrası yıllık enflasyon beklentileri'),
    'households': ('TP.ENFBEK.HBA12ENF', 'Hanehalkının 12 ay sonrası yıllık enflasyon beklentileri'),
}


class Stay(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a):  # never carry the key to another address
        return None


web = urllib.request.build_opener(Stay)


def ask(path, tries=5):
    for k in range(tries):
        try:
            r = urllib.request.Request(BASE + path, headers={'key': KEY, 'User-Agent': 'atabertay.com data updater'})
            with web.open(r, timeout=90) as f:
                return json.loads(f.read().decode('utf-8'))
        except urllib.error.HTTPError as e:
            if e.code in (401, 403):
                sys.exit('EVDS refused the key. Check the secret EVDS_KEY (GitHub > Settings > Secrets and variables > Actions).')
            why = f'HTTP {e.code}'
        except Exception as e:
            why = type(e).__name__
        print(f'  attempt {k + 1} failed: {why}', flush=True)
        time.sleep(10 * (k + 1))
    sys.exit(f'EVDS did not answer: {path}')


def series(code, years):
    """All values by date. EVDS returns at most 1,000 at a time, so ask for a few years at once."""
    out, a, today = {}, START, dt.date.today()
    while a <= today:
        b = min(dt.date(a.year + years - 1, 12, 31), today)
        items = ask(f'series={code}&startDate={a:%d-%m-%Y}&endDate={b:%d-%m-%Y}&type=json')['items']
        if len(items) >= 1000:
            sys.exit(f'{code}: {len(items)} values at once, some may be missing')
        for r in items:
            v = r.get(code.replace('.', '_'))
            if v not in (None, ''):
                out[r['Tarih']] = float(v)
        a = b + dt.timedelta(days=1)
        time.sleep(0.3)
    return out


def month(k):
    """TCMB writes a month as 2026-11 or 11-2026."""
    a, b = k.split('-')
    y, m = (a, b) if len(a) == 4 else (b, a)
    return f'{int(y)}-{int(m):02}'


def expectations():
    names = {s['SERIE_CODE']: s['SERIE_NAME'].strip() for s in ask('serieList/type=json&code=bie_enfbek')}
    got = {}
    for name, (code, label) in EXPECT.items():
        if not names.get(code, '').startswith(label):
            sys.exit(f'{code} is now called {names.get(code)!r}, not {label!r}')
        got[name] = {month(k): v for k, v in series(code, 30).items()}
        a = got[name]
        first, last = min(a), max(a)
        n = (int(last[:4]) - int(first[:4])) * 12 + int(last[5:]) - int(first[5:]) + 1
        print(f'  expected by {name}: {len(a)} months, {first} to {last}, latest {a[last]}')
        if first != '2015-01' or len(a) != n or not all(0 < v < 200 for v in a.values()):
            sys.exit(f'{name}: months are missing or values are odd')
        if (dt.date.today() - dt.date(int(last[:4]), int(last[5:]), 1)).days > 95:
            sys.exit(f'{name}: the latest month is old, {last}')
    with open(FILE.with_name('expectations.csv'), 'w', newline='') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(['month', *EXPECT])
        for m in sorted(set().union(*got.values())):  # one survey can come out before the others
            w.writerow([m] + [f'{got[n][m]:.2f}' if m in got[n] else '' for n in EXPECT])


def main():
    if not KEY:
        sys.exit('No key: the secret EVDS_KEY is missing.')
    names = {}
    for group in ('bie_kt100h', 'bie_mt100h', 'bie_apifon', 'bie_bispolfaiz'):
        names.update({s['SERIE_CODE']: s['SERIE_NAME'].strip() for s in ask(f'serieList/type=json&code={group}')})
    for code, _, label in [*WEEKLY.values(), FUNDING, POLICY]:
        if not names.get(code, '').startswith(label):
            sys.exit(f'{code} is now called {names.get(code)!r}, not {label!r}')
    day = lambda s: dt.datetime.strptime(s, '%d-%m-%Y').date()
    rows = {}
    for name, (code, _, _) in WEEKLY.items():
        got = {day(d): v for d, v in series(code, 8).items()}
        for d, v in got.items():
            rows.setdefault(d, {})[name] = v
        print(f'  {name}: {len(got)} weeks, {min(got)} to {max(got)}, latest {got[max(got)]}', flush=True)
    weeks = sorted(rows)
    daily = {day(d): v for d, v in series(FUNDING[0], 2).items()}
    for w in weeks:  # the average of the five days that end on that Friday
        v = [daily[w - dt.timedelta(days=k)] for k in range(7) if w - dt.timedelta(days=k) in daily]
        if v:
            rows[w]['funding'] = sum(v) / len(v)
    policy = series(POLICY[0], 30)
    print('  funding cost:', len(daily), 'days; policy rate:', len(policy), 'months, keys like', list(policy)[-1])
    by_month = {month(k): v for k, v in policy.items()}
    for w in weeks:
        if f'{w:%Y-%m}' in by_month:
            rows[w]['policy'] = by_month[f'{w:%Y-%m}']
    # Checks before anything is saved.
    # TCMB skipped a holiday week in January 2006 and in November 2010, so one missing week is fine and two are not.
    if weeks[0] != START or any((b - a).days not in (7, 14) for a, b in zip(weeks, weeks[1:])):
        sys.exit(f'Weeks are missing: {[(str(a), str(b)) for a, b in zip(weeks, weeks[1:]) if (b - a).days != 7][:5]}, first {weeks[0]}')
    if (dt.date.today() - weeks[-1]).days > 35:
        sys.exit(f'The latest week is old: {weeks[-1]}')
    for name in WEEKLY:
        gone = [str(w) for w in weeks if name not in rows[w]]
        odd = [(str(w), rows[w][name]) for w in weeks if name in rows[w] and not 0 < rows[w][name] < 150]
        if gone or odd:
            print(f'  {name}: {len(gone)} empty weeks {gone[-5:]}, {len(odd)} odd values {odd[-5:]}')
        if len(gone) > 0.03 * len(weeks) or odd:
            sys.exit(f'{name}: too many empty or odd values')
    if FILE.exists() and sum(1 for _ in open(FILE)) - 1 > len(weeks):
        sys.exit('The new history is shorter than the saved one.')
    expectations()
    cols = [*WEEKLY, 'funding', 'policy']
    with open(FILE, 'w', newline='') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(['date', *cols])
        for d in weeks:
            w.writerow([d.isoformat()] + [f'{rows[d][c]:.2f}' if c in rows[d] else '' for c in cols])
    print('Saved', len(weeks), 'weeks from', weeks[0], 'to', weeks[-1])


if __name__ == '__main__':
    main()
