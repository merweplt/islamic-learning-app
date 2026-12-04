"""Vendor verified OFL static UI fonts from a pinned official Expo Google Fonts commit."""
import hashlib, io, json, urllib.request
from pathlib import Path
from fontTools.ttLib import TTFont
root=Path(__file__).resolve().parents[1]
target=root/'assets/fonts/typography'
target.mkdir(parents=True,exist_ok=True)
def fetch(url):
 request=urllib.request.Request(url,headers={'User-Agent':'AYETIZ-font-vendor'})
 with urllib.request.urlopen(request,timeout=45) as response:return response.read()
commit=json.loads(fetch('https://api.github.com/repos/expo/google-fonts/commits/main'))['sha']
base=f'https://raw.githubusercontent.com/expo/google-fonts/{commit}/font-packages'
records=[]
for family,variants in [('manrope',[(400,'Regular'),(500,'Medium'),(600,'SemiBold'),(700,'Bold')]),('lora',[(400,'Regular'),(600,'SemiBold'),(700,'Bold')])]:
 license_url=f'{base}/{family}/LICENSE_FONT'
 license_data=fetch(license_url)
 if b'SIL OPEN FONT LICENSE' not in license_data:raise RuntimeError('Unexpected font license')
 (target/(family.title()+'-OFL.txt')).write_bytes(license_data)
 for weight,label in variants:
  name=f'{family.title()}_{weight}{label}.ttf';url=f'{base}/{family}/{weight}{label}/{name}'
  data=fetch(url);font=TTFont(io.BytesIO(data));cmap=font.getBestCmap()
  if not all(ord(c) in cmap for c in 'ÇĞİÖŞÜçğıöşü'):raise RuntimeError('Missing Turkish glyphs')
  if font['OS/2'].usWeightClass!=weight or 'fvar' in font:raise RuntimeError('Expected static weight')
  (target/name).write_bytes(data)
  records.append({'file':name,'weight':weight,'source':url,'license':'SIL OFL 1.1','sha256':hashlib.sha256(data).hexdigest(),'bytes':len(data)})
(target/'sources.json').write_text(json.dumps({'commit':commit,'fonts':records},ensure_ascii=False,indent=2),encoding='utf-8')
licenses=[{'family':family,'purpose':'Başlıklar' if family=='Lora' else 'Arayüz metinleri','license':'SIL Open Font License 1.1','text':(target/(family+'-OFL.txt')).read_text(encoding='utf-8'),'source':f'https://github.com/expo/google-fonts/tree/{commit}/font-packages/{family.lower()}'} for family in ['Lora','Manrope']]
(target/'licenses.json').write_text(json.dumps(licenses,ensure_ascii=False,indent=2),encoding='utf-8')
print(f'Vendored {len(records)} static fonts, Turkish glyphs verified, total {sum(r["bytes"] for r in records)} bytes.')
