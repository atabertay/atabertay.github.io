import json, os, re, urllib.request
B = 'https://evds3.tcmb.gov.tr/igmevdsms-dis/'
K = os.environ.get('EVDS_KEY', '').strip()
print('key present:', bool(K))
def get(p):
    r = urllib.request.Request(B + p, headers={'key': K, 'User-Agent': 'atabertay.com data updater'})
    try:
        with urllib.request.urlopen(r, timeout=60) as f: return json.loads(f.read().decode('utf-8'))
    except urllib.error.HTTPError as e: print('HTTP', e.code, p); return []
    except Exception as e: print('FAILED', type(e).__name__, p); return []
g = get('datagroups/mode=0&type=json')
print('groups', len(g))
for x in g:
    n = str(x.get('DATAGROUP_NAME', ''))
    if re.search(r'faiz|fonlama', n, re.I): print('G|', x.get('DATAGROUP_CODE'), '|', n[:110], '|', x.get('FREQUENCY_STR'), '|', x.get('START_DATE'), x.get('END_DATE'))
for c in ('bie_KTF17', 'bie_ktf17', 'bie_MT210AGS', 'bie_mt210ags', 'bie_apifon', 'bie_pyintbnk', 'bie_faizkor'):
    for s in get(f'serieList/type=json&code={c}'):
        print('S|', c, '|', s.get('SERIE_CODE'), '|', str(s.get('SERIE_NAME'))[:110], '|', s.get('FREQUENCY_STR'), '|', s.get('START_DATE'), s.get('END_DATE'))
for c in ('TP.KTF10', 'TP.KTF11', 'TP.KTF12', 'TP.KTF17', 'TP.KTFTUK', 'TP.KTF18', 'TP.TRY.MT06', 'TP.TRY.MT01', 'TP.APIFON4', 'TP.PY.P02.1H'):
    d = get(f'series={c}&startDate=01-11-2026&endDate=26-12-2026&type=json')
    print('D|', c, '|', json.dumps((d or {}).get('items', [])[-2:])[:300] if isinstance(d, dict) else d)
