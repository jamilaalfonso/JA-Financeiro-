/* ===== ARMAZENAMENTO, FORMATOS E COMPONENTES ===== */
const $=(q,r=document)=>r.querySelector(q),$$=(q,r=document)=>[...r.querySelectorAll(q)];
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const NF=new Intl.NumberFormat('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const num=v=>NF.format(Math.abs(v)<.005?0:v).replace('-','−');
const rs=v=>{v=Math.abs(v||0)<.005?0:+v;return(v<0?'−':'')+'R$\u00a0'+NF.format(Math.abs(v))};
const pc=v=>(v*100).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';
const MS=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'],ML=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const mc=m=>m?MS[+m.slice(5,7)-1]+'/'+m.slice(2,4):'—',ml=m=>ML[+m.slice(5,7)-1]+' de '+m.slice(0,4);
const dt=d=>d?d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4):'—';
/* aceita "1.234,56", "1234.56", "R$ 10" e contas simples como "65*3+10" */
function ler(t){
  t=String(t).replace(/R\$|\s|\u00a0/g,'').replace(/−/g,'-');if(t==='')return null;
  const n=x=>{if(x.includes(','))x=x.replace(/\./g,'').replace(',','.');else if(/^\d{1,3}(\.\d{3})+$/.test(x))x=x.replace(/\./g,'');return+x};
  if(!/^[-+*/().,\d]+$/.test(t))return NaN;
  const tk=t.match(/\d[\d.,]*|[-+*/()]/g)||[];let i=0;
  const fat=()=>{const k=tk[i++];if(k==='(') {const v=ex();i++;return v}if(k==='-')return-fat();if(k==='+')return fat();return k===undefined?NaN:n(k)};
  const ter=()=>{let v=fat();while(tk[i]==='*'||tk[i]==='/'){const o=tk[i++],w=fat();v=o==='*'?v*w:v/w}return v};
  const ex=()=>{let v=ter();while(tk[i]==='+'||tk[i]==='-'){const o=tk[i++],w=ter();v=o==='+'?v+w:v-w}return v};
  const v=ex();return i<tk.length||!isFinite(v)?NaN:v;
}
/* nomes da família vêm dos dados, não do código */
const NM=()=>Object.assign({U:'',UF:'',F:'filha',O:'pai'},S&&S.config&&S.config.nomes);
const nmx=(s,...v)=>(Array.isArray(s)&&s.raw?s.reduce((a,x,i)=>a+x+(i<v.length?v[i]:''),''):String(s??'')).replace(/§(UF|U|F|O)§/g,(_,k)=>NM()[k]);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const I=(p)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const IC={ini:I('<path d="M3 11l9-7 9 7v9H3z"/><path d="M9 20v-6h6v6"/>'),pai:I('<rect x="3" y="3" width="8" height="10" rx="1"/><rect x="13" y="3" width="8" height="6" rx="1"/><rect x="3" y="15" width="8" height="6" rx="1"/><rect x="13" y="11" width="8" height="10" rx="1"/>'),des:I('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),ent:I('<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>'),ace:I('<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.3"/><path d="M2.5 20c0-4 2.5-6 5.5-6s5.500 2 5.500 6M15 14.500c3.500-.6 6 1.500 6 5"/>'),car:I('<rect x="2.500" y="5" width="19" height="14" rx="2"/><path d="M2.500 10h19M6 15h4"/>'),pro:I('<path d="M3 20h18M5 16l5-5 4 3 6-8"/>'),sim:I('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),dia:I('<circle cx="11" cy="11" r="7"/><path d="M16.500 16.500L21 21M8 11h6M11 8v6"/>'),dad:I('<ellipse cx="12" cy="5.500" rx="8" ry="2.800"/><path d="M4 5.500v13c0 1.500 3.600 2.800 8 2.800s8-1.300 8-2.800v-13M4 12c0 1.500 3.600 2.800 8 2.800s8-1.300 8-2.800"/>'),men:I('<path d="M4 6h16M4 12h16M4 18h16"/>'),lua:I('<path d="M20 14A8 8 0 1110 4a7 7 0 0010 10z"/>'),cal:I('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),liv:I('<circle cx="12" cy="12" r="9"/><path d="M8 12.500l2.800 2.800L16.500 9.500"/>'),din:I('<rect x="2.500" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.800"/>')};

/* ---- IndexedDB, com localStorage de reserva ---- */
let db=null,armaz='idb';
const abrir=()=>new Promise(r=>{try{const q=indexedDB.open('ja-financeiro',1);q.onupgradeneeded=()=>q.result.createObjectStore('kv');q.onsuccess=()=>{db=q.result;r(1)};q.onerror=()=>r(0)}catch(e){r(0)}});
const kg=k=>new Promise(r=>{if(!db){try{r(JSON.parse(localStorage.getItem('ja-'+k)))}catch(e){r(null)}return}const q=db.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>r(q.result??null);q.onerror=()=>r(null)});
const kp=(k,v)=>new Promise(r=>{if(!db){try{localStorage.setItem('ja-'+k,JSON.stringify(v));armaz='local';r(1)}catch(e){armaz='nenhum';r(0)}return}const t=db.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=()=>r(1);t.onerror=t.onabort=()=>{armaz='nenhum';r(0)}});

let S,SR=null,SIM=null,desfazer=[],ui={tela:'inicio',m:null,ab:{}};
let tsv,gravando=Promise.resolve();
function salvar(){if(SR)return gravando;S.savedAt=Date.now();gravando=gravando.then(()=>kp('estado',S)).then(()=>kp('desfazer',desfazer.slice(-15)));clearTimeout(tsv);tsv=setTimeout(()=>gravaPasta(false),4000);if(typeof agendaSync==='function')agendaSync();return gravando}
/* toda alteração passa por aqui: guarda ponto de desfazer, registra no histórico e salva */
function mut(desc,fn,quieto){
  if(typeof sincronizando==='function'&&sincronizando()){espera().then(()=>mut(desc,fn,quieto));return}
  if(SR){aviso('Você está vendo uma simulação. Saia dela para alterar os seus dados.','Sair da simulação',()=>{saiSim();render()});return}
  const antes=JSON.stringify(S);let r;try{r=fn()}catch(e){S=JSON.parse(antes);aviso('Não consegui aplicar: '+e.message);console.error(e);return}
  if(r===false)return;
  desfazer.push({desc,s:antes});if(desfazer.length>30)desfazer.shift();
  S.log.unshift({ts:Date.now(),desc});S.log.length=Math.min(S.log.length,800);
  salvar();render();if(!quieto)aviso(desc,'Desfazer',voltar);autoCopia();return r;
}
function voltar(){const u=desfazer.pop();if(!u)return aviso('Nada para desfazer.');const log=S.log;S=JSON.parse(u.s);S.log=log;S.log.unshift({ts:Date.now(),desc:'Desfeito: '+u.desc});salvar();render();aviso('Desfeito: '+u.desc)}
function aviso(t,b,f){t=nmx(t);if(b)$('#avs').replaceChildren();const d=document.createElement('div');d.innerHTML=`<span>${esc(t)}</span>`;if(b){const x=document.createElement('button');x.textContent=b;x.onclick=()=>{d.remove();f()};d.append(x)}$('#avs').append(d);while($('#avs').children.length>3)$('#avs').firstChild.remove();setTimeout(()=>d.remove(),b?6500:4500)}
const aberto=m=>{if(S.meses[m]&&S.meses[m].fechado){aviso(`${mc(m)} está fechado. Reabra a competência para alterar.`,'Reabrir',()=>mut('Competência '+mc(m)+' reaberta',()=>{delete S.meses[m].fechado}));render();return false}return true};
const cel=(m,t,id)=>{const M=S.meses[m]??={};M[t]??={};return M[t][id]??={}};

/* ---- formulário em janela ---- */
function form(tit,cs,ok='Salvar',extra=''){
  return new Promise(res=>{
    const D=$('#dlg');
    D.innerHTML=nmx`<form method="dialog" novalidate><h2>${esc(tit)}</h2>${extra}<div class="cp">${cs.map(c=>{
      const v=c.v??'',w=c.w?' w':'',id='f_'+c.k;
      if(c.t==='check')return`<label class="ck${w}"><input type="checkbox" id="${id}" ${v?'checked':''}> ${esc(c.l)}</label>`;
      let h;if(c.t==='select')h=`<select id="${id}">${c.op.map(o=>{const[a,b]=Array.isArray(o)?o:[o,o];return`<option value="${esc(a)}" ${String(a)===String(v)?'selected':''}>${esc(b)}</option>`}).join('')}</select>`;
      else if(c.t==='area')h=`<textarea id="${id}" rows="2">${esc(v)}</textarea>`;
      else if(c.t==='money')h=`<input id="${id}" inputmode="decimal" value="${v===''||v==null?'':num(+v)}" placeholder="${esc(c.ph||'0,00')}">`;
      else h=`<input id="${id}" type="${c.t||'text'}" value="${esc(v)}" placeholder="${esc(c.ph||'')}" ${c.t==='number'?'min="0"':''}>`;
      return`<label class="${w}" id="l_${c.k}">${esc(c.l)}${h}${c.aj?`<span class="pq">${esc(c.aj)}</span>`:''}</label>`}).join('')}</div><p class="neg pq" id="ferr" role="alert" style="margin-top:10px"></p><div class="rod"><button type="button" class="bt" id="fc">Cancelar</button><button class="bt p" value="ok">${esc(ok)}</button></div></form>`;
    const vis=()=>cs.forEach(c=>{if(c.se){const e=$('#l_'+c.k,D)||$('#f_'+c.k,D).closest('label');e.style.display=c.se(k=>{const q=$('#f_'+k,D);return q.type==='checkbox'?q.checked:q.value})?'':'none'}});
    vis();D.oninput=D.onchange=vis;
    let fim=false;const sai=v=>{if(fim)return;fim=true;D.onclose=null;if(D.open)D.close();res(v)};
    $('#fc',D).onclick=()=>sai(null);D.onclose=()=>sai(null);
    $('form',D).onsubmit=e=>{e.preventDefault();const o={};for(const c of cs){const q=$('#f_'+c.k,D);let v=c.t==='check'?q.checked:q.value.trim();const oculto=c.se&&(($('#l_'+c.k,D)||q.closest('label')).style.display==='none');
        if(c.t==='money'){v=ler(v);if(Number.isNaN(v)&&!oculto){$('#ferr',D).textContent=`Confira o valor em "${c.l}".`;q.focus();return}}if(c.t==='number')v=v===''?null:+v;
        if(c.ob&&!oculto&&(v===''||v==null)){$('#ferr',D).textContent=`Preencha "${c.l}".`;q.focus();return}o[c.k]=v}sai(o)};
    D.showModal();
  });
}
const confirma=(t,txt,ok='Confirmar')=>form(t,[],ok,`<p>${txt}</p>`);
function gaveta(t,h){$('#gav').innerHTML=nmx`<div class="lin entre" style="margin-bottom:14px"><h2>${esc(t)}</h2><button class="ic" data-a="fgav" aria-label="Fechar">✕</button></div>${h}`;$('#gav').classList.add('on');$('#gav [data-a=fgav]').focus()}

/* ---- gráfico de barras/linhas em SVG ---- */
let gid=0;const GD={};
function grafico(lab,ser,h=240,L=860){
  const id='g'+(++gid),W=innerWidth<760?430:L,P={l:66,r:12,t:12,b:26},all=ser.flatMap(s=>s.d),mx=Math.max(0,...all),mn=Math.min(0,...all);
  const bruto=(mx-mn)/4||1,pot=10**Math.floor(Math.log10(bruto)),passo=[1,2,2.5,5,10].map(k=>k*pot).find(k=>k>=bruto);
  const a=Math.floor(mn/passo)*passo,b=Math.ceil(mx/passo)*passo||passo,y=v=>P.t+(b-v)/(b-a)*(h-P.t-P.b),cw=(W-P.l-P.r)/lab.length,x=i=>P.l+cw*(i+.5);
  let o='';for(let v=a;v<=b+1e-6;v+=passo)o+=`<line x1="${P.l}" x2="${W-P.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--${Math.abs(v)<1e-6?'tx2':'ln'})" stroke-width="1"/><text x="${P.l-8}" y="${y(v)+4}" text-anchor="end" font-size="12" fill="var(--tx2)">${Math.round(v).toLocaleString('pt-BR')}</text>`;
  const bs=ser.filter(s=>s.t==='b'),bw=Math.min(16,cw*.7/(bs.length||1)),sal=Math.ceil(lab.length*62/(W-78));
  bs.forEach((s,j)=>s.d.forEach((v,i)=>{const x0=x(i)-bw*bs.length/2+j*bw+1;o+=`<rect x="${x0}" y="${Math.min(y(v),y(0))}" width="${bw-2}" height="${Math.max(1,Math.abs(y(v)-y(0)))}" rx="2" fill="${s.c}"/>`}));
  ser.filter(s=>s.t!=='b').forEach(s=>{o+=`<polyline points="${s.d.map((v,i)=>x(i)+','+y(v)).join(' ')}" fill="none" stroke="${s.c}" stroke-width="2.400" ${s.dash?'stroke-dasharray="6 5"':''} stroke-linejoin="round"/>`+(lab.length<14?s.d.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="3" fill="${s.c}"/>`).join(''):'')});
  lab.forEach((l,i)=>{if(i%sal===0)o+=`<text x="${x(i)}" y="${h-7}" text-anchor="middle" font-size="12" fill="var(--tx2)">${l}</text>`});
  GD[id]={lab,ser,W,P,cw};
  return`<div class="leg">${ser.map(s=>`<span><i style="background:${s.c}"></i>${esc(s.n)}</span>`).join('')}</div><div class="gf" data-g="${id}"><svg viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(ser.map(s=>s.n).join(' e '))} por mês">${o}</svg><div class="tp"></div></div>`;
}
document.addEventListener('pointermove',e=>{const g=e.target.closest&&e.target.closest('.gf');$$('.gf .tp').forEach(t=>{if(!g||t.parentNode!==g)t.style.display='none'});if(!g)return;const D=GD[g.dataset.g];if(!D)return;const r=g.getBoundingClientRect(),i=Math.floor(((e.clientX-r.left)/r.width*D.W-D.P.l)/D.cw),t=$('.tp',g);if(i<0||i>=D.lab.length){t.style.display='none';return}
  t.innerHTML=`<b>${D.lab[i]}</b>${D.ser.map(s=>`<br>${esc(s.n)}: ${rs(s.d[i])}`).join('')}`;t.style.display='block';const px=(D.P.l+D.cw*(i+.5))/D.W*r.width;t.style.left=Math.max(0,Math.min(r.width-t.offsetWidth,px-t.offsetWidth/2))+'px';t.style.top='0px'});

/* modo simulação: o aplicativo inteiro mostra os dados com a simulação aplicada; nada é salvo */
function entraSim(id){if(SR)saiSim();const x=S.simulacoes.find(z=>z.id===id);if(!x)return;SR=S;SIM=x.nome;S=simular(SR,[x]);const m=x.ef.map(q=>q.de).filter(Boolean).sort()[0];if(m&&m>=S.config.inicio)ui.m=m;ui.tela='despesas';render();aviso('Simulação aplicada em todo o aplicativo. Nada é salvo.')}
function saiSim(){if(!SR)return;S=SR;SR=null;SIM=null}
