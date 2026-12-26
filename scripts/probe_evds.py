import sys
sys.path.insert(0, 'scripts')
import update_rates as u
old = [s for s in u.ask('serieList/type=json&code=bie_senfbek')]
for s in old:
    print('A|', s['SERIE_CODE'], '|', s['SERIE_NAME'][:140], '|', s.get('START_DATE'), s.get('END_DATE'))
u.main()
for f in ('rates', 'expectations'):
    for l in open(f'bank-monitor/data/{f}.csv'): print(f'{f}>', l.strip())
for s in old:
    if '12 ay' in s['SERIE_NAME']:
        for k, v in u.series(s['SERIE_CODE'], 30).items(): print('OLD>', s['SERIE_CODE'], u.month(k), v)
