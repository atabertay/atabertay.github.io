"""Refresh the data behind turkiye-incomes.qmd.

Also feeds income-rank.qmd, which needs monthly consumer prices.
Reads TÜİK's two 5% group tables and the OECD's copy of TÜİK's monthly prices, World Bank prices and exchange rates, and (if present)
a Stata export from the World Inequality Database. It checks everything before writing,
and it changes no file if a check fails.
"""
import csv, datetime, io, json, math, pathlib, sys, time, urllib.request
import xlrd

ROOT = pathlib.Path(__file__).resolve().parent.parent / "turkiye-incomes"
DATA = ROOT / "data"
# TÜİK's monthly consumer price index as the OECD republishes it. The OECD offers this service for automated use, with no key.
OECD_CPI = "https://sdmx.oecd.org/public/rest/data/OECD.SDD.TPS,DSD_PRICES_COICOP2018@DF_PRICES_C2018_ALL,1.0/TUR.M.N.CPI.IX._T.N._Z?startPeriod=%d-01&dimensionAtObservation=AllDimensions&format=csvfile"
TUIK = "https://veriportali.tuik.gov.tr/api/tr/data/statistical-table/%s/download"
TABLES = {"tuik_households": "a0d9479d-0172-483c-8613-15c664fdbd8e", "tuik_people": "167a6024-bcd4-43ab-8850-008d1c96953b"}
WB = "https://api.worldbank.org/v2/country/%s/indicator/%s?format=json&date=2002:2060&per_page=200"
BLS = "https://api.bls.gov/publicAPI/v1/timeseries/data/CUUR0000SA0"
COLS = ["income_year", "survey_year", "vigintile", "share_pct", "mean_tl", "mean_all_tl", "median_all_tl"]


def fetch(url):
    for attempt in range(5):  # TÜİK's server is sometimes slow to answer
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "atabertay.com income page updater", "Accept": "*/*"})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except Exception as e:
            err = e
            time.sleep(20 * (attempt + 1))
    sys.exit(f"Could not read {url}: {err}")


def need(ok, message):
    if not ok:
        sys.exit("Stopped, nothing changed: " + message)


def read_tuik(name, raw):
    try:
        sh = xlrd.open_workbook(file_contents=raw).sheet_by_index(0)
    except Exception as e:
        sys.exit(f"Stopped, nothing changed: TÜİK's {name} file could not be opened ({e}).")
    cols, rows, r = list(range(2, 12)) + list(range(13, 23)), [], 4
    while r + 3 < sh.nrows:
        try:
            survey = int(float(sh.cell_value(r, 0)))
        except ValueError:
            break
        share, mean, med = ([sh.cell_value(r + k, c) for c in [1] + cols] for k in (1, 2, 3))
        need(all(isinstance(x, float) for x in share + mean + med[:1]), f"{name} {survey} has missing cells.")
        need(abs(share[0] - 100) < 0.01 and 99.8 <= sum(share[1:]) <= 100.2, f"{name} {survey} shares do not sum to 100.")
        need(abs(sum(mean[1:]) / 20 / mean[0] - 1) < 0.001, f"{name} {survey} group averages do not match the total.")
        need(mean[1] > 0 and all(a < b for a, b in zip(mean[1:], mean[2:])), f"{name} {survey} groups are not in order.")
        rows += [[survey - 1, survey, i + 1, round(share[i + 1], 3), round(mean[i + 1], 2), round(mean[0], 2), round(med[0], 2)] for i in range(20)]
        r += 4
    years = sorted({x[0] for x in rows})
    need(years and years[0] == 2005 and years == list(range(2005, years[-1] + 1)), f"{name} does not run from 2005 without gaps; the table layout may have changed.")
    return rows


def monthly_prices(first):
    """Monthly prices from the first month of the latest income year, with that year's average set to 100."""
    raw = fetch(OECD_CPI % first).decode("utf-8-sig")
    index = {}
    for r in csv.DictReader(io.StringIO(raw)):
        need(r.get("REF_AREA") == "TUR" and r.get("MEASURE") == "CPI" and r.get("OBS_VALUE"), "the OECD's price file does not look as expected.")
        y, m = map(int, r["TIME_PERIOD"].split("-"))
        need((y, m) not in index, "the OECD's price file repeats a month.")
        index[y, m] = float(r["OBS_VALUE"])
    months = sorted(index)
    need(len(months) >= 12 and months == [(first + k // 12, k % 12 + 1) for k in range(len(months))], f"the OECD's prices have gaps or do not cover all of {first}.")
    need(all(0.9 < index[b] / index[a] < 1.3 for a, b in zip(months, months[1:])), "the OECD's price index jumps between months.")
    base = sum(index[first, m] for m in range(1, 13)) / 12
    path = DATA / "cpi_monthly.csv"
    if path.exists():
        with open(path) as f:
            shown = max((int(r["year"]), int(r["month"])) for r in csv.DictReader(f))
        need(months[-1] >= shown, f"the OECD's prices end in {months[-1][1]}/{months[-1][0]}, before the page's {shown[1]}/{shown[0]}.")
    return [[y, m, round(100 * index[y, m] / base, 4)] for y, m in months]


def world_bank(country, indicator):
    j = json.loads(fetch(WB % (country, indicator)))
    need(len(j) > 1 and j[1], f"the World Bank returned no {indicator} for {country}.")
    return {int(x["date"]): x["value"] for x in j[1] if x["value"] is not None}


def deflators(last):
    with open(DATA / "deflators.csv") as f:
        old = {int(r["income_year"]): {k: float(v) for k, v in r.items()} for r in csv.DictReader(f)}
    known = max(old)
    if known >= last:
        return old
    cpi, fx, us = world_bank("TUR", "FP.CPI.TOTL"), world_bank("TUR", "PA.NUS.FCRF"), world_bank("USA", "FP.CPI.TOTL")
    need(known in cpi and known in fx, f"World Bank data for {known} are missing.")
    scale = old[known]["cpi_turkiye_2010"] / cpi[known]
    for y in range(known + 1, last + 1):
        need(y in cpi and y in fx, f"TÜİK has {y} incomes, but the World Bank has no {y} prices or exchange rate yet. Try again later.")
        if y in us and y - 1 in us:
            growth = us[y] / us[y - 1]
        else:
            series = json.loads(fetch(BLS + f"?startyear={y - 1}&endyear={y}"))["Results"]["series"][0]["data"]
            months = {k: [float(m["value"]) for m in series if int(m["year"]) == k and m["period"] != "M13" and m["value"] not in ("-", "")] for k in (y - 1, y)}
            need(all(len(v) >= 11 for v in months.values()), f"US prices for {y} are not complete yet.")
            growth = (sum(months[y]) / len(months[y])) / (sum(months[y - 1]) / len(months[y - 1]))
        old[y] = {"income_year": y, "cpi_turkiye_2010": cpi[y] * scale, "try_per_usd": fx[y], "cpi_us_2010": old[y - 1]["cpi_us_2010"] * growth}
        need(all(math.isfinite(v) and v > 0 for v in old[y].values()), f"prices for {y} look wrong.")
    return old


def read_wid(path):
    with open(path, encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))
    want = {f"p{i}p{i + 1}" for i in range(100)} | {"p0p100"}
    inc = [r for r in rows if r["variable"].startswith("acainc") and r["percentile"] in want and int(r["year"]) >= 2002]
    idx = [r for r in rows if r["variable"].startswith("inyixx") and int(r["year"]) >= 2002]
    years = sorted({int(r["year"]) for r in inc})
    need(years and len(inc) == 101 * len(years) and sorted(int(r["year"]) for r in idx) == years, "the WID export needs acainc for all 100 percentiles and p0p100, plus inyixx, for every year.")
    out = [[int(r["year"]), r["percentile"], round(float(r["value"]), 1), r.get("data_quality", "")] for r in inc]
    return out + [[int(r["year"]), "price_index", float(r["value"]), r.get("data_quality", "")] for r in idx], years[-1]


def text(header, rows):
    b = io.StringIO()
    w = csv.writer(b, lineterminator="\n")
    w.writerow(header)
    w.writerows(rows)
    return b.getvalue()


def main():
    new = {}
    tuik = {n: read_tuik(n, fetch(TUIK % i)) for n, i in TABLES.items()}
    lasts = {rows[-1][0] for rows in tuik.values()}
    need(len(lasts) == 1, "the two TÜİK tables end in different years.")
    last = lasts.pop()
    with open(DATA / "tuik_households.csv") as f:
        shown = max(int(r["income_year"]) for r in csv.DictReader(f))
    need(last >= shown, f"TÜİK's tables end in {last}, before the page's {shown}.")
    for n, rows in tuik.items():
        new[n] = text(COLS, rows)
    export = ROOT / "wid_export.csv"
    if export.exists():
        rows, wid_last = read_wid(export)
        need(wid_last <= last, f"the WID export runs to {wid_last}, but prices only run to {last}.")
        new["wid_percentiles"] = text(["year", "percentile", "value", "data_quality"], rows)
    d = deflators(last)
    new["deflators"] = text(["income_year", "cpi_turkiye_2010", "try_per_usd", "cpi_us_2010"], [[y] + [round(d[y][k], 6) for k in ("cpi_turkiye_2010", "try_per_usd", "cpi_us_2010")] for y in sorted(d)])
    prices = monthly_prices(last)
    new["cpi_monthly"] = text(["year", "month", "index"], prices)
    changed = [n for n, t in new.items() if (DATA / f"{n}.csv").read_text().replace("\r\n", "\n") != t]
    for n in changed:
        (DATA / f"{n}.csv").write_text(new[n])
    if set(changed) - {"cpi_monthly"}:
        (DATA / "updated.txt").write_text(datetime.date.today().isoformat() + "\n")  # the date stamp on the income page
    print(f"TÜİK incomes run to {last} and prices to {prices[-1][1]}/{prices[-1][0]}. " + (f"Updated: {', '.join(changed)}." if changed else "Nothing new."))


if __name__ == "__main__":
    main()
