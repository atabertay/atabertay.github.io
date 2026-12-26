"""Can GitHub reach BDDK's monthly and weekly bulletins, and what do the tables hold?"""
import json, os, time, urllib.parse, urllib.request
B = 'https://www.bddk.org.tr'
GROUPS = [10001, 10002, 10003, 10004, 10005, 10006, 10007, 10008, 10009, 10010]
os.makedirs('probe', exist_ok=True)
def get(url, data=None):
    body = urllib.parse.urlencode(data).encode() if data else None
    r = urllib.request.Request(url, body, {'User-Agent': 'atabertay.com data updater', 'X-Requested-With': 'XMLHttpRequest'})
    t = time.time()
    with urllib.request.urlopen(r, timeout=60) as f: s = f.read().decode('utf-8', 'replace')
    return s, time.time() - t
def table(no, y, m):
    d = [('tabloNo', no), ('yil', y), ('ay', m), ('paraBirimi', 'TL')] + [(f'taraf[{i}]', g) for i, g in enumerate(GROUPS)]
    s, t = get(B + '/BultenAylik/tr/Home/BasitRaporGetir', d)
    return json.loads(s), t
for y, m in ((2026, 10), (2018, 1), (2010, 1), (2003, 1)):
    for no in range(1, 18):
        try:
            j, t = table(no, y, m)
            json.dump(j, open(f'probe/m{no:02}_{y}_{m:02}.json', 'w'), ensure_ascii=False)
            print(y, m, no, 'ok' if j.get('success') else j.get('error'), len(j['Json']['data']['rows']) if j.get('success') else '', f'{t:.1f}s', flush=True)
        except Exception as e: print(y, m, no, 'FAILED', repr(e), flush=True)
        time.sleep(0.4)
try:
    s, t = get(B + '/BultenHaftalik'); open('probe/weekly.html', 'w').write(s); print('weekly', len(s), f'{t:.1f}s')
except Exception as e: print('weekly FAILED', repr(e))
