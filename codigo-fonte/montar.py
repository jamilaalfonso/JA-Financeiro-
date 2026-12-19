import re,os,shutil,json
r=os.path.dirname(os.path.abspath(__file__)); L=lambda p:open(os.path.join(r,p),encoding='utf-8').read()
libs='\n;'.join(L('bibliotecas/'+n) for n in('exceljs.min.js','jspdf.umd.min.js','jspdf.plugin.autotable.min.js'))
app='\n'.join(L('src/'+n) for n in('motor.js','base.js','telas.js','acoes.js','sync.js'))
esc=lambda s:re.sub(r'</script',r'<\\/script',s,flags=re.I).replace('//# sourceMappingURL','//')
def gera(seed,head,saida):
    h=L('src/base.html')
    for k,v in(('/*CSS*/',L('src/estilo.css')),('/*HEAD*/',head),('/*SEED*/',L('src/'+seed).replace('<','\\u003c')),('/*LIBS*/',esc(libs)),('/*APP*/',esc(app))): h=h.replace(k,v,1)
    open(saida,'w',encoding='utf-8').write(h); print(saida,len(h)//1024,'KB')
if os.path.exists(os.path.join(r,'src','seed.json')): gera('seed.json','',os.path.join(r,'JA_Gestao_Financeira.html'))  # versão local, só com dados pessoais (não fica no GitHub)
W=os.path.join(r,'..')  # publica direto na raiz do repositório; os.makedirs(W,exist_ok=True)
gera('seed_web.json','<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icone-192.png"><script src="config.js"></script>',os.path.join(W,'index.html'))
for f in('manifest.webmanifest','sw.js','icone-192.png','icone-512.png'): shutil.copy(os.path.join(r,'web_src',f),os.path.join(W,f))
if not os.path.exists(os.path.join(W,'config.js')): shutil.copy(os.path.join(r,'web_src','config.js'),os.path.join(W,'config.js'))
