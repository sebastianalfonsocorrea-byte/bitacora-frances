# Genera tests/fixtures/conjugaisons.json con verbecc para comprobar el conjugador.
# Uso (en un entorno virtual con `pip install verbecc`, fuera del repo):
#   python -I tools/verbecc-fixture.py content/verbos/verbos.json tests/fixtures/conjugaisons.json
# verbecc se usa solo como herramienta; sus datos (derivados de Verbiste, GPL) no se publican.
import json, sys, logging
logging.disable(logging.CRITICAL)
from verbecc import CompleteConjugator
src, out = sys.argv[1], sys.argv[2]
verbs = json.load(open(src, encoding='utf8'))['verbos']
c = CompleteConjugator(lang='fr')
KEYS = {
  'present': ('indicatif', 'présent'), 'imparfait': ('indicatif', 'imparfait'),
  'futur_simple': ('indicatif', 'futur-simple'), 'conditionnel': ('conditionnel', 'présent'),
  'subjonctif': ('subjonctif', 'présent'), 'imperatif': ('imperatif', 'imperatif-présent'),
}
PR = {('1','s'):0,('2','s'):1,('3','s'):2,('1','p'):3,('2','p'):4,('3','p'):5}
res = {}
for v in verbs:
    inf = v['inf']
    base = inf[3:] if inf.startswith('se ') else inf[2:] if inf.startswith("s'") else inf
    data = json.loads(c.conjugate(base).to_json())
    moods = data['moods']
    row = {}
    for k, (m, t) in KEYS.items():
        forms = [None]*6
        for e in moods.get(m, {}).get(t, []):
            p = PR.get((str(e.get('p')), e.get('n')))
            if p is None or forms[p] is not None: continue
            if e.get('g') == 'f': continue
            forms[p] = e['c']
        row[k] = forms
    part = moods.get('participe', {})
    row['pp'] = part.get('participe-passé')
    row['ppres'] = part.get('participe-présent')
    res[inf] = row
# Formato de la fixture: formas sin sujeto ni pronombre reflexivo, solo masculino singular en participios.
import re
SUBJ = re.compile(r"^(que |qu')?(je |j'|tu |il |nous |vous |ils )?")
fixture = {}
for inf, row in res.items():
    r = {}
    for k, v in row.items():
        if k in ('pp', 'ppres'):
            r[k] = sorted({c for e in (v or []) for c in e['c'] if e.get('g', 'm') == 'm' and e.get('n', 's') == 's'})
        else:
            r[k] = [None if x is None else sorted({SUBJ.sub('', c) for c in x}) for x in v]
    fixture[inf] = r
json.dump({"_nota": "Formas simples de referencia generadas sin conexión con verbecc (tools/verbecc-fixture.py) solo para comprobar el conjugador. Sin sujeto ni pronombre reflexivo.", "verbos": fixture},
          open(out, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print(len(fixture), 'verbos')
