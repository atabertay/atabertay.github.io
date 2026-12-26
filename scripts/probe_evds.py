import re, sys, json
sys.path.insert(0, 'scripts')
from update_rates import ask
g = ask('datagroups/mode=0&type=json')
hit = [x for x in g if re.search(r'beklenti|eğilim anket|tüketici güven', str(x.get('DATAGROUP_NAME')), re.I)]
for x in hit: print('G|', x['DATAGROUP_CODE'], '|', x['DATAGROUP_NAME'][:120], '|', x.get('FREQUENCY_STR'), x.get('START_DATE'), x.get('END_DATE'))
for x in hit:
    for s in ask(f"serieList/type=json&code={x['DATAGROUP_CODE']}"):
        n = str(s['SERIE_NAME'])
        if re.search(r'enflasyon|tüfe|tüketici fiyat|fiyatlar', n, re.I) and re.search(r'12|yıl|on iki', n, re.I): print('S|', x['DATAGROUP_CODE'], '|', s['SERIE_CODE'], '|', n[:170], '|', s.get('START_DATE'), s.get('END_DATE'))
