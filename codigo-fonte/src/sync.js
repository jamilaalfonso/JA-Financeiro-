/* ===== SINCRONIZAÇÃO COM O GOOGLE DRIVE =====
   Os dados ficam num arquivo "J.A Gestão Financeira - dados.json" no Drive da usuária.
   Permissão drive.file: o aplicativo só enxerga os arquivos que ele mesmo criou. */
const GD_NOME='J.A Gestão Financeira - dados.json',GD_API='https://www.googleapis.com';
const SY={tk:null,exp:0,id:null,base:0,estado:'off',quando:0,email:'',fila:false,cliente:null,pend:false};
const syncOk=()=>!!(window.JA_CLIENT_ID&&/^https:$/.test(location.protocol));
const lsg=k=>{try{return localStorage.getItem(k)}catch(e){return null}},lss=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}};
function carregaGIS(){return new Promise((ok,er)=>{if(window.google&&google.accounts)return ok();const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;s.onload=ok;s.onerror=()=>er(Error('Sem internet para entrar com Google'));document.head.append(s)})}
async function token(prompt){
  await carregaGIS();
  return new Promise((ok,er)=>{
    SY.cliente=google.accounts.oauth2.initTokenClient({client_id:window.JA_CLIENT_ID,scope:'https://www.googleapis.com/auth/drive.file',login_hint:lsg('ja-conta')||undefined,
      callback:r=>{if(r.error)return er(Error(r.error));SY.tk=r.access_token;SY.exp=Date.now()+(r.expires_in-60)*1000;ok()},error_callback:e=>er(Error(e.type||'login cancelado'))});
    SY.cliente.requestAccessToken({prompt});
  });
}
async function gd(url,op={}){
  const r=await fetch(GD_API+url,{...op,headers:{Authorization:'Bearer '+SY.tk,...(op.headers||{})}});
  if(r.status===401){SY.tk=null;throw Error('sessão expirada')}
  if(!r.ok)throw Error('Drive respondeu '+r.status);
  return r;
}
const sem=()=>!SY.tk||Date.now()>SY.exp;
async function meta(){
  if(SY.id){try{return await(await gd(`/drive/v3/files/${SY.id}?fields=id,appProperties,trashed`)).json()}catch(e){if(String(e.message).includes('404'))SY.id=null;else throw e}}
  const q=encodeURIComponent(`name='${GD_NOME}' and trashed=false`),L=(await(await gd(`/drive/v3/files?q=${q}&fields=files(id,appProperties)&orderBy=modifiedTime desc&spaces=drive`)).json()).files||[];
  if(L[0])SY.id=L[0].id;return L[0]||null;
}
function corpo(dados,metaObj){const b='ja'+Date.now();return{headers:{'Content-Type':'multipart/related; boundary='+b},body:`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metaObj)}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(dados)}\r\n--${b}--`}}
async function envia(dados,nome){
  const m={appProperties:{savedAt:String(dados.savedAt||0)}};
  if(nome||!SY.id){const r=await(await gd('/upload/drive/v3/files?uploadType=multipart&fields=id',{method:'POST',...corpo(dados,{...m,name:nome||GD_NOME,mimeType:'application/json'})})).json();if(!nome)SY.id=r.id;return}
  await gd(`/upload/drive/v3/files/${SY.id}?uploadType=multipart&fields=id`,{method:'PATCH',...corpo(dados,m)});
}
const vazio=s=>!s.despesas.length&&!s.entradas.length&&!Object.keys(s.acerto.meses).length;
const marca=(e,falar)=>{SY.estado=e;if(e==='ok'){SY.quando=Date.now();lss('ja-base',String(SY.base))}rodape();if(falar)aviso(falar)};
/* compara o Drive com o que está neste aparelho e acerta os dois */
async function sincroniza(falar){if(SR)return;
  if(!syncOk()||sem()||SY.fila)return;SY.fila=true;marca('indo');
  try{
    const f=await meta(),R=f?+((f.appProperties||{}).savedAt||0):null,L=S.savedAt||0,mudouAqui=L>SY.base;
    if(f==null){if(vazio(S)){marca('vazio');return}await envia(S);SY.base=L;return marca('ok',falar&&'Dados enviados para o Google Drive.')}
    if(R>SY.base&&R!==L){
      const nuvem=await(await gd(`/drive/v3/files/${SY.id}?alt=media`)).json();
      if(mudouAqui&&!vazio(S)){ /* mexeu nos dois lugares: fica o mais recente, o outro vira uma cópia no Drive */
        const perde=L>R?nuvem:S;await envia(perde,`J.A conflito ${new Date((perde.savedAt||Date.now())).toLocaleString('pt-BR').replace(/[/:]/g,'-')}.json`);
        if(L>R){await envia(S);SY.base=L;return marca('ok','Havia alterações em outro aparelho. Ficou a versão deste; a outra foi guardada no Drive como conflito.')}
      }
      S=nuvem;migrar(S);SY.base=R;S.savedAt=R;desfazer=[];await kp('estado',S);render();setTimeout(()=>{if(typeof lerBaba==='function'&&lerBaba())render()},1500);return marca('ok',falar||mudouAqui?'Dados atualizados com o Google Drive.':'');
    }
    if(L>(R||0)){await envia(S);SY.base=L}
    marca('ok',falar&&'Tudo sincronizado.');
  }catch(e){console.error(e);marca('erro',falar&&('Não consegui sincronizar: '+e.message))}finally{SY.fila=false;if(SY.pend){SY.pend=false;setTimeout(sincroniza,500)}}
}
let tsy;function agendaSync(){if(!syncOk()||!lsg('ja-conta'))return;clearTimeout(tsy);if(SY.fila){SY.pend=true;return}tsy=setTimeout(()=>sem()?marca('toque'):sincroniza(),2500)}
async function entrar(){
  SY.entrando=true;marca('indo');
  try{await token(lsg('ja-conta')?'':'consent');
    try{const u=(await(await gd('/drive/v3/about?fields=user(emailAddress)')).json()).user;SY.email=u.emailAddress;lss('ja-conta',SY.email)}catch(e){lss('ja-conta','sim')}
    await sincroniza(true);if(SY.estado==='vazio')aviso('Conectado. Restaure sua cópia de segurança em Dados e backup: ela vai para o Drive.');render();
  }catch(e){marca('toque');aviso('Não foi possível entrar: '+e.message)}finally{SY.entrando=false}
}
/* espera a sincronização terminar antes de mexer nos dados ou gerar arquivos (evita usar dados velhos de outro aparelho) */
const sincronizando=()=>syncOk()&&!!lsg('ja-conta')&&(SY.entrando||SY.fila);
function espera(){return new Promise(ok=>{const t0=Date.now(),v=()=>!sincronizando()||Date.now()-t0>20000?ok():setTimeout(v,200);v()})}
function sair(){if(SY.tk&&window.google)try{google.accounts.oauth2.revoke(SY.tk)}catch(e){}SY.tk=null;SY.id=null;lss('ja-conta',null);lss('ja-base',null);marca('off');render();aviso('Desconectado do Google. Os dados continuam neste aparelho.')}
function rodape(){const e=$('#sy');if(!e)return;const t={off:'',indo:'Sincronizando…',ok:'Salvo no Drive'+(SY.quando?' às '+new Date(SY.quando).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):''),erro:'Drive: não sincronizou',toque:'Toque para sincronizar',vazio:'Drive vazio: restaure a cópia'}[SY.estado];e.textContent=t;e.className='sy '+SY.estado;e.hidden=!t}
if(syncOk()){
  SY.base=+(lsg('ja-base')||0);
  if(lsg('ja-conta'))SY.estado='toque';
  /* o Google só renova o acesso depois de um toque: o primeiro toque de cada abertura já sincroniza */
  document.addEventListener('pointerdown',()=>{if(lsg('ja-conta')&&sem()&&SY.estado!=='indo')entrar()},true);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!sem())sincroniza()});
  setInterval(()=>{if(!document.hidden&&!sem())sincroniza()},60000);
  if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
}
