from concurrent.futures import ThreadPoolExecutor
from urllib.request import urlopen
from hashlib import sha256
import re,sys
base='https://bl00dlust-java.github.io/'
def read(p):
 with urlopen(base+p,timeout=35) as r: return r.read()
page=read('')
paths=['','classic.html','hub.html','bug-report.html','admin/','admin/dashboard.html','js/app.js','js/app-sidebar.js','data/simulators.json','data/hub-content.json']+re.findall(r'href="/(assets/[^"]+)"',page.decode())
def check(p):
 try:return sha256(read(p)).hexdigest()+'  /'+p
 except Exception as e: return str(e)+'  /'+p
with ThreadPoolExecutor(4) as pool: print(*pool.map(check,paths),sep='\n')
