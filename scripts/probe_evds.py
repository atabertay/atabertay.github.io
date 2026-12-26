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
for c in ('bie_kt100h','bie_mt100h','bie_bispolfaiz','bie_kt210a','bie_onrepofbap'):
    for x in get(f'serieList/type=json&code={c}'):
        n=str(x.get('SERIE_NAME'))
        if c=='bie_bispolfaiz' and not re.search('rkiye|TR',n+x.get('SERIE_CODE','')): continue
        print('S|',c,'|',x.get('SERIE_CODE'),'|',n[:150],'|',x.get('START_DATE'),x.get('END_DATE'))
for c in ('TP.KTF10','TP.KTF17','TP.TRY.MT06','TP.APIFON4','TP.PY.P02.1H','TP.BISTTLREF.ORAN'):
    for a,b in (('01-01-2002','15-02-2002'),('01-12-2026','26-12-2026')):
        d=get(f'series={c}&startDate={a}&endDate={b}&type=json')
        print('D|',c,'|',json.dumps((d or {}).get('items',[])[-2:] if isinstance(d,dict) else d)[:300])
