"""Match each 5% income group in Türkiye with the country whose average income is closest, for 2005 and 2025.

Source: the World Inequality Database's full download (about 1 GB), https://wid.world/bulk_download/wid_all_data.zip.
Writes turkiye-incomes/data/country_match.csv. GitHub runs it by hand: Actions > "Update country match".
"""
import csv, io, math, pathlib, sys, tempfile, urllib.request, zipfile

OUT = pathlib.Path(__file__).resolve().parent.parent / 'turkiye-incomes' / 'data' / 'country_match.csv'
URL = 'https://wid.world/bulk_download/wid_all_data.zip'
YEARS, PRICES = ('2005', '2025'), '2025'
INCOME, PPP, PEOPLE = 'acainc992j', 'xlcusp999i', 'npopul999i'  # disposable income per adult, purchasing power parity, population


def read(z):
    """Countries' averages in 2025 PPP dollars, and Türkiye's single percentiles."""
    names = {r['alpha2']: r['shortname'] for r in csv.DictReader(io.TextIOWrapper(z.open('WID_countries.csv'), 'utf-8'), delimiter=';') if len(r['alpha2']) == 2}
    mean, turkey = {}, {}
    for code in names:
        if f'WID_data_{code}.csv' not in z.namelist():
            continue
        got = {}
        for r in csv.DictReader(io.TextIOWrapper(z.open(f'WID_data_{code}.csv'), 'utf-8'), delimiter=';'):
            if r['year'] in YEARS and r['variable'] in (INCOME, PPP, PEOPLE):
                got[r['variable'], r['percentile'], r['year']] = float(r['value'])
        need = [(INCOME, 'p0p100', y) for y in YEARS] + [(PPP, 'p0p100', PRICES), (PEOPLE, 'p0p100', PRICES)]
        if any(k not in got for k in need) or got[need[3]] < 1e6:  # countries with at least a million people in 2025
            continue
        rate = got[PPP, 'p0p100', PRICES]
        if code == 'TR':
            turkey = {y: [sum(got[INCOME, f'p{i}p{i + 1}', y] for i in range(5 * g, 5 * g + 5)) / 5 / rate for g in range(20)] for y in YEARS}
            turkey['mean'] = {y: got[INCOME, 'p0p100', y] / rate for y in YEARS}
        else:
            mean[code] = {y: got[INCOME, 'p0p100', y] / rate for y in YEARS}
    return mean, turkey


def main():
    with tempfile.TemporaryFile() as f:
        with urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'Mozilla/5.0 (atabertay.com data updater)'}), timeout=300) as r:
            print('WID version of', r.headers.get('Last-Modified'))
            while part := r.read(1 << 22):
                f.write(part)
        mean, turkey = read(zipfile.ZipFile(f))
    if len(mean) < 140 or not turkey:
        sys.exit(f'Only {len(mean)} countries, or no data for Türkiye.')
    rows = []
    for y in YEARS:
        if abs(sum(turkey[y]) / 20 / turkey['mean'][y] - 1) > 0.005 or turkey[y] != sorted(turkey[y]):
            sys.exit(f'{y}: the 20 groups do not average to the national figure.')
        order = sorted(mean, key=lambda c: mean[c][y])
        for g, v in enumerate(turkey[y]):
            best = min(order, key=lambda c: abs(math.log(mean[c][y] / v)))
            place = 'below' if v < mean[order[0]][y] else 'above' if v > mean[order[-1]][y] else 'match'
            near = [c for c in sorted(order, key=lambda c: abs(math.log(mean[c][y] / v))) if c != best and abs(mean[c][y] / v - 1) <= 0.05][:4]
            rows.append([y, g + 1, round(v), best, round(mean[best][y]), place, sum(mean[c][y] < v for c in order), len(order), ' '.join(near)])
    with open(OUT, 'w', newline='') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(['year', 'vigintile', 'income', 'country', 'country_income', 'place', 'poorer_countries', 'countries', 'also_close'])
        w.writerows(rows)
    print('Saved', len(rows), 'rows;', len(mean), 'countries')


if __name__ == '__main__':
    main()
