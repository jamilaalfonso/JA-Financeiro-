/* ===== MOTOR DE CÁLCULO — funções puras: recebem o estado (s) e a competência (m = "AAAA-MM") ===== */
const mi=m=>+m.slice(0,4)*12+ +m.slice(5,7)-1;
const im=i=>Math.floor(i/12)+'-'+String(i%12+1).padStart(2,'0');
const add=(m,n)=>im(mi(m)+n);
const soma=(a,f=x=>x)=>a.reduce((t,x)=>t+(+f(x)||0),0);
const p2=n=>String(n).padStart(2,'0');
const isoHoje=()=>{const d=new Date();return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())};
const mesReal=s=>{const h=isoHoje().slice(0,7);return h<s.config.inicio?s.config.inicio:h};
/* cartões começam em jan/27 mesmo quando o controle começa antes (dezembro entra só no caixa) */
const cartIni=s=>s.config.inicio;
const mesCart=s=>{const h=isoHoje().slice(0,7),c=cartIni(s);return h<c?c:h};
const norm=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const EPS=.005;

/* valor com vigência: lista [{de,v}] */
function vig(a,m){if(!a||!a.length)return 0;let v=a[0].v;for(const h of a)if(h.de<=m)v=h.v;return v}
function setVig(a,m,v){const r=a.filter(h=>h.de<m);r.push({de:m,v});return r}

/* a despesa/receita x ocorre na competência m? devolve null ou {k,n} (parcela) */
function occ(x,m){
  if(x.ativo===false&&(!x.inativoDe||m>=x.inativoDe))return null;
  if(x.pausaDe&&m>=x.pausaDe&&(!x.pausaAte||m<=x.pausaAte))return null;
  if((x.pular||[]).includes(m)||(x.adiadas||[]).includes(m))return null;
  if(x.ini&&m<x.ini)return null;
  if(x.fim&&m>x.fim)return null;
  if(x.tipo==='Mensal')return{};
  if(!x.ini)return null;
  if(x.tipo==='Única')return m===x.ini?{}:null;
  let k=mi(m)-mi(x.ini);
  if(x.tipo==='Anual'){k%=12;return k<x.n?{k:k+1,n:x.n}:null}
  k-=(x.adiadas||[]).filter(q=>q<m&&q>=x.ini).length;
  return k<x.n?{k:k+1,n:x.n}:null;
}
/* última competência em que x ocorre (null = sem fim) */
function ultima(x){
  if(x.tipo==='Única')return x.ini;
  let f=x.fim||null;
  if(x.tipo==='Parcelada'&&x.ini){let u=mi(x.ini)+x.n-1+(x.adiadas||[]).length;while((x.pular||[]).includes(im(u)))u--;u=im(u);if(!f||u<f)f=u}
  if(x.ativo===false&&x.inativoDe){const q=add(x.inativoDe,-1);if(!f||q<f)f=q}
  return f;
}

/* ---- CONTROLE BÁ / JAJA (mesmo site): total da babá por mês, sem Uber ---- */
let _bl=null,_blT=0;
/* resumo mais novo: o que o Controle BÁ / Jaja deixou neste navegador ou o guardado nos dados (vindo do Drive) */
function babaFonte(s){const n=Date.now();if(n-_blT>2000){_blT=n;try{_bl=typeof localStorage!=='undefined'?JSON.parse(localStorage.getItem('jaja-resumo')||'null'):null}catch(e){_bl=null}}
  const a=s.babaApp&&s.babaApp.meses?s.babaApp:null,b=_bl&&_bl.meses?_bl:null;return !a?b:!b?a:(b.ts>a.ts?b:a)}
/* a babá de um mês é paga no mês seguinte: o J.A de fevereiro usa a babá de janeiro (desloc = 1) */
const babaDesloc=s=>{const d=s.despesas.find(x=>x.baba);return d&&d.baba.desloc!=null?+d.baba.desloc:1};
const babaMes=(s,m)=>add(m,-babaDesloc(s));
const babaDeslMes=(s,m,rota)=>{const f=babaFonte(s),r=f&&f.meses[m];if(!r)return 0;if(rota)return +((r.deslRotas||{})[rota]||0);return r.desl!=null?+r.desl:0};
const rotasBaba=s=>{const f=babaFonte(s);return (f&&f.rotas)||[]};
const babaRes=(s,m)=>{const f=babaFonte(s),r=f&&f.meses[babaMes(s,m)];return r&&r.total!=null?r:null};
/* do mês atual em diante o Controle BÁ / Jaja manda; meses que já passaram mantêm o que foi digitado */
const babaManda=(s,m)=>m>=mesReal(s);
/* margem do previsto da babá: por período (vigência) e por mês avulso */
const margemBaba=(x,m)=>{const B=x.baba||{};if(B.so&&B.so[m]!=null)return +B.so[m];if(B.margens&&B.margens.length)return vig(B.margens,m);return B.margem??150};
const babaItem=(s,i)=>s.despesas.some(d=>d.baba&&d.vinculo&&d.vinculo.item===i.id);
/* ---- ACERTO JASMINE / ROBERTO ---- */
const temV=o=>o&&o.v&&Object.keys(o.v).length;
function acertoVals(s,m){
  const A=s.acerto;if(temV(A.meses[m]))return{v:A.meses[m].v};
  if(!s.config.repetirAcerto)return{v:{}};
  const ult=Object.keys(A.meses).filter(k=>k<m&&temV(A.meses[k])).sort().pop();
  if(!ult)return{v:{}};
  const v={...A.meses[ult].v};for(const i of A.itens)if(i.naoRepete||i.vals||babaItem(s,i)||s.previsoes.some(p=>p.acerto===i.id))delete v[i.id];
  return{v,de:ult};
}
/* valor do item no mês: o digitado no mês, ou o valor mensal do próprio item; null = nunca informado */
const itemVale=(i,m)=>(!i.ini||m>=i.ini)&&(!i.fim||m<=i.fim);
/* gastos de cartão marcados para entrar no acerto (ex.: deslocamentos no Mercado Pago) */
function doCartao(s,i,m){let t=0,n=0;for(const c of s.cartoes)for(const l of cartao(s,c,m).linhas)if(l.acerto===i.id){t+=Math.max(l.prev,l.usado);n++}return n?t:null}
const valItem=(i,v,m,s)=>s&&babaItem(s,i)&&babaRes(s,m)&&(v[i.id]==null||babaManda(s,m))?babaRes(s,m).total:v[i.id]!=null?+v[i.id]:(s&&doCartao(s,i,m))??(i.vals?vig(i.vals,m):null);
function acerto(s,m){
  const {v,de}=acertoVals(s,m),M=s.acerto.meses[m]||{};
  const itens=s.acerto.itens.filter(i=>itemVale(i,m)).map(i=>{const dc=v[i.id]==null?doCartao(s,i,m):null,valor=valItem(i,v,m,s)||0,so=M.p&&M.p[i.id]!=null,pct=so?M.p[i.id]:vig(i.pct,m);return{...i,valor,doCartao:dc!=null,desc:i.desc?vig(i.desc,m)||'':'',p:pct,soMes:so,parte:valor*pct/100}});
  const bruto=soma(itens.filter(i=>i.grupo!=='ded'),i=>i.parte),ded=soma(itens.filter(i=>i.grupo==='ded'),i=>i.parte);
  const recs=M.recs||[],liq=M.na?0:Math.max(0,bruto-ded),rec=soma(recs,r=>r.v);
  const limite=m+'-'+p2(s.acerto.dia),pend=M.quitado?0:Math.max(0,liq-rec);
  const status=liq<EPS&&rec<EPS?'Sem valores':pend<EPS?'Recebido':limite<isoHoje()?'Atrasado':rec>0?'Parcial':'A receber';
  return{itens,bruto,ded,liq,recs,rec,limite,pend,status,repetido:de,excedente:Math.max(0,rec-liq),obs:M.obs||''};
}

/* ---- FLUXO DO MÊS, DIA A DIA: saldo depois de cada entrada e cada pagamento ---- */
function fluxo(s,m,ini){
  const t=totais(s,m),ev=[],dd=d=>m+'-'+p2(Math.min(d||28,diasMes(m)));
  for(const x of t.e){for(const r of x.recs||[])ev.push({data:r.data<m+'-01'?m+'-01':r.data,nome:x.nome,v:+r.v,feito:true});if(x.pend>EPS)ev.push({data:dd(x.dia),nome:x.nome,v:x.pend})}
  for(const x of t.d){for(const r of x.pags||[])ev.push({data:r.data<m+'-01'?m+'-01':r.data,nome:x.nome,v:-r.v,feito:true});if(x.pend>EPS)ev.push({data:dd(x.dia),nome:x.nome,v:-x.pend})}
  ev.sort((a,b)=>a.data<b.data?-1:a.data>b.data?1:b.v-a.v); /* no mesmo dia, o que entra vem antes do que sai */
  let sd=ini,min=ini,dMin=null;for(const e of ev){sd+=e.v;e.saldo=sd;if(sd<min-EPS){min=sd;dMin=e.data}}
  /* quanto separar de cada entrada para cobrir as contas até a próxima entrada */
  ev.forEach((e,i)=>{if(e.v<=0)return;let need=0;for(let j=i+1;j<ev.length&&ev[j].v<=0;j++)need-=ev[j].v;e.cobre=need});
  return{ev,ini,fim:sd,min,dMin};
}
/* ---- ENTRADAS ---- */
function linhasE(s,m){
  const F=s.meses[m]&&s.meses[m].fechado;if(F)return F.e;
  const M=(s.meses[m]&&s.meses[m].e)||{},out=[];
  for(const x of s.entradas){
    const o=occ(x,m);if(!o)continue;const r=M[x.id]||{};
    const prev=r.prev??vig(x.vals,m),atual=r.na?0:r.atual??prev,recs=r.recs||[],rec=soma(recs,q=>q.v);
    const pend=r.quitado||r.na?0:Math.max(0,atual-rec);
    out.push({id:x.id,nome:x.nome,tipo:x.tipo,trib:!!x.trib,dia:r.dia??x.dia,diaMudou:r.dia!=null,k:o.k,n:o.n,prev,atual,recs,rec,pend,obs:r.obs||'',status:r.na?'N/A':pend<EPS?'Recebido':rec>0?'Parcial':'Pendente'});
  }
  const a=acerto(s,m);
  if(a.liq>0||a.rec>0)out.push({id:'acerto',nome:'Acerto §F§ — §O§',tipo:'Acerto',dia:(s.acerto.meses[m]||{}).dia??s.acerto.dia,diaMudou:(s.acerto.meses[m]||{}).dia!=null,prev:a.liq,atual:a.liq,recs:a.recs,rec:a.rec,pend:a.pend,obs:'',status:a.pend<EPS?'Recebido':a.rec>0?'Parcial':'Pendente'});
  return out;
}

/* ---- IMPOSTO PJ ---- */
function imposto(s,m,campo){
  const c=s.imposto,b=c.mesAnterior?add(m,-1):m;
  const L=linhasE(s,b).filter(e=>e.trib),fat=soma(L,e=>e[campo]);
  const pl=fat*c.prolabore/100,simples=fat*c.simples/100,inss=pl*c.inss/100;
  return{base:b,fat,pl,simples,inss,total:simples+inss,linhas:L};
}

/* ---- CARTÕES ----
   "mês do cartão" = ciclo de compras. Com fechamento no último dia, janeiro fecha em 31/01 e vence em fevereiro. */
const off=c=>(+c.fecha||0)!==0&&c.vence>c.fecha?0:1;               /* meses entre o ciclo e o vencimento */
const ciclo=(c,data)=>{const F=+c.fecha||0,m=data.slice(0,7);return F===0||+data.slice(8,10)<=F?m:add(m,1)};
const diasMes=m=>new Date(+m.slice(0,4),+m.slice(5,7),0).getDate();
const fechaEm=(c,m)=>m+'-'+p2(Math.min(+c.fecha||diasMes(m),diasMes(m)));
const venceEm=(c,m)=>add(m,off(c))+'-'+p2(c.vence);
/* dia em que a fatura é paga de verdade (pode ser antes do vencimento) */
const pagaEm=(c,m)=>add(m,off(c)||1)+'-'+p2(Math.min(+c.paga||+c.vence||1,28));
const diasEntre=(a,b)=>Math.round((Date.UTC(+b.slice(0,4),+b.slice(5,7)-1,+b.slice(8,10))-Date.UTC(+a.slice(0,4),+a.slice(5,7)-1,+a.slice(8,10)))/864e5);
/* gasto por dia das previsões que se repetem a cada 7 dias (gasolina, deslocamento, alimentação) */
const porDia=p=>p.sobra?(+p.max>0?+p.max/7:0):p.modo==='semana'?(+p.a||0)*(+p.b||1)/7:p.modo==='viagem'&&!(+p.c)?(+p.a||0)*(+p.b||1)*(+p.d||1)/7:0;
/* semanas do mês = quantidade de sextas-feiras (jan/2027 tem 5) */
function semanasMes(m){let n=0;const y=+m.slice(0,4),k=+m.slice(5,7)-1;for(let d=1;d<=diasMes(m);d++)if(new Date(y,k,d).getDay()===5)n++;return n}
const semanasRest=m=>{const h=isoHoje();return h.slice(0,7)===m?Math.max(1,Math.ceil((diasMes(m)-+h.slice(8,10)+1)/7)):semanasMes(m)};
/* período de gasto: do dia do pagamento da fatura até o mesmo dia do mês seguinte, contado em dias corridos (semana = 7 dias) */
const nSem=(p,m)=>+p.c||diasMes(m)/7;
function plano(p,m){
  const a=+p.a||0,b=+p.b||0;
  return p.modo==='babaDesl'?babaDeslMes(S,m||p.mes,p.rota):p.modo==='qtd'||p.modo==='dias'?a*b:p.modo==='semana'?a*b*nSem(p,m||p.mes):p.modo==='viagem'?a*b*(+p.d||1)*nSem(p,m||p.mes):a;
}
/* previsões válidas no mês: avulsas (mes) ou recorrentes (ini/fim), com ajustes só daquele mês (aj) */
function previsoesDo(s,c,m){
  return s.previsoes.filter(p=>p.cartao===c.id&&(p.mes?p.mes===m:m>=p.ini&&(!p.fim||m<=p.fim))).map(p=>({...p,...((p.aj||{})[m]||{}),ajustada:!!(p.aj||{})[m],recorrente:!p.mes})).filter(p=>!p.na);
}
/* tudo que já está lançado no ciclo m: parcelas do cadastro e compras */
function lancCiclo(s,c,m){
  const L=[];
  for(const d of s.despesas){if(d.cartao!==c.id)continue;const o=occ(d,m);if(!o)continue;
    const r=(s.meses[m]&&s.meses[m].d&&s.meses[m].d[d.id])||{};const v=r.na?0:r.atual??r.prev??vig(d.vals,m);
    L.push({nome:d.nome,v,k:o.k,n:o.n,origem:'cadastro',id:d.id,parc:true,fim:ultima(d)})}
  for(const g of s.compras){if(g.cartao!==c.id)continue;const f=ciclo(c,g.data),n=g.n||1,k=mi(m)-mi(f);
    if(k>=0&&k<n)L.push({nome:g.desc,v:g.v/n,k:n>1?k+1:0,n,origem:'compra',id:g.id,data:g.data,parc:n>1,prev:g.prev,fim:add(f,n-1)})}
  return L;
}
const lancFatura=(s,c,m)=>lancCiclo(s,c,add(m,-off(c)));
/* parcelas que continuam ocupando limite do ciclo m em diante (assinatura sem fim não ocupa o futuro) */
function parcAte(s,c,m){
  let t=0;for(const d of s.despesas)if(d.cartao===c.id&&ultima(d))for(let k=m,u=ultima(d);k<=u;k=add(k,1))if(occ(d,k))t+=vig(d.vals,k);
  for(const g of s.compras)if(g.cartao===c.id){const f=ciclo(c,g.data),n=g.n||1;for(let k=0;k<n;k++)if(add(f,k)>=m)t+=g.v/n}
  return t;
}
const tetoPadrao=(s,c,m)=>vig((s.despesas.find(d=>d.fatura===c.id)||{vals:[{de:'',v:+c.teto||0}]}).vals,add(m,off(c)));
const tetoDe=(s,c,m)=>c.tetos&&c.tetos[m]!=null?+c.tetos[m]:vig((s.despesas.find(d=>d.fatura===c.id)||{vals:[{de:'',v:+c.teto||0}]}).vals,add(m,off(c)));
/* limite disponível hoje = informado − compras ainda não refletidas + faturas pagas depois da informação */
function dispCartao(s,c){
  const nr=s.compras.filter(g=>g.cartao===c.id&&!g.refletida);
  let lib=0;for(const d of s.despesas)if(d.fatura===c.id)for(const m in s.meses){const r=s.meses[m].d&&s.meses[m].d[d.id];if(r&&r.pags)for(const q of r.pags)if(q.ts>c.dispTs&&q.data>=c.dispData)lib+=q.v}
  return{inf:c.disp,naoRefl:soma(nr,g=>g.v),lib,atual:(+c.disp||0)-soma(nr,g=>g.v)+lib};
}
/* Mês do cartão. Dois tetos valem ao mesmo tempo: o valor máximo da fatura e o limite do banco. */
function cartao(s,c,m,ajuste=0,opt={}){
  const R0=isoHoje().slice(0,7),CI=cartIni(s),H=R0<CI?CI:R0,cur=m===R0&&R0>=CI,d=dispCartao(s,c),L=lancCiclo(s,c,m),lanc=soma(L,x=>x.v),teto=tetoDe(s,c,m);
  const lim=c.limite?(+c.limite||0)+(+c.temp||0):null,rem=parcAte(s,c,add(m,1));
  let est=lanc;
  if(cur&&lim!=null){ /* o que o banco já consumiu neste ciclo, descoberto pelo limite */
    const fp=s.despesas.find(x=>x.fatura===c.id),ab=off(c)?m:add(m,-1),r=fp&&s.meses[ab]&&s.meses[ab].d&&s.meses[ab].d[fp.id],pago=r?soma(r.pags||[],q=>q.v):0;
    const aberta=ab+'-'+p2(c.vence)>=isoHoje()&&!pago?Math.max(0,fp?(r&&r.atual)??vig(fp.vals,ab):0):0;
    est=Math.max(lanc,lim-d.atual-rem-aberta);
  }
  /* mês em andamento: conta por dias corridos até o fechamento, e o limite precisa durar até o dia em que a fatura é paga */
  const hj=isoHoje(),dR=cur?Math.max(1,diasEntre(hj,fechaEm(c,m))+1):null,pgD=pagaEm(c,m),dN=cur?Math.max(0,diasEntre(fechaEm(c,m),pgD)):0;
  /* o período deste mês vai até o pagamento da fatura (ex.: 05/01); os dias depois do fechamento entram na fatura seguinte, usando o teto dela */
  const dP=cur?dR+dN:null,N=add(m,1),tetoProx=cur&&dN>0?tetoDe(s,c,N)*dN/diasMes(N):0,prox=[],resProx=0;
  const espTeto=teto-est+tetoProx,espLim=cur?d.atual:m>H&&lim!=null?lim-lanc-rem:Infinity;
  const base=Math.min(espTeto,espLim)+ajuste;
  const usadoDe=p=>soma(s.compras.filter(g=>g.prev===p.id&&(p.mes||ciclo(c,g.data)===m)),g=>g.v/(g.n||1));
  /* lançados depois do limite informado: já baixaram o limite livre, então saem do que falta gastar */
  const usadoNovo=p=>soma(s.compras.filter(g=>g.prev===p.id&&!g.refletida&&(p.mes||ciclo(c,g.data)===m)),g=>g.v/(g.n||1));
  /* mês em andamento: o que já passou está no limite usado do banco; o que se repete a cada 7 dias conta só os dias que faltam */
  const linhas=previsoesDo(s,c,m).map(p=>{const usado=usadoDe(p),prev=p.sobra?0:plano(p,m),pd=porDia(p),prop=cur&&!p.sobra&&pd>0;return{...p,prev,usado,resta:p.sobra?0:Math.max(0,prop?pd*dP-usadoNovo(p):prev-usado),prop:prop?{dias:dP,pd}:null,estouro:p.sobra?0:Math.max(0,usado-prev)}});
  const restaFixa=soma(linhas,l=>l.resta),folga=base-restaFixa,sb=linhas.filter(l=>l.sobra),sem=semanasRest(m);
  const cx=null; /* a alimentação depende só do cartão: teto da fatura e limite livre no banco */
  for(const l of sb){l.semanas=cur?dP/7:nSem(l,m);l.dias=cur?dP:diasMes(m);l.resta=Math.max(0,folga)/sb.length;if(cx!=null&&cx<l.resta*sb.length){l.resta=Math.max(0,cx)/sb.length;l.caixa=true}if(+l.max>0)l.resta=Math.max(0,Math.min(l.resta,+l.max*l.semanas-(cur?usadoNovo(l):l.usado)));l.prev=l.usado+l.resta;l.porSemana=l.resta/l.semanas;l.noTeto=+l.max>0&&l.porSemana>=+l.max-EPS}
  const resta=soma(linhas,l=>l.resta),parc=L.filter(x=>x.parc),usado=soma(linhas,l=>l.usado);
  /* limite que o banco deve mostrar depois de pagar a fatura anterior para a fatura deste mês não passar do teto */
  const limIdeal=lim==null?null:Math.min(lim,teto+rem),reduzir=lim==null?0:cur?Math.max(0,d.atual-Math.max(0,espTeto)):Math.max(0,lim-limIdeal);
  return{c,m,d,cur,futuro:m>H,L,lanc,est,teto,lim,rem,limIdeal,reduzir,espTeto,espLim,base,preso:espLim<espTeto?'limite':'teto',linhas,parc,vParc:soma(parc,x=>x.v),prev:soma(linhas,l=>l.prev),usado,
    resta,restaFixa,restaFat:cur&&dN>0?soma(linhas,l=>l.prop||l.sobra?l.resta*dR/dP:l.resta):resta,livre:sb.some(l=>l.caixa)?0:Math.max(0,folga-soma(sb,l=>l.resta)),falta:Math.max(0,-folga),total:est+(cur&&dN>0?soma(linhas,l=>l.prop||l.sobra?l.resta*dR/dP:l.resta):resta),outros:Math.max(0,est-soma(parc.filter(x=>!x.prev),x=>x.v)-usado),
    impr:s.compras.filter(g=>g.cartao===c.id&&!g.prev&&ciclo(c,g.data)===m),utilizado:lim==null?null:lim-d.atual,comida:sb[0]||null,dR,dN,dP,pgD,prox,resProx,doProx:cur&&dN>0?soma(linhas,l=>l.prop||l.sobra?l.resta*dN/dP:0):0};
}
/* sequência de meses, com o limite livre antes de pagar a fatura anterior e no fim do mês */
function planoCartao(s,c,n=12,de){
  const R=isoHoje().slice(0,7),H=mesCart(s),de0=de&&de>H?de:H,out=[];let ant=null;
  for(let m=H;out.length<n;m=add(m,1)){const k=cartao(s,c,m);k.antes=k.lim!=null&&ant?k.lim-ant.total-k.lanc-k.rem:null;k.fimLim=k.lim!=null?k.lim-k.total-k.rem:null;ant=k;if(m>=de0)out.push(k)}
  return out;
}
/* meses em que o caixa fecha negativo: sugere baixar o teto da fatura paga naquele mês */
function apertos(s,c,n=12){
  const out=[],P=projecao(s,n),min=+c.tetoMin||2000;
  for(const r of P){if(r.sobra>=-EPS)continue;const q=add(r.m,-off(c));if(q<cartIni(s))continue;
    const teto=tetoDe(s,c,q),k=cartao(s,c,q),piso=Math.max(min,Math.ceil((k.est+k.restaFixa)/10)*10),sug=Math.max(piso,Math.floor((teto+r.sobra)/10)*10);
    if(sug<teto-EPS||teto<=piso+EPS)out.push({pago:r.m,ciclo:q,sobra:r.sobra,teto,sug:Math.min(sug,teto),resta:Math.min(0,r.sobra+(teto-Math.min(sug,teto))),piso})}
  return out;
}
/* fatura que vence na competência m */
function fatura(s,c,m){
  const q=add(m,-off(c)),L=lancCiclo(s,c,q),lanc=soma(L,x=>x.v),teto=tetoDe(s,c,q),total=q>=mesReal(s)?cartao(s,c,q).total:lanc;
  return{m,L,lanc,prev:Math.max(0,total-lanc),teto,total,usado:c.modoFat==='calc'?total:Math.max(teto,lanc)};
}

/* ---- DESPESAS ---- */
function linhasD(s,m){
  const F=s.meses[m]&&s.meses[m].fechado;if(F)return F.d;
  const M=(s.meses[m]&&s.meses[m].d)||{},out=[];
  for(const x of s.despesas){
    if(x.cartao)continue;
    const o=occ(x,m);if(!o)continue;const r=M[x.id]||{};
    const cf=x.fatura&&s.cartoes.find(q=>q.id===x.fatura);
    let prev=r.prev??(x.calc==='imposto'?imposto(s,m,'prev').total:cf?tetoDe(s,cf,add(m,-off(cf))):vig(x.vals,m)),auto=prev,vinc='';
    if(x.calc==='imposto'){auto=imposto(s,m,'atual').total;vinc='Calculado pela receita da PJ'}
    if(x.fatura){const c=s.cartoes.find(q=>q.id===x.fatura);if(c){auto=c.modoFat==='calc'?fatura(s,c,m).total:Math.max(prev,soma(lancFatura(s,c,m),q=>q.v));vinc='Ligada à fatura do cartão'}}
    if(x.vinculo&&(!x.vinculo.ate||m<=x.vinculo.ate)&&(!x.vinculo.de||m>=x.vinculo.de)){const it=s.acerto.itens.find(i=>i.id===x.vinculo.item),v=it&&itemVale(it,m)?valItem(it,acertoVals(s,m).v,m,s):null;if(v!=null){auto=+v;vinc='Vem do acerto da §F§';if(x.baba&&babaRes(s,m)&&(acertoVals(s,m).v[it.id]==null||babaManda(s,m)))vinc='Vem do Controle BÁ / Jaja (pelo acerto)'+(babaDesloc(s)?' · babá de '+mc(babaMes(s,m)):'')}}
    else if(x.baba&&babaRes(s,m)){auto=babaRes(s,m).total;vinc='Vem do Controle BÁ / Jaja'+(babaDesloc(s)?' · babá de '+mc(babaMes(s,m)):'')}
    const bm=x.baba&&babaRes(s,m)&&vinc.startsWith('Vem do Controle');if(bm&&(r.prev==null||babaManda(s,m)))prev=auto+margemBaba(x,m);
    const atual=r.na?0:(bm&&babaManda(s,m)?auto:r.atual??auto),pags=r.pags||[],pago=soma(pags,q=>q.v),pend=r.quitado||r.na?0:Math.max(0,atual-pago);
    out.push({id:x.id,nome:x.nome,cat:x.cat,tipo:x.tipo,dia:x.dia,forma:x.forma||'Conta',fatura:x.fatura||null,k:o.k,n:o.n,prev,atual,manual:r.atual!=null,vinc,pags,pago,pend,obs:r.obs||'',
      status:r.na?'N/A':pend<EPS&&(pago>0||atual<EPS||r.quitado)?'Pago':pago>0?'Parcial':m+'-'+p2(x.dia||28)<isoHoje()?'Vencido':'Pendente'});
  }
  return out;
}

/* ---- TOTAIS DO MÊS ---- */
function totais(s,m){
  const e=linhasE(s,m),d=linhasD(s,m),t={m,e,d};
  t.prevE=soma(e,x=>x.prev);t.prevD=soma(d,x=>x.prev);t.sobraPrev=t.prevE-t.prevD;t.compr=t.prevE?t.prevD/t.prevE:0;
  t.custo=soma(d,x=>x.atual);t.recebido=soma(e,x=>x.rec);t.pago=soma(d,x=>x.pago);
  t.aReceber=soma(e,x=>x.pend);t.aPagar=soma(d,x=>x.pend);
  t.dif=t.prevD-t.custo;t.sobraAtual=soma(e,x=>x.atual)-t.custo;t.resultado=t.recebido-t.pago;
  return t;
}
/* ---- SALDO BANCÁRIO: informado + movimentos lançados depois da informação ---- */
function movs(s){
  const r=[];
  for(const m in s.meses){const M=s.meses[m];
    for(const id in M.e||{})for(const q of M.e[id].recs||[])r.push({...q,sinal:1,m,nome:(s.entradas.find(x=>x.id===id)||{}).nome||'Receita excluída'});
    for(const id in M.d||{})for(const q of M.d[id].pags||[])r.push({...q,sinal:-1,m,nome:(s.despesas.find(x=>x.id===id)||{}).nome||'Despesa excluída'})}
  for(const m in s.acerto.meses)for(const q of s.acerto.meses[m].recs||[])r.push({...q,sinal:1,m,nome:'Acerto §F§ — §O§'});
  return r;
}
function saldo(s){
  const P=s.contas[0],mv=movs(s),det=s.contas.map(c=>{
    const L=mv.filter(q=>((q.conta&&s.contas.some(z=>z.id===q.conta)?q.conta:P&&P.id)===c.id)&&q.ts>(c.ts||0)&&q.data>=(c.data||''));
    return{c,L,v:(+c.saldo||0)+soma(L,q=>q.v*q.sinal)}});
  return{total:soma(det,x=>x.v),det};
}
function atrasados(s,H){
  const d=[],e=[];for(let m=s.config.inicio;m<H;m=add(m,1)){for(const x of linhasD(s,m))if(x.pend>EPS)d.push({...x,m});for(const x of linhasE(s,m))if(x.pend>EPS)e.push({...x,m})}
  return{d,e,vd:soma(d,x=>x.pend),ve:soma(e,x=>x.pend)};
}
/* ---- PROJEÇÃO ---- */
const grupoD=x=>x.fatura?'cartoes':x.tipo==='Mensal'?'fixas':x.tipo==='Única'?'variaveis':'parcelas';
function projecao(s,n=24,de){
  const H=mesReal(s),out=[];let ac=saldo(s).total;const at=atrasados(s,H);
  for(let i=0;i<n;i++){
    const m=add(H,i),t=totais(s,m),r={m,t};
    r.rec=i?soma(t.e,x=>x.atual):soma(t.e,x=>x.rec+x.pend)+at.ve;
    const val=x=>i?x.atual:x.pago+x.pend;
    for(const g of['fixas','parcelas','cartoes','variaveis'])r[g]=soma(t.d.filter(x=>grupoD(x)===g),val);
    r.atras=i?0:at.vd;
    r.desp=soma(t.d,val)+r.atras;r.sobra=r.rec-r.desp;
    r.ini=i?ac:ac-t.recebido+t.pago;r.fim=r.ini+r.sobra;ac=r.fim;out.push(r);
  }
  return out;
}
/* o que termina ou começa, e quanto isso muda no mês */
function eventos(s,de,n=24){
  const ate=add(de,n-1),ev=[];
  const f=(x,sinal,nome)=>{const u=ultima(x);if(u&&u>=de&&u<ate&&x.tipo!=='Única')ev.push({m:add(u,1),nome,v:sinal*vig(x.vals,u),txt:'termina em',u});if(x.ini&&x.ini>de&&x.ini<=ate&&x.tipo!=='Única')ev.push({m:x.ini,nome,v:-sinal*vig(x.vals,x.ini),txt:'começa em',u:x.ini})};
  for(const x of s.despesas)if(!x.fatura&&!x.cartao)f(x,1,x.nome); /* parcela no cartão não muda o caixa: a fatura segue no teto */
  for(const x of s.entradas)f(x,-1,x.nome);
  return ev.sort((a,b)=>a.m<b.m?-1:a.m>b.m?1:0);
}
/* livre de verdade: o menor saldo daqui para frente (dia a dia até o fim do mês que vem e fim de cada mês nos próximos 12), menos a reserva */
function segurar(s,hoje,res){
  const P=projecao(s,12);let mn=hoje,mot=null;
  for(let i=0;i<2&&i<P.length;i++){const f=fluxo(s,P[i].m,P[i].ini);for(const e of f.ev){if(i===0&&e.feito)continue;if(e.saldo<mn-EPS){mn=e.saldo;mot={data:e.data,nome:e.nome}}}}
  for(const r of P)if(r.fim<mn-EPS){mn=r.fim;mot={m:r.m}}
  return{livreReal:mn-res,menorSaldo:mn,motivo:mot};
}
/* o saldo de hoje também paga as faturas do mês de compras em andamento: o que já foi gasto e o que ainda vai ser (gasolina, alimentação...) */
function faturasAndamento(s,H,cs,base){
  const fat=cs.map(k=>({c:k.c,v:k.total,vence:venceEm(k.c,k.m)})),tot=soma(fat,f=>f.v),ult=fat.reduce((a,f)=>f.vence>a?f.vence:a,'');
  const N=add(H,1),ent=linhasE(s,N).filter(x=>N+'-'+p2(x.dia||28)<=ult&&x.pend>EPS);
  const dsp=linhasD(s,N).filter(x=>!x.fatura&&N+'-'+p2(x.dia||28)<=ult&&x.pend>EPS);
  return{fat,fatTot:tot,livreFat:base-tot,entAntes:ent,dspAntes:dsp,entAntesV:soma(ent,x=>x.pend)-soma(dsp,x=>x.pend)};
}
/* dinheiro em conta que sobra no mês em andamento: saldo − contas que faltam − previstos do cartão que faltam (gasolina...) − reserva. É o que dá para a alimentação. */
/* reserva: guardada da sobra de cada mês a partir de jan/27; em mês apertado guarda só o que sobrar (ou nada) */
const reservaDe=s=>s.config.reservaDe||'2027-01';
function reservaMes(s,m,sobra){return m>=reservaDe(s)?Math.min(+s.config.reserva||0,Math.max(0,sobra)):0}
let _cx=false;
/* conta que paga cada cartão: a de mesmo nome (Conta Inter → Inter); a primeira conta paga as contas do mês e guarda a reserva */
const contaDo=(s,c)=>s.contas.find(z=>norm(z.nome).replace(/^conta /,'')===norm(c.nome))||s.contas.find(z=>norm(z.nome).includes(norm(c.nome).split(' ')[0]))||s.contas[0];
function caixaLivre(s,c){
  if(_cx)return null;_cx=true;try{
  const H=mesReal(s),cc=contaDo(s,c),sd=saldo(s).det.find(x=>x.c===cc),pri=cc===s.contas[0];
  const cs=s.cartoes.filter(k=>contaDo(s,k)===cc),prev=soma(cs,k=>cartao(s,k,H,{semCaixa:true}).restaFixa);
  let v=(sd?sd.v:0)-prev;if(pri){const t=totais(s,H),at=atrasados(s,H);v-=t.aPagar+at.vd+reservaMes(s,H,t.sobraAtual)}
  return v;
  }finally{_cx=false}
}
/* indicadores principais */
function quatro(s,M){
  const R=mesReal(s),fut=!!M&&M>R,H=fut?M:R,t=totais(s,H),at=fut?{d:[],e:[],vd:0,ve:0}:atrasados(s,H),cs=s.cartoes.map(c=>cartao(s,c,fut?H:mesCart(s))),res=reservaMes(s,H,t.sobraAtual);
  /* mês futuro: o dinheiro em conta é o saldo previsto no começo do mês (as outras contas ficam como estão) */
  /* mês futuro: cada mês fica por si; o que sobrar dos meses anteriores não entra (pode ser usado antes) */
  let sd=saldo(s);if(fut)sd={total:0,det:sd.det.map(x=>({...x,v:0}))};
  const falta=t.aPagar+at.vd,receber=t.aReceber+at.ve;
  return{H,fut,t,sd,at,cs,res,hoje:sd.total,falta,receber,limPrev:soma(cs,c=>c.restaFixa),limFalta:soma(cs,c=>c.falta),limDisp:soma(cs,c=>c.base),comida:cs.find(c=>c.comida),
    prevCart:soma(cs,c=>c.restaFixa),livreHoje:sd.total-falta-res,porConta:s.contas.map(cc=>{const k=s.cartoes.filter(c=>contaDo(s,c)===cc),v=(sd.det.find(x=>x.c===cc)||{v:0}).v,pv=soma(cs.filter(x=>k.includes(x.c)),x=>x.resta),al=soma(cs.filter(x=>k.includes(x.c)),x=>x.comida&&x.comida.caixa?x.comida.resta:0),pri=cc===s.contas[0];const ks=cs.filter(x=>k.includes(x.c)),lim=!pri&&Math.abs(v)<EPS&&ks.length,fonte=lim?soma(ks,x=>Math.max(0,x.base)):v;return{c:cc,saldo:fonte,porLimite:!!lim,prev:pv,alim:al,livre:fonte-pv-(pri?falta+res:0)}}),livreProj:sd.total+receber-falta-res,...faturasAndamento(s,H,cs,sd.total-falta-res)};
}
/* ---- SIMULAÇÃO: aplica efeitos numa cópia do estado ---- */
function simular(s,sims){
  const c=JSON.parse(JSON.stringify(s));
  for(const sim of sims)for(const [i,x] of sim.ef.entries()){
    const id='sim'+sim.id+i,de=x.de,nome='[Simulação] '+(x.nome||sim.nome);
    const tipo=x.n>1?'Parcelada':x.n==1?'Única':'Mensal';
    if(x.k==='novaD')c.despesas.push({id,nome,cat:'Simulação',tipo,vals:[{de,v:+x.v}],ini:de,n:+x.n||null,dia:10,ativo:true});
    if(x.k==='cartao'){const cc=c.cartoes.find(q=>q.id===x.cartao);if(!cc)continue;const n=Math.max(1,+x.n||1),pv=+x.v/n;
      const al=x.sub&&c.despesas.find(q=>q.id===x.sub);if(al){const ms=subMeses(al,de,n);al.pular=[...(al.pular||[]),...ms]}
      if(+x.lim>0)cc.limite=+x.lim;
      /* quanto de cada parcela fica a mais da fatura: tudo (soma), nada (teto), o que não cabe no livre (livre) ou o valor escolhido (parte) */
      const acima=m=>x.modo==='soma'?pv:x.modo==='parte'?Math.min(pv,Math.max(0,+x.acima||0)):x.modo==='livre'?Math.max(0,pv-cartao(c,cc,m).livre):0;
      const ex=[];for(let k=0;k<n;k++){const m=add(de,k);ex.push([m,acima(m)])}
      const dentro=x.modo!=='soma'&&x.modo!=='parte';cc.tetos??={};cc.simTeto??={};
      for(const[m,v]of ex)if(v>EPS){const b0=cc.simTeto[m]?cc.simTeto[m].base:tetoDe(c,cc,m);cc.tetos[m]=tetoDe(c,cc,m)+v;const q=cc.simTeto[m]||(cc.simTeto[m]={base:b0,passa:0,fora:0});q[dentro?'passa':'fora']+=v}
      c.despesas.push({id,nome,cat:'Compras parceladas',tipo:n>1?'Parcelada':'Única',vals:[{de,v:pv}],ini:de,n,dia:cc.vence,ativo:true,forma:'Cartão',cartao:cc.id});continue}
    if(x.k==='novaR')c.entradas.push({id,nome,tipo,vals:[{de,v:+x.v}],ini:de,n:+x.n||null,dia:5,trib:!!x.trib,ativo:true});
    const alvo=c.despesas.find(q=>q.id===x.alvo)||c.entradas.find(q=>q.id===x.alvo);
    if(!alvo)continue;
    if(x.k==='fim'){const f=add(de,-1);if(!alvo.fim||f<alvo.fim)alvo.fim=f;if(alvo.ini&&alvo.fim<alvo.ini)alvo.ativo=false,delete alvo.inativoDe}
    if(x.k==='muda')alvo.vals=setVig(alvo.vals,de,+x.v);
    if(x.k==='antecipa')antecipar(c,alvo,de,+x.q||999,+x.desc||0,id);
  }
  /* limite sugerido: quando a simulação não informa o limite, calcula o mínimo para tudo caber */
  for(const sim of sims)for(const x of sim.ef){if(x.k!=='cartao'||+x.lim>0)continue;const cc=c.cartoes.find(q=>q.id===x.cartao);if(!cc||!cc.limite)continue;
    const P=planoCartao(c,cc,Math.max(14,(+x.n||1)+3)),f=Math.max(0,...P.filter(k=>k.m>=x.de).map(k=>-(k.fimLim??0)));
    if(f>EPS){(c.limSug??={})[cc.id]={antes:+cc.limite,falta:f};cc.limite=Math.ceil((+cc.limite+f)/50)*50}}
  return c;
}
/* meses de uma despesa que a compra no cartão substitui (mensal: os n meses da compra) */
const subMeses=(x,de,n)=>x.tipo==='Mensal'?Array.from({length:Math.max(1,+n||1)},(_,k)=>add(de,k)).filter(m=>occ(x,m)):mesesRestantes(x,de);
/* antecipar q últimas parcelas (no ciclo atual, se anual), pagando em "de" */
function mesesRestantes(x,de){
  const r=[];if(x.tipo==='Anual'){for(let i=0;i<12;i++){const m=add(de,i),o=occ(x,m);if(o){r.push(m);if(o.k===o.n)break}}return r}
  const u=ultima(x);if(u)for(let m=de;m<=u;m=add(m,1))if(occ(x,m))r.push(m);return r;
}
function antecipar(s,x,de,q,desc,id){
  const ms=mesesRestantes(x,de).slice(-q);if(!ms.length)return 0;
  const v=soma(ms,m=>vig(x.vals,m))*(1-desc/100);
  x.pular=[...(x.pular||[]),...ms];
  s.despesas.push({id,nome:`Antecipação — ${x.nome} (${ms.length}x)`,cat:x.cat,tipo:'Única',vals:[{de,v}],ini:de,dia:x.dia||10,ativo:true});
  return v;
}

/* ---- ATUALIZAÇÃO DE DADOS: cartões automáticos a partir de janeiro/2027 ---- */
/* despesa da babá passa a vir do Controle BÁ / Jaja (efetivo = total do mês; previsto = efetivo + R$ 300) — uma vez só */
function migrarBaba(s){if(s.babaLink)return false;s.babaLink=Date.now();
  const d=s.despesas.find(x=>x.vinculo&&x.vinculo.item==='cuidadora')||s.despesas.find(x=>!x.fatura&&/\b(baba|cuidadora)\b/.test(norm(x.nome)));
  if(!d||d.baba)return false;d.baba={margem:150};s.log.unshift({ts:Date.now(),desc:`${d.nome}: valor vem do Controle BÁ / Jaja (previsto = efetivo + R$ 150)`});return true}
/* pedido de 20/12/2026: margem da babá R$ 150 em todos os meses */
/* pedido de 20/12/2026: a babá de cada mês é paga no mês seguinte */
function migrarDesloc(s){if(s.babaDes1)return false;s.babaDes1=Date.now();let n=0;for(const d of s.despesas)if(d.baba&&d.baba.desloc==null){d.baba.desloc=1;n++}
  if(n)s.log.unshift({ts:Date.now(),desc:'Babá paga no mês seguinte: o J.A de cada mês usa a babá do mês anterior'});return n>0}
function migrarMargem150(s){if(s.babaM150)return false;s.babaM150=Date.now();let n=0;for(const d of s.despesas)if(d.baba){d.baba={margens:[{de:'2000-01',v:150}],so:{}};n++}
  if(n)s.log.unshift({ts:Date.now(),desc:'Margem do previsto da babá: R$ 150 em todos os meses'});return n>0}
function migrar(s){const a=migrar2(s),b=migrar3(s),c=migrar4(s),d=migrar5(s),e=migrar6(s),f=migrar8(s),g=migrar9(s),h=migrar10(s),i=migrar11(s),j=migrar12(s),k=migrar13(s),l=migrar14(s),n=migrar15(s),o=migrar16(s),q=migrar17(s),r=migrar18(s),z=migrarBaba(s),z2=migrarMargem150(s),z3=migrarDesloc(s);return z3||z2||a||b||c||d||e||f||g||h||i||j||k||l||n||o||q||r||z}
/* v18: FIES parcelado (229 parcelas desde mar/23: jan/27 é a 47ª, a última em mar/42, projeção a 3,40% a.a.) */
function migrar18(s){
  if(s.v>=18)return false;
  const nm=d=>{const n=norm(d.nome);return /\bfies\b/.test(n)||n.includes('financiamento estud')};
  let d=s.despesas.find(x=>!x.fatura&&nm(x));
  if(!d)d=s.despesas.find(x=>!x.fatura&&!x.cartao&&x.tipo==='Mensal'&&Math.abs(vig(x.vals,'2027-01')-512.71)<.01);
  const P={tipo:'Parcelada',ini:'2023-03',n:229,fim:null,adiadas:[],pular:[]};
  if(d){const v=vig(d.vals,'2027-01')||512.71;Object.assign(d,P,{vals:[{de:'2023-03',v}]});if(!d.dia)d.dia=5}
  else{if(!s.categorias.includes('Educação'))s.categorias.push('Educação');
    s.despesas.push({id:'dfies',nome:'FIES',cat:'Educação',...P,vals:[{de:'2023-03',v:512.71}],dia:5,ativo:true,forma:'Boleto',obs:''})}
  s.v=18;s.log.unshift({ts:Date.now(),desc:'FIES parcelado: R$ 512,71 em 229 parcelas (jan/27 é a 47ª, última em mar/42)'});return true;
}
/* v17: dia em que a fatura é paga (Inter no dia 5, quando entra a receita) */
function migrar17(s){
  if(s.v>=17)return false;
  for(const c of s.cartoes)if(c.paga==null)c.paga=c.id==='inter'?5:+c.vence||null;
  s.v=17;s.log.unshift({ts:Date.now(),desc:'Gasolina e alimentação contadas por dias até o pagamento da fatura (Inter: dia 5)'});return true;
}
/* v16: alimentação volta ao máximo por semana (R$ 200) nos meses em que estava "sem limite" */
function migrar16(s){
  if(s.v>=16)return false;const ms=[];
  for(const p of s.previsoes)if(norm(p.nome).startsWith('alimenta')){if(!(+p.max>0))p.max=200;if(p.aj)for(const m in p.aj)if(p.aj[m].max!=null&&!(+p.aj[m].max>0)){delete p.aj[m].max;ms.push(m);if(!Object.keys(p.aj[m]).length)delete p.aj[m]}}
  s.v=16;s.log.unshift({ts:Date.now(),desc:'Alimentação com máximo de R$ 200 por semana; o que passar fica livre'+(ms.length?' ('+[...new Set(ms)].map(mc).join(', ')+')':'')});return true;
}
/* v15: valor digitado na fatura (mês ainda não pago) passa a ser o teto do cartão daquele mês de compras */
function migrar15(s){
  if(s.v>=15)return false;const H=mesReal(s),mv=[];
  for(const d of s.despesas){if(!d.fatura)continue;const k=s.cartoes.find(z=>z.id===d.fatura);if(!k)continue;
    for(const m in s.meses){const r=s.meses[m].d&&s.meses[m].d[d.id];if(!r||r.atual==null||m<H||(r.pags||[]).length)continue;const cic=add(m,-off(k));(k.tetos??={})[cic]=r.atual;delete r.atual;mv.push(k.nome+' '+mc(cic)+' '+rs(k.tetos[cic]))}}
  s.v=15;s.log.unshift({ts:Date.now(),desc:mv.length?'Valor digitado na fatura virou o teto do cartão: '+mv.join(', '):'Fatura ligada ao teto do cartão'});return true;
}
/* v14: compra única lançada duas vezes no mesmo mês (mesmo valor, mesma primeira palavra): fica a que veio do lançamento do mês, a repetida vai para a lixeira */
function migrar14(s){
  if(s.v>=14)return false;
  const pw=n=>norm(n).split(/[^a-z0-9]+/).find(w=>w.length>=4)||norm(n),G={};
  for(const d of s.despesas){if(d.tipo!=='Única'||d.cartao||!d.ini)continue;const v=Math.round(vig(d.vals,d.ini)*100);if(v<100)continue;(G[d.ini+'|'+v+'|'+pw(d.nome)]??=[]).push(d)}
  const rem=[];
  for(const L of Object.values(G)){if(L.length<2)continue;const pg=d=>((s.meses[d.ini]||{}).d||{})[d.id]?.pags||[];
    const fica=L.find(d=>pg(d).length&&pg(d).every(q=>!q.ts))||L[0];
    for(const d of L)if(d!==fica){s.lixeira.unshift({ts:Date.now(),rot:'despesa repetida',nome:d.nome,tipo:'despesas',obj:d});s.despesas=s.despesas.filter(z=>z!==d);for(const m in s.meses)if(s.meses[m].d)delete s.meses[m].d[d.id];rem.push(d.nome)}}
  s.v=14;s.log.unshift({ts:Date.now(),desc:rem.length?'Despesa repetida no mês foi para a lixeira: '+rem.join(', '):'Verificação de despesas repetidas'});return true;
}
/* v13: gasolina avulsa (vinda do Excel) passa a ser por semana, para contar só as semanas que faltam */
function migrar13(s){
  if(s.v>=13)return false;
  for(const p of s.previsoes)if(norm(p.nome)==='gasolina'&&p.modo==='qtd'){p.modo='semana';p.b=1}
  s.v=13;s.log.unshift({ts:Date.now(),desc:'Gasolina por semana; alimentação limitada ao dinheiro em conta no mês em andamento'});return true;
}
/* v12: alimentação sempre calculada pelo que sobra no teto (mantém só o máximo por semana) */
function migrar12(s){
  if(s.v>=12)return false;
  for(const p of s.previsoes)if(norm(p.nome).startsWith('alimenta')){p.sobra=true;p.modo='valor';p.a=0;p.b=0;
    if(p.aj)for(const m in p.aj){const k=p.aj[m],mx=k.max;p.aj[m]=mx!=null?{max:mx}:{};if(!Object.keys(p.aj[m]).length)delete p.aj[m]}}
  s.v=12;s.log.unshift({ts:Date.now(),desc:'Alimentação volta a ser calculada pelo que sobra no teto do cartão'});return true;
}
/* v11: deslocamento da avó (férias) separado das terapias no acerto */
function migrar11(s){
  if(s.v>=11)return false;
  const A=s.acerto;
  if(A.itens.some(i=>i.id==='terapias')&&!A.itens.some(i=>i.id==='avo')){
    const k=A.itens.findIndex(i=>i.id==='terapias');
    A.itens.splice(k+1,0,{id:'avo',nome:'Deslocamento avó (férias)',grupo:'gasto',pct:[{de:'2027-01',v:50}],desc:[{de:'2027-01',v:'Cuidados à tarde na casa da avó durante as férias escolares'}],ini:'2027-01',fim:'2027-02'});
    const t=A.itens[k];if(!t.desc)t.desc=[{de:'2027-01',v:'Uber para as terapias'}];
    for(const p of s.previsoes)if(p.cartao==='mp'&&norm(p.nome).startsWith('deslocamento av'))p.acerto='avo';
    for(const m of['2027-01','2027-02']){const M=A.meses[m];if(M&&M.v&&M.v.terapias===500)delete M.v.terapias}
  }
  s.v=11;s.log.unshift({ts:Date.now(),desc:'Acerto: deslocamento da avó (férias) separado das terapias'});return true;
}
/* v10: Renner em 3x e You.com em 5x (parcelas, não mensais) */
function migrar10(s){
  if(s.v>=10)return false;
  const P=(id,ini,n)=>{const d=s.despesas.find(x=>x.id===id);if(d&&d.tipo==='Mensal')Object.assign(d,{tipo:'Parcelada',ini,n,fim:null})};
  P('drenner','2026-11',3);P('dyou','2026-12',5);
  s.v=10;s.log.unshift({ts:Date.now(),desc:'Renner em 3x e You.com em 5x'});return true;
}
/* v9: alimentação com máximo de R$ 200 por semana; o resto fica livre */
function migrar9(s){
  if(s.v>=9)return false;
  for(const p of s.previsoes)if(p.sobra&&p.cartao==='inter'&&norm(p.nome).startsWith('alimenta')&&!p.max)p.max=200;
  s.v=9;s.log.unshift({ts:Date.now(),desc:'Alimentação: no máximo R$ 200 por semana'});return true;
}
/* v8: pensão ainda não vale; deslocamentos do Mercado Pago entram no acerto */
function migrar8(s){
  if(s.v>=8)return false;
  for(const m in s.acerto.meses){const A=s.acerto.meses[m];if(m>='2027-03'&&A.v&&Math.abs((A.v.cuidadora||0)-5223)<.01)A.v={}}
  for(const d of s.despesas)if(d.vinculo&&d.vinculo.item==='cuidadora'&&d.vinculo.ate==='2027-02')d.vinculo.ate=null;
  for(const p of s.previsoes){if(p.cartao!=='mp'||p.mes)continue;const n=norm(p.nome);
    if(n==='deslocamento terapia'&&p.modo==='semana'&&p.a===10&&p.b===6){Object.assign(p,{modo:'viagem',a:10,b:2,d:3,c:0})}
    if(n.startsWith('deslocamento'))p.acerto=p.acerto||'terapias';
    if(n==='deslocamento mae')p.nome='Deslocamento avó'}
  s.v=8;s.log.unshift({ts:Date.now(),desc:'Acerto segue as regras atuais em todos os meses; deslocamentos do Mercado Pago entram no acerto'});return true;
}
/* v6: planejamento no aplicativo começa em janeiro/2027 (dezembro ficou no Excel) */
function migrar6(s){
  if(s.v>=6)return false;
  if(!s.config.inicio||s.config.inicio<'2027-01')s.config.inicio='2027-01';
  s.v=6;s.log.unshift({ts:Date.now(),desc:'Planejamento começa em jan/27; dezembro fica no Excel'});return true;
}
/* v5: itens do acerto com descrição, valor mensal próprio e validade */
function migrar5(s){
  if(s.v>=5)return false;
  for(const i of s.acerto.itens){
    if(i.obs)i.desc=i.id==='paterno'?[{de:'2000-01',v:''},{de:'2027-01',v:i.obs}]:[{de:'2000-01',v:i.obs}];delete i.obs;
    if(i.id==='paterno'&&!i.fim)i.fim='2027-12';
    if(i.ini&&!i.vals){const A=s.acerto.meses[i.ini],v=A&&A.v?+A.v[i.id]||0:0;if(i.naoRepete)i.fim=i.fim||i.ini;i.vals=[{de:i.ini,v}]}
  }
  s.v=5;s.log.unshift({ts:Date.now(),desc:'Acerto: itens com descrição e validade'});return true;
}
/* v4: custo paterno com valor integral e percentual editável (antes os 70% estavam embutidos no valor) */
function migrar4(s){
  if(s.v>=4)return false;
  const i=s.acerto.itens.find(x=>x.id==='paterno');
  if(i&&i.pct.length===1&&i.pct[0].v===100){
    i.pct.push({de:'2027-01',v:70});i.obs='Quarto da §F§: R$ 1.269,96 em 12 vezes.';
    for(const m in s.acerto.meses){const A=s.acerto.meses[m];if(m<'2027-01'||!A.v||A.v.paterno==null)continue;if(Math.abs(A.v.paterno-74.081)<.01)A.v.paterno=105.83;else(A.p??={}).paterno=100}
  }
  s.v=4;s.log.unshift({ts:Date.now(),desc:'Custo paterno: valor integral de R$ 105,83 com 70% do §O§, editável por mês'});return true;
}
/* v3: deslocamento para a mãe só nas férias da §F§ (jan e fev/2027) */
function migrar3(s){
  if(s.v>=3)return false;
  for(const p of s.previsoes)if(p.cartao==='mp'&&!p.mes&&!p.fim&&p.ini<='2027-02'&&norm(p.nome)==='deslocamento mae')p.fim='2027-02';
  s.v=3;s.log.unshift({ts:Date.now(),desc:'Mercado Pago: deslocamento para a mãe só até fev/27'});return true;
}
function migrar2(s){
  if((s.v||1)>=2)return false;
  const I=s.cartoes.find(c=>c.id==='inter'),M=s.cartoes.find(c=>c.id==='mp'),J='2027-01',tem=n=>s.despesas.some(d=>norm(d.nome).includes(n));
  if(I&&!I.limite)I.limite=5030;
  const D_=(id,nome,v,fim)=>s.despesas.push({id,cat:'Compras parceladas',nome,tipo:'Mensal',vals:[{de:'2026-01',v}],dia:7,ini:J,fim,n:null,ativo:true,forma:'Cartão',cartao:'inter',obs:''});
  if(I&&!tem('renner'))D_('drenner','Renner',64.95,'2027-01');
  if(I&&!tem('you.com'))D_('dyou','You.com',55.9,'2027-04');
  const p=id=>s.previsoes.find(x=>x.id===id);
  const troca=(id,de,para)=>{const x=p(id);if(x&&Object.keys(de).every(k=>x[k]===de[k]))Object.assign(x,para)};
  troca('p5',{a:112,modo:'valor'},{a:0});troca('p6',{a:10,b:6,c:3},{modo:'valor',a:0,b:0,c:0});troca('p7',{a:17,b:22},{a:12,b:10});
  for(const c of[I,M])if(c)for(const x of s.previsoes.filter(x=>x.cartao===c.id&&x.mes>=J)){s.lixeira.unshift({ts:Date.now(),rot:'previsão de cartão',nome:x.nome,tipo:'previsoes',obj:x});s.previsoes=s.previsoes.filter(z=>z!==x)}
  const R=(id,cartao,nome,modo,a,b,c,x={})=>s.previsoes.push({id,cartao,ini:J,fim:null,nome,modo,a,b,c,...x});
  if(I){R('r1','inter','Gasolina','semana',150,1,0);R('r2','inter','Alimentação','semana',0,1,0,{sobra:true});R('r3','inter','Chat','valor',100,0,0);R('r4','inter','Medicamento §F§','valor',112,0,0)}
  if(M){R('r5','mp','Deslocamento terapia','semana',10,6,4);R('r6','mp','Deslocamento mãe','dias',12,22,0)}
  s.v=2;s.log.unshift({ts:Date.now(),desc:'Aplicativo atualizado: cartões automáticos a partir de jan/27, limite total do Inter de R$ 5.030,00'});
  return true;
}
