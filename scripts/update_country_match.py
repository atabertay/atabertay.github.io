"""Match each 5% income group in Türkiye with the country whose average income is closest, for 2005 and 2025.

Source: the World Inequality Database's full download (about 1 GB), https://wid.world/bulk_download/wid_all_data.zip.
A country counts only if it has at least a million people and if its WID average, compared with the World Bank's GDP
per adult, is within 20% of the typical ratio in both years. That leaves out countries whose figures look unreliable.
It matches twice: with income per adult, and with income per person (income per adult times the share of adults in the population).
Writes turkiye-incomes/data/country_match.csv. GitHub runs it by hand: Actions > "Update country match".
"""
import csv, io, json, math, pathlib, statistics, sys, tempfile, urllib.request, zipfile

OUT = pathlib.Path(__file__).resolve().parent.parent / 'turkiye-incomes' / 'data' / 'country_match.csv'
URL = 'https://wid.world/bulk_download/wid_all_data.zip'
YEARS, PRICES = ('2005', '2025'), '2025'
INCOME, PPP, PEOPLE, ADULTS = 'acainc992j', 'xlcusp999i', 'npopul999i', 'npopul992i'  # disposable income per adult, purchasing power parity, people, adults
GDP = 'https://api.worldbank.org/v2/country/all/indicator/NY.GDP.PCAP.PP.KD?format=json&date=%s&per_page=400'  # GDP per person, PPP, constant prices


def read(z):
    """Countries' averages in 2025 PPP dollars, and Türkiye's single percentiles."""
    names = {r['alpha2']: r['shortname'] for r in csv.DictReader(io.TextIOWrapper(z.open('WID_countries.csv'), 'utf-8'), delimiter=';') if len(r['alpha2']) == 2}
    mean, turkey, per_adult = {}, {}, {}
    for code in names:
        if f'WID_data_{code}.csv' not in z.namelist():
            continue
        got = {}
        for r in csv.DictReader(io.TextIOWrapper(z.open(f'WID_data_{code}.csv'), 'utf-8'), delimiter=';'):
            if r['year'] in YEARS and r['variable'] in (INCOME, PPP, PEOPLE, ADULTS):
                got[r['variable'], r['percentile'], r['year']] = float(r['value'])
        need = [(INCOME, 'p0p100', y) for y in YEARS] + [(PPP, 'p0p100', PRICES), (PEOPLE, 'p0p100', PRICES)] + [(v, 'p0p100', y) for v in (PEOPLE, ADULTS) for y in YEARS]
        if any(k not in got for k in need) or got[need[3]] < 1e6:  # countries with at least a million people in 2025
            continue
        rate = got[PPP, 'p0p100', PRICES]
        per_adult[code] = {y: got[PEOPLE, 'p0p100', y] / got[ADULTS, 'p0p100', y] for y in YEARS}
        if code == 'TR':
            turkey = {y: [sum(got[INCOME, f'p{i}p{i + 1}', y] for i in range(5 * g, 5 * g + 5)) / 5 / rate for g in range(20)] for y in YEARS}
            turkey['mean'] = {y: got[INCOME, 'p0p100', y] / rate for y in YEARS}
        else:
            mean[code] = {y: got[INCOME, 'p0p100', y] / rate for y in YEARS}
    return mean, turkey, per_adult


def reliable(mean, per_adult):
    ok = set(mean)
    for y in YEARS:
        with urllib.request.urlopen(GDP % y, timeout=90) as r:
            gdp = {d['country']['id'].replace('XK', 'KS'): d['value'] for d in json.load(r)[1] if d['value']}
        ratio = {c: mean[c][y] / (gdp[c] * per_adult[c][y]) for c in mean if c in gdp}
        typical = statistics.median(ratio.values())
        far = sorted(c for c in ratio if not 0.8 <= ratio[c] / typical <= 1.25)
        print(f'{y}: typical ratio {typical:.2f}; no GDP: {sorted(set(mean) - set(ratio))}; far apart: {far}')
        ok &= set(ratio) - set(far)
    return {c: mean[c] for c in ok}


def main():
    with tempfile.TemporaryFile() as f:
        with urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'Mozilla/5.0 (atabertay.com data updater)'}), timeout=300) as r:
            print('WID version of', r.headers.get('Last-Modified'))
            while part := r.read(1 << 22):
                f.write(part)
        mean, turkey, per_adult = read(zipfile.ZipFile(f))
    print(len(mean), 'countries with at least a million people')
    mean = reliable(mean, per_adult)
    if len(mean) < 110 or not turkey:
        sys.exit(f'Only {len(mean)} countries, or no data for Türkiye.')
    for y in YEARS:
        if abs(sum(turkey[y]) / 20 / turkey['mean'][y] - 1) > 0.005 or turkey[y] != sorted(turkey[y]):
            sys.exit(f'{y}: the 20 groups do not average to the national figure.')
    rows = []
    for basis, y in ((b, y) for b in ('adult', 'person') for y in YEARS):
        # Per person, every group gets Türkiye's average share of adults, because WID does not publish it by group.
        scale = {c: 1 / per_adult[c][y] if basis == 'person' else 1 for c in per_adult}
        mean_y = {c: {y: mean[c][y] * scale[c]} for c in mean}
        order = sorted(mean_y, key=lambda c: mean_y[c][y])
        for g, v in enumerate(x * scale['TR'] for x in turkey[y]):
            best = min(order, key=lambda c: abs(math.log(mean_y[c][y] / v)))
            place = 'below' if v < mean_y[order[0]][y] else 'above' if v > mean_y[order[-1]][y] else 'match'
            near = [c for c in sorted(order, key=lambda c: abs(math.log(mean_y[c][y] / v))) if c != best and abs(mean_y[c][y] / v - 1) <= 0.05][:4]
            rows.append([basis, y, g + 1, round(v), best, round(mean_y[best][y]), place, sum(mean_y[c][y] < v for c in order), len(order), ' '.join(near)])
    with open(OUT, 'w', newline='') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(['basis', 'year', 'vigintile', 'income', 'country', 'country_income', 'place', 'poorer_countries', 'countries', 'also_close'])
        w.writerows(rows)
    print('Saved', len(rows), 'rows;', len(mean), 'countries')


if __name__ == '__main__':
    main()
