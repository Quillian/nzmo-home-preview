import json, sys, collections
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / '.github/quality/results'
OUT.mkdir(exist_ok=True)
issues = []
class Page(HTMLParser):
    def __init__(self, path):
        super().__init__(); self.path=path; self.ids=[]; self.h1=0; self.refs=[]
        self.faq_depth = 0
        self.faq_counts = []
        self.reading_number = False
        self.faq_numbers = []
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if tag == 'div':
            if self.faq_depth:
                self.faq_depth += 1
            elif {'faq', 'jb-faq'}.intersection(a.get('class', '').split()):
                self.faq_depth = 1
                self.faq_counts.append(0)
                self.faq_numbers.append([])
        if tag == 'details' and self.faq_depth:
            self.faq_counts[-1] += 1
            self.faq_numbers[-1].append('')
        if tag == 'span' and self.faq_depth and self.faq_numbers[-1] and 'n' in a.get('class', '').split():
            self.reading_number = True
        if a.get('id'): self.ids.append(a['id'])
        if tag=='h1': self.h1+=1
        if tag=='img' and 'alt' not in a: self.add('missing-alt',a.get('src',''))
        for attr in ('src','href'):
            u=a.get(attr,''); p=urlsplit(u)
            if u and not p.scheme and not p.netloc and p.path:
                target=(ROOT / unquote(p.path).lstrip('/')) if p.path.startswith('/') else self.path.parent / unquote(p.path)
                if not target.exists(): self.add('missing-file',u)
    def handle_endtag(self, tag):
        if tag == 'span':
            self.reading_number = False
        if tag == 'div' and self.faq_depth:
            self.faq_depth -= 1
    def handle_data(self, data):
        if self.reading_number:
            self.faq_numbers[-1][-1] += data
    def add(self,rule,value): issues.append({'page':self.path.relative_to(ROOT).as_posix(),'rule':rule,'value':value})
required_faq = set(json.loads(Path(__file__).with_name('product-routes.json').read_text(encoding='utf-8')))
required_faq.update({'resheniya/index.html', 'potolki/sravnenie/index.html'})
required_faq.update(p.relative_to(ROOT).as_posix() for p in (ROOT / 'servis').glob('*/index.html'))
files=[p for p in ROOT.rglob('*.html') if not any(x.startswith('.') or x=='node_modules' for x in p.relative_to(ROOT).parts)]
for p in files:
    page=Page(p);page.feed(p.read_text(encoding='utf-8'))
    if (page.faq_counts or p.relative_to(ROOT).as_posix() in required_faq) and page.faq_counts != [10]:
        page.add('faq-question-count', str(page.faq_counts))
    for numbers in page.faq_numbers:
        if numbers != [str(i) for i in range(1, 11)]:
            page.add('faq-number-sequence', str(numbers))
    if p.name=='index.html' and page.h1!=1:page.add('h1-count',str(page.h1))
    for ident,n in collections.Counter(page.ids).items():
        if n>1:page.add('duplicate-id',ident)
issues=sorted(issues,key=lambda x:json.dumps(x,sort_keys=True))
baseline=Path(__file__).with_name('static-baseline.json')
if '--baseline' in sys.argv:baseline.write_text(json.dumps(issues,ensure_ascii=False,indent=2),encoding='utf-8')
known=json.loads(baseline.read_text(encoding='utf-8')) if baseline.exists() else []
new=[x for x in issues if x not in known]
report={'pages':len(files),'issues':issues,'new':new,'counts':dict(collections.Counter(x['rule'] for x in issues))}
(OUT/'static.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({k:v for k,v in report.items() if k not in ('issues','new')},ensure_ascii=False));print('New issues:',len(new))
sys.exit(bool(new))
