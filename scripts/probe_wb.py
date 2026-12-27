import json, urllib.request
for ind in ('NY.GDP.PCAP.PP.KD', 'NY.GNP.PCAP.PP.CD', 'NY.GDP.PCAP.PP.CD'):
    for y in ('2005', '2024', '2025'):
        u = f'https://api.worldbank.org/v2/country/all/indicator/{ind}?format=json&date={y}&per_page=400'
        for r in json.load(urllib.request.urlopen(u, timeout=90))[1]:
            if r['value']: print('WB>', ind, y, r['country']['id'], r['value'])
