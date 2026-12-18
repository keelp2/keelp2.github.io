# Checks the page against the scanner: see tools/page_check.js.
import json, re, sys
sys.path.insert(0, __import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), '..'))
import arb, report
html = open(sys.argv[1]).read()
D = json.loads(re.search(r'<script id="data" type="application/json">(.*?)</script>', html, re.S).group(1).replace('<\\/', '</'))
js = {r[0]: r for r in json.load(open(sys.argv[3]))}
budget = float(sys.argv[2]); fields = arb.Opportunity.__dataclass_fields__
bad = 0
for i, row in enumerate(D['rows']):
    o = arb.Opportunity(**{k: v for k, v in row.items() if k in fields})
    py = report.at_budget(o, budget, D['meta']['model'])
    j = js[i]
    if py is None:
        continue
    ce = py[0]
    if abs(ce - j[1]) > max(2, 0.002 * abs(ce)):
        bad += 1
        print('MISMATCH', o.kind, o.item_id, o.buy_city, o.sell_city, 'py', ce, 'js', round(j[1]), j[3:])
print('checked', len(D['rows']), 'mismatches', bad)
