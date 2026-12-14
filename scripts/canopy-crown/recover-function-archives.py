"""Read-only recovery of exact live ZIPs from this repository's release artifacts."""
import os,json,hashlib,zipfile,io,re,time,urllib.request,urllib.error
from pathlib import Path
repo='TheCryptoArborist/tree-token.xyz'
base='https://api.github.com/repos/'+repo
class Redirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,req,fp,code,msg,headers,newurl):
  next_req=super().redirect_request(req,fp,code,msg,headers,newurl)
  if next_req is not None:next_req.remove_header('Authorization')
  return next_req
opener=urllib.request.build_opener(Redirect())
def get(path):
 req=urllib.request.Request(base+path,headers={'Authorization':'Bearer '+os.environ['GITHUB_TOKEN'],'Accept':'application/vnd.github+json','User-Agent':'Canopy-package-recovery'})
 for attempt in range(4):
  try:
   with opener.open(req,timeout=60) as r:return r.read()
  except urllib.error.HTTPError as e:
   if e.code not in [429,500,502,503,504] or attempt==3:raise
   time.sleep(2**attempt)
functions=json.loads(Path('docs/canopy-crown/package-recovery/baseline-functions.json').read_text())
wanted={f['d']:f['n'] for f in functions if f['n']!='canopy-wallet-review'}
out=Path('.netlify/canopy-package-recovery');out.mkdir(parents=True,exist_ok=True)
found={};examined=[];errors=[]
def inspect(data,source,depth=0):
 digest=hashlib.sha256(data).hexdigest()
 if digest in wanted:
  name=wanted[digest]
  if name not in found:
   (out/(name+'.zip')).write_bytes(data);found[name]={'sha256':digest,'source':source};print('Recovered '+name,flush=True)
 if depth>=2:return
 try:
  with zipfile.ZipFile(io.BytesIO(data)) as z:
   for f in z.infolist():
    if f.filename.endswith('.zip') and f.file_size<50_000_000:inspect(z.read(f),source+'!'+f.filename,depth+1)
 except zipfile.BadZipFile:pass
for folder in ['production','docs/arcade-countdown-records-20261122','docs/arcade-seasonal-records-20261122']:
 for p in Path(folder).rglob('*.zip'):inspect(p.read_bytes(),str(p))
artifacts=[]
for page in range(1,100):
 rows=json.loads(get('/actions/artifacts?per_page=100&page='+str(page)))['artifacts'];artifacts.extend(rows)
 if len(rows)<100:break
# Release candidates and source archives can contain original function ZIPs.
selected=[a for a in artifacts if not a['expired'] and re.search(r'(candidate|source-review|function-packages|publication|swap.*publish)',a['name']) and not re.search(r'(browser|sti-|tree-earn|market|metals|stablecoin|daily-layout|grove-grounding|christmas-candidate)',a['name']) and a['size_in_bytes']<50_000_000]
for a in selected:
 try:inspect(get('/actions/artifacts/'+str(a['id'])+'/zip'),'artifact:'+str(a['id'])+':'+a['name']);examined.append(a['id'])
 except Exception as e:errors.append({'artifactId':a['id'],'type':type(e).__name__})
 if len(found)==len(wanted):break
report={'baselineDeploy':'6b1abcb4f3db0ba3ad8f632f','targetPackages':len(wanted),'recovered':found,'artifactsInspected':len(examined),'errors':errors,'missing':[{'name':n,'sha256':h} for h,n in wanted.items() if n not in found],'productionChanged':False}
(out/'report.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({'recovered':len(found),'missing':report['missing'],'artifactsInspected':len(examined),'errors':len(errors),'productionChanged':False}),flush=True)
