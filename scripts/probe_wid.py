import csv, io, zipfile, urllib.request, collections
U = 'https://wid.world/bulk_download/wid_all_data.zip'
r = urllib.request.Request(U, headers={'User-Agent': 'Mozilla/5.0 (atabertay.com data updater)'})
with urllib.request.urlopen(r, timeout=300) as f:
    print('status', f.status, f.headers.get('Content-Length'), f.headers.get('Last-Modified'))
    with open('/tmp/wid.zip', 'wb') as o:
        while b := f.read(1 << 22): o.write(b)
z = zipfile.ZipFile('/tmp/wid.zip')
print(len(z.namelist()), z.namelist()[:8])
A = {'acainc992j', 'adiinc992j', 'aptinc992j', 'anninc992i', 'xlcusp999i', 'xlcusx999i', 'inyixx999i', 'npopul999i', 'npopul992i'}
Y = {'2005', '2010', '2015', '2020', '2021', '2022', '2023', '2024', '2025'}
rows = []; have = collections.Counter()
for n in z.namelist():
    if not n.split('/')[-1].startswith('WID_data_'): continue
    c = n.split('WID_data_')[1][:-4]
    for d in csv.DictReader(io.TextIOWrapper(z.open(n), 'utf-8'), delimiter=';'):
        v, p, y = d['variable'], d['percentile'], d['year']
        if v in A and y in Y and (p == 'p0p100' or (c == 'TR' and v in ('acainc992j', 'adiinc992j', 'aptinc992j'))):
            rows.append([c, v, p, y, d['value']])
            if p == 'p0p100': have[v, y] += 1
for k in sorted(have): print('N|', *k, have[k])
with open('probe_wid.csv', 'w', newline='') as f:
    w = csv.writer(f); w.writerow(['country', 'variable', 'percentile', 'year', 'value']); w.writerows(rows)
m = [n for n in z.namelist() if 'WID_countries' in n][0]
open('probe_countries.csv', 'wb').write(z.read(m))
t = [n for n in z.namelist() if n.endswith('metadata_TR.csv')][0]
for d in csv.DictReader(io.TextIOWrapper(z.open(t), 'utf-8'), delimiter=';'):
    if d['variable'] in A: print('M|', {k: str(v)[:400] for k, v in d.items()})
