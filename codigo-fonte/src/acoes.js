/* ===== AÇÕES ===== */
const SRC='<!DOCTYPE html>\n'+document.documentElement.outerHTML; /* cópia do próprio app, para gerar a versão do celular */
const D=id=>S.despesas.find(x=>x.id===id),E_=id=>S.entradas.find(x=>x.id===id);
const baixar=(blob,n)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),8000)};
async function gravarArq(blob,nome,tipo){
  if(window.showSaveFilePicker){try{const h=await showSaveFilePicker({suggestedName:nome,types:[tipo]});const w=await h.createWritable();await w.write(blob);await w.close();return true}catch(e){if(e.name==='AbortError')return false}}
  baixar(blob,nome);return true;
}
const JSONB=()=>new Blob([JSON.stringify({app:'JA',versao:1,exportado:new Date().toISOString(),dados:S},null,1)],{type:'application/json'});
function dataMov(m,dia,conta){const c=S.contas.find(x=>x.id===conta)||S.contas[0],v=m+'-'+p2(Math.min(dia||28,28)),h=isoHoje();return c&&v<(c.data||'')?v:h}
function destino(q,m,id){if(q==='d'){const r=cel(m,'d',id);return r.pags??=[]}if(id==='acerto'){const a=S.acerto.meses[m]??={v:{}};return a.recs??=[]}const r=cel(m,'e',id);return r.recs??=[]}
const linha=(q,m,id)=>(q==='d'?linhasD:linhasE)(S,m).find(x=>x.id===id);
/* conta de onde sai (ou onde entra) cada lançamento */
function contaDesp(d){if(!d)return S.contas[0]?.id;if(d.conta&&S.contas.some(c=>c.id===d.conta))return d.conta;if(d.fatura){const k=S.cartoes.find(z=>z.id===d.fatura);if(k)return contaDo(S,k)?.id}return S.contas[0]?.id}
const contaLanc=(q,id)=>{if(id==='acerto')return S.contas[0]?.id;const x=q==='d'?D(id):E_(id);return q==='d'?contaDesp(x):(x?.conta||S.contas[0]?.id)};
function quitar(q,m,id){const x=linha(q,m,id);if(!x||!aberto(m))return;const dt_=dataMov(m,x.dia),c=S.contas.find(z=>z.id===contaLanc(q,id))||S.contas[0],conta=c&&dt_>=(c.data||'');
  mut(`${q==='d'?'Pago':'Recebido'}: ${x.nome} (${mc(m)}), ${rs(x.pend)}${conta?'':'. Data anterior ao saldo informado, por isso o saldo não muda'}`,()=>{destino(q,m,id).push({v:x.pend,data:dt_,ts:Date.now(),conta:c&&c.id})})}
function setPago(q,m,id,v){const x=linha(q,m,id),at=q==='d'?x.pago:x.rec;if(Math.abs(v-at)<EPS)return render();const L=()=>destino(q,m,id);
  mut(`${x.nome} (${mc(m)}): ${q==='d'?'pago':'recebido'} ${rs(v)}`,()=>{const l=L();if(v>at)l.push({v:v-at,data:dataMov(m,x.dia),ts:Date.now(),conta:S.contas[0]&&S.contas[0].id});else{l.length=0;if(v>0)l.push({v,data:dataMov(m,x.dia),ts:Date.now(),conta:S.contas[0]&&S.contas[0].id})}})}
const lixo=(rot,nome,tipo,obj)=>{S.lixeira.unshift({ts:Date.now(),rot,nome,tipo,obj});S.lixeira.length=Math.min(S.lixeira.length,100)};
const fgav=()=>$('#gav').classList.remove('on');

async function editaDesp(id){
  const x=id?D(id):null,m=ui.m,esp=x&&(x.calc||x.fatura);
  const pt=x&&['Parcelada','Anual'].includes(x.tipo)&&x.n?vig(x.vals,m)*x.n:null;
  const pr=form(x?'Editar despesa':'Nova despesa',[
    {k:'nome',l:'Descrição',v:x?.nome,ob:1,w:1},{k:'cat',l:'Categoria',t:'select',op:S.categorias,v:x?.cat||'Outros'},
    {k:'tipo',l:'Tipo',t:'select',v:x?.tipo||'Mensal',op:['Mensal','Parcelada','Única',['Anual','Anual (volta todo ano)']]},
    {k:'tot',l:'Valor total',t:'money',v:pt,se:g=>['Parcelada','Anual'].includes(g('tipo')),aj:'Dividido pelo número de parcelas.'},
    {k:'v',l:x?.fatura?'Teto planejado da fatura':'Valor previsto',t:'money',v:x?vig(x.vals,m):null,ob:!x?.calc,se:()=>!x?.calc,aj:'Nas parceladas e anuais, o valor de cada parcela.'},
    ...(x&&!x.calc?[{k:'esc',l:'Se o valor mudou, aplicar',t:'select',v:'de',op:[['de',`de ${mc(m)} em diante`],['so',`só em ${mc(m)}`],['tudo','em todos os meses']]}]:[]),
    {k:'dia',l:'Dia de vencimento',t:'number',v:x?.dia??10,ob:1},
    {k:'ini',l:'Competência inicial',t:'month',v:x?x.ini||'':m,ob:0},
    {k:'n',l:'Número de parcelas',t:'number',v:x?.n,se:g=>['Parcelada','Anual'].includes(g('tipo'))},
    {k:'fim',l:'Competência final (opcional)',t:'month',v:x?.fim||'',se:g=>['Mensal','Anual'].includes(g('tipo'))},
    ...(esp?[]:[{k:'forma',l:'Forma de pagamento',t:'select',v:x?.cartao?'c:'+x.cartao:x?.forma||'Conta',op:['Conta','Pix','Boleto','Débito automático','Dinheiro',...S.cartoes.map(c=>['c:'+c.id,'Cartão '+c.nome+' (entra na fatura)'])]},
    {k:'conta',l:'Sai de qual conta (quando não é cartão)',t:'select',v:x?.conta||contaDesp(x),op:S.contas.map(c=>[c.id,c.nome]),se:g=>!String(g('forma')).startsWith('c:')},
    {k:'vinc',l:'Vir do acerto da §F§',t:'select',w:1,v:x?.vinculo?.item||'',op:[['','Não, valor próprio'],...S.acerto.itens.map(i=>[i.id,'Usar o valor de '+i.nome])]},{k:'vate',l:'Vínculo válido até (opcional)',t:'month',v:x?.vinculo?.ate||'',se:g=>g('vinc')},
    {k:'baba',l:'Valor vem do Controle BÁ / Jaja (total da babá, sem Uber): efetivo = total do mês; previsto = efetivo + margem',t:'check',v:!!x?.baba,w:1},{k:'bmar',l:`Margem no custo previsto em ${mc(m)} (R$)`,t:'money',v:x?.baba?margemBaba(x,m):150,se:g=>g('baba'),aj:x?.baba?.margens?.length>1||Object.keys(x?.baba?.so||{}).length?'Hoje: '+[...(x.baba.margens||[]).map(h=>(h.de<'2001'?'início':mc(h.de))+' em diante: '+rs(h.v)),...Object.entries(x.baba.so||{}).map(([k,v])=>'só '+mc(k)+': '+rs(v))].join(' · '):''},
    {k:'bdes',l:'A babá de um mês é paga no mês seguinte (ex.: a de janeiro sai em fevereiro)',t:'check',v:x?.baba?(x.baba.desloc??1)>0:true,w:1,se:g=>g('baba')},
    {k:'besc',l:'Aplicar a margem',t:'select',v:'de',op:[['de',`de ${mc(m)} em diante`],['so',`só em ${mc(m)}`],['per','em um período'],['tudo','em todos os meses']],se:g=>g('baba')},
    {k:'bde',l:'Período: de',t:'month',v:m,se:g=>g('baba')&&g('besc')==='per'},{k:'bate',l:'até',t:'month',v:add(m,2),se:g=>g('baba')&&g('besc')==='per'}]),
    ...(x?.fatura?[{k:'conta',l:'A fatura é paga com o dinheiro de qual conta',t:'select',v:contaDesp(x),op:S.contas.map(c=>[c.id,c.nome]),w:1}]:[]),
    {k:'obs',l:'Observações',t:'area',v:x?.obs,w:1}]);
  { /* valor total ÷ parcelas = valor de cada parcela (e o contrário) */
    const T=$('#f_tot'),V=$('#f_v'),N=$('#f_n'),G=$('#f_tipo');
    if(T&&V&&N){const par=()=>['Parcelada','Anual'].includes(G.value);
      const deTot=()=>{const a=ler(T.value),n=+N.value;if(par()&&a>0&&n>0)V.value=num(a/n)};
      const deV=()=>{const a=ler(V.value),n=+N.value;if(par()&&a>0&&n>0)T.value=num(a*n)};
      T.addEventListener('input',deTot);N.addEventListener('input',()=>ler(T.value)>0?deTot():deV());V.addEventListener('input',deV)}}
  const o=await pr;
  if(!o)return;
  if(['Parcelada','Anual'].includes(o.tipo)&&o.tot>0&&o.n>0)o.v=o.tot/o.n;
  if(o.tipo!=='Mensal'&&!o.ini)return aviso('Informe a competência inicial.');if(['Parcelada','Anual'].includes(o.tipo)&&!(o.n>0))return aviso('Informe o número de parcelas.');
  mut(x?`Despesa alterada: ${o.nome}`:`Despesa criada: ${o.nome}`,()=>{
    const d=x||{id:uid(),vals:[],ativo:true};Object.assign(d,{nome:o.nome,cat:o.cat,tipo:o.tipo,dia:o.dia,ini:o.ini||null,fim:o.fim||null,n:o.n||null,obs:o.obs});
    if(!esp){const c=o.forma.startsWith('c:')?o.forma.slice(2):null;d.cartao=c;d.forma=c?'Cartão':o.forma;d.conta=c?null:o.conta||null;if(o.vinc)d.vinculo={item:o.vinc,ate:o.vate||null};else delete d.vinculo;if(o.baba){const B=d.baba||{},v=o.bmar??150;let L=B.margens&&B.margens.length?B.margens.slice():[{de:'2000-01',v:B.margem??150}],so={...(B.so||{})};
      const mud=!x?.baba||Math.abs(v-margemBaba(x,m))>=EPS||['tudo','per'].includes(o.besc);
      if(mud){if(o.besc==='tudo'){L=[{de:'2000-01',v}];so={}}else if(o.besc==='so')so[m]=v;else if(o.besc==='per'&&o.bde&&o.bate&&o.bate>=o.bde){const dps=add(o.bate,1),depois=vig(L,dps);L=[...L.filter(h=>h.de<o.bde),{de:o.bde,v},...L.filter(h=>h.de>o.bate)];if(!L.some(h=>h.de===dps))L.push({de:dps,v:depois});L.sort((a,b)=>a.de<b.de?-1:1);for(const k in so)if(k>=o.bde&&k<=o.bate)delete so[k]}else{L=setVig(L,m,v);for(const k in so)if(k>=m)delete so[k]}}
      d.baba={margens:L,so,desloc:o.bdes?1:0}}else delete d.baba}
    if(!x?.calc){if(!x)d.vals=[{de:o.ini||m,v:o.v}];else if(Math.abs(o.v-vig(d.vals,m))>=EPS){if(o.esc==='tudo')d.vals=[{de:'2000-01',v:o.v}];else if(o.esc==='so')cel(m,'d',d.id).prev=o.v;else d.vals=setVig(d.vals,m,o.v)}}
    if(d.fatura){const c=S.cartoes.find(z=>z.id===d.fatura);if(c){c.teto=vig(d.vals,mesReal(S));c.vence=o.dia}}
    if(d.fatura&&o.conta)d.conta=o.conta;
    if(!x)S.despesas.push(d)});
}
async function editaEnt(id){
  const x=id?E_(id):null,m=ui.m;
  const o=await form(x?'Editar fonte de renda':'Nova fonte de renda',[{k:'nome',l:'Descrição',v:x?.nome,ob:1,w:1},{k:'tipo',l:'Tipo',t:'select',v:x?.tipo||'Mensal',op:['Mensal',['Parcelada','Por tempo determinado'],'Única']},{k:'v',l:'Valor previsto',t:'money',v:x?vig(x.vals,m):null,ob:1},
    ...(x?[{k:'esc',l:'Se o valor mudou, aplicar',t:'select',v:'de',op:[['de',`de ${mc(m)} em diante`],['so',`só em ${mc(m)}`],['tudo','em todos os meses']]}]:[]),
    {k:'dia',l:'Dia do recebimento',t:'number',v:x?.dia??5,ob:1},{k:'conta',l:'Entra em qual conta',t:'select',v:x?.conta||S.contas[0]?.id,op:S.contas.map(c=>[c.id,c.nome])},{k:'ini',l:'Primeira competência',t:'month',v:x?.ini||m,ob:1},{k:'n',l:'Quantidade de meses',t:'number',v:x?.n,se:g=>g('tipo')==='Parcelada'},{k:'fim',l:'Encerra em (opcional)',t:'month',v:x?.fim||'',se:g=>g('tipo')==='Mensal'},{k:'trib',l:'É receita da PJ (entra no imposto)',t:'check',v:x?.trib,w:1},{k:'obs',l:'Observações',t:'area',v:x?.obs,w:1}]);
  if(!o)return;if(o.tipo==='Parcelada'&&!(o.n>0))return aviso('Informe a quantidade de meses.');
  mut(x?`Receita alterada: ${o.nome}`:`Receita criada: ${o.nome}`,()=>{const d=x||{id:uid(),vals:[],ativo:true};Object.assign(d,{nome:o.nome,tipo:o.tipo,dia:o.dia,ini:o.ini,fim:o.fim||null,n:o.n||null,trib:o.trib,obs:o.obs,conta:o.conta||null});
    if(!x)d.vals=[{de:o.ini,v:o.v}];else if(Math.abs(o.v-vig(d.vals,m))>=EPS){if(o.esc==='tudo')d.vals=[{de:'2000-01',v:o.v}];else if(o.esc==='so')cel(m,'e',d.id).prev=o.v;else d.vals=setVig(d.vals,m,o.v)}if(!x)S.entradas.push(d)});
}
function menuLanc(q,id){
  const x=q==='d'?D(id):E_(id),m=ui.m,l=linha(q,m,id),F=fech(m),dv=`data-v="${q}|${id}"`,P=l?(q==='d'?l.pags:l.recs):[];
  const op=(t,a,h)=>`<div class="lin entre" style="padding:9px 0;border-bottom:1px solid var(--ln)"><span class="pq mut" style="max-width:280px">${h}</span>${bt(t,a,dv,'s')}</div>`;
  const u=ultima(x),parc=['Parcelada','Anual'].includes(x.tipo);
  gaveta(x.nome,`<p class="mut">${esc(x.tipo)}${x.ini?' desde '+mc(x.ini):''}${u?' até '+mc(u):''}${x.ativo===false?' · inativa desde '+mc(x.inativoDe):''}${x.pausaDe?` · suspensa de ${mc(x.pausaDe)} a ${mc(x.pausaAte)}`:''}</p>${x.obs?`<p style="margin-top:8px">${esc(x.obs)}</p>`:''}
  ${P.length?`<h3 style="margin:14px 0 4px">${q==='d'?'Pagamentos':'Recebimentos'} de ${mc(m)}</h3>${P.map((r,i)=>`<p class="lin entre"><span>${dt(r.data)} · ${rs(r.v)}</span><button class="ic" data-a="rdel" data-v="${q}|${m}|${id}|${i}" aria-label="Remover">✕</button></p>`).join('')}`:''}
  <div style="margin-top:12px">${op('Editar','medit','Nome, valor, datas, parcelas e observações')}
  ${l&&!F?op(q==='d'?'Registrar pagamento':'Registrar recebimento','mpag','Valor parcial, outra data ou outra conta')+op(l.status==='N/A'?'Voltar a valer':'Não se aplica neste mês','mna',`Só ${mc(m)}: conta como zero`)+op('Voltar ao previsto','mprev','Descarta o valor atualizado digitado')+op('Anotar no mês','mobs','Observação só desta competência'):''}
  ${op(x.pausaDe?'Retirar suspensão':'Suspender','msusp','Para por um período e volta sozinha')}
  ${q==='d'&&x.tipo==='Parcelada'&&l?op('Prorrogar','mprorr',`Pula ${mc(m)} e joga a parcela para o final`):''}
  ${q==='d'&&parc?op('Antecipar parcelas','mant','Paga agora as últimas parcelas e encurta o prazo'):''}
  ${q==='e'||x.tipo==='Mensal'?op('Encerrar','mfim','Define o último mês e atualiza as projeções'):''}
  ${x.ativo===false?op('Reativar','mativ','Volta a contar normalmente'):op('Inativar','mativ',`Deixa de contar de ${mc(m)} em diante, preservando o histórico`)}
  ${op('Excluir','mdel','Vai para a lixeira e pode ser restaurada')}</div>`);
}
const nomeC=id=>(S.cartoes.find(c=>c.id===id)||{}).nome;
/* meses em que o cartão estoura o teto ou o limite */
const estouros=(s,c)=>planoCartao(s,c,12).filter(k=>k.falta>EPS||k.total>k.teto+EPS);
async function compra(v){
  if(!S.cartoes.length)return aviso('Cadastre um cartão primeiro.');
  const [c0,p0]=(v||'').split('|'),g=v&&S.compras.find(x=>x.id===v),H=mesCart(S),ms=[...new Set([ui.tela==='cartoes'?ui.m:H,H])];
  const vis={},ps=S.cartoes.flatMap(c=>ms.flatMap(m=>previsoesDo(S,c,m))).filter(p=>!vis[p.id]&&(vis[p.id]=1));
  const o=await form(g?'Editar gasto':'Novo gasto no cartão',[{k:'desc',l:'Descrição',v:g?.desc||(p0?S.previsoes.find(p=>p.id===p0).nome:''),ob:1,w:1},{k:'v',l:'Valor total',t:'money',v:g?.v,ob:1},{k:'data',l:'Data da compra',t:'date',v:g?.data||(ui.tela==='cartoes'&&ui.m>H?ui.m+'-01':isoHoje()),ob:1},
    {k:'prev',l:'Desconta de qual previsão?',t:'select',w:1,v:g?g.prev||'':p0||'',op:[['','Nenhuma, é um imprevisto'],...ps.map(p=>[p.id,`${nomeC(p.cartao)}: ${p.nome}${p.mes?' ('+mc(p.mes)+')':''}`])]},
    {k:'cartao',l:'Cartão',t:'select',v:g?.cartao||c0||S.cartoes[0].id,op:S.cartoes.map(c=>[c.id,c.nome]),se:g=>!g('prev')},{k:'n',l:'Parcelas',t:'number',v:g?.n||1},
    {k:'refletida',l:'O limite que informei já tem este gasto descontado',t:'check',v:g?.refletida,w:1}]);
  if(!o)return;if(!(o.v>0))return aviso('O valor precisa ser maior que zero.');
  mut(`${g?'Gasto alterado':'Gasto lançado'}: ${o.desc}, ${rs(o.v)}`,()=>{const p=S.previsoes.find(p=>p.id===o.prev);const r=Object.assign(g||{id:uid()},{desc:o.desc,v:o.v,data:o.data,prev:o.prev||null,cartao:p?p.cartao:o.cartao,n:o.n>0?o.n:1,refletida:o.refletida});if(!g)S.compras.push(r)});
  const c=S.cartoes.find(c=>c.id===((S.previsoes.find(p=>p.id===o.prev)||{}).cartao||o.cartao)),e=estouros(S,c);
  if(e.length)aviso(`Atenção: ${c.nome} passa do que cabe em ${e.map(k=>mc(k.m)).slice(0,4).join(', ')}.`);
}
/* testa uma compra antes de fazer */
async function cabe(){
  if(!S.cartoes.length)return aviso('Cadastre um cartão primeiro.');
  const H=mesCart(S),o=await form('Cabe no cartão?',[{k:'cartao',l:'Cartão',t:'select',op:S.cartoes.map(c=>[c.id,c.nome]),w:1},{k:'v',l:'Valor total',t:'money',ob:1},{k:'n',l:'Parcelas',t:'number',v:1,ob:1},{k:'m',l:'Mês da compra',t:'month',v:ui.m>H?ui.m:H,ob:1}],'Testar');
  if(!o||!(o.v>0))return;const s=JSON.parse(JSON.stringify(S)),n=Math.max(1,o.n);if(o.m<H)o.m=H;
  s.compras.push({id:'teste',cartao:o.cartao,desc:'Teste',v:o.v,data:o.m===H?isoHoje():o.m+'-01',prev:null,n,refletida:false});
  const c=S.cartoes.find(x=>x.id===o.cartao),N=Math.min(24,mi(o.m)-mi(H)+Math.max(n,3)),A_=planoCartao(S,c,N,o.m).slice(0,Math.max(n,3)),B=planoCartao(s,s.cartoes.find(x=>x.id===o.cartao),N,o.m).slice(0,Math.max(n,3)),ruim=B.filter((k,i)=>k.falta>A_[i].falta+EPS||(k.total>k.teto+EPS&&k.total>A_[i].total+EPS)),com=B.some(k=>k.comida);
  const pior=com?B.reduce((a,k)=>k.comida&&(!a||k.comida.porSemana<a.comida.porSemana)?k:a,null):null;
  gaveta('Cabe no cartão?',`<div class="av ${ruim.length?'er':'ok'}"><span>${ruim.length?`<b>Não cabe.</b> ${rs(o.v)} em ${n}x estoura o ${esc(c.nome)} em ${ruim.slice(0,6).map(k=>`${mc(k.m)} (faltam ${rs(Math.max(k.falta,k.total-k.teto))})`).join(', ')}.`:`<b>Cabe.</b> ${rs(o.v)} em ${n}x mantém a fatura dentro de ${rs(B[0].teto)}${com?`. A alimentação mais apertada fica em ${rs(pior.comida.porSemana)} a cada 7 dias (${rs(pior.comida.resta/(pior.comida.dias||1))} por dia), em ${mc(pior.m)}${(()=>{const i=B.indexOf(pior),a0=A_[i]&&A_[i].comida;return a0&&a0.porSemana-pior.comida.porSemana>EPS?`: reduz ${rs(a0.porSemana-pior.comida.porSemana)} a cada 7 dias, ou ${rs(a0.resta/(a0.dias||1)-pior.comida.resta/(pior.comida.dias||1))} por dia`:''})()}`:''}.`}</span></div>
  <div style="overflow-x:auto"><table><thead><tr><th>Mês</th><th class="n">Fatura</th>${com?'<th class="n">Alimentação hoje<br><span class="mut pq">7 dias · por dia</span></th><th class="n">Com a compra<br><span class="mut pq">7 dias · por dia</span></th>':'<th class="n">Sobra</th>'}</tr></thead><tbody>${B.map((k,i)=>`<tr><td>${mc(k.m)}</td><td class="n ${k.total>k.teto+EPS?'neg':''}">${num(k.total)}</td>${com?`<td class="n">${k.comida&&A_[i].comida?num(A_[i].comida.porSemana)+' · '+num(A_[i].comida.resta/(A_[i].comida.dias||1)):'—'}</td><td class="n ${k.falta>EPS?'neg':''}">${k.falta>EPS?'falta '+num(k.falta):k.comida?num(k.comida.porSemana)+' · '+num(k.comida.resta/(k.comida.dias||1)):'—'}</td>`:`<td class="n ${k.falta>EPS?'neg':''}">${num(k.falta>EPS?-k.falta:k.livre)}</td>`}</tr>`).join('')}</tbody></table></div><p class="mut pq" style="margin-top:10px">É só um teste. Nada foi lançado.</p>`);
}
/* recorrente alterada de um mês em diante: encerra a antiga e cria outra, mantendo o passado */
function dividir(p,m){
  if(p.mes||p.ini>=m)return p;const n={...p,id:uid(),ini:m,aj:Object.fromEntries(Object.entries(p.aj||{}).filter(([k])=>k>=m))};p.fim=add(m,-1);
  const c=S.cartoes.find(c=>c.id===p.cartao);for(const g of S.compras)if(g.prev===p.id&&ciclo(c,g.data)>=m)g.prev=n.id;S.previsoes.push(n);return n;
}
async function previsao(cid,id){
  const p=id&&S.previsoes.find(x=>x.id===id),m=ui.m,at=p?{...p,...((p.aj||{})[m]||{})}:{},s=(...a)=>g=>!g('sobra')&&a.includes(g('modo'));
  const o=await form(p?'Editar previsão':'Nova previsão de gasto',[{k:'nome',l:'Categoria',v:p?.nome,ob:1,w:1,ph:'Gasolina, assinatura, compras pessoais…'},{k:'sobra',l:'Usar o que sobrar no cartão (valor a cada 7 dias calculado sozinho)',t:'check',v:at.sobra,w:1},
    {k:'max',l:'Máximo a cada 7 dias (vazio = sem máximo)',t:'money',v:at.max||null,se:g=>g('sobra')},{k:'modo',l:'Como calcular',t:'select',v:at.modo||'valor',op:[['valor','Valor mensal'],['babaDesl','Deslocamentos do controle da babá (casa da mãe, terapia…)'],['viagem','Viagens: valor × viagens por dia × vezes a cada 7 dias × semanas'],['semana','Valor × semanas do mês'],['dias','Dias × valor por dia'],['qtd','Quantidade × valor unitário']],se:g=>!g('sobra')},
    {k:'a',l:'Valor (mensal, por vez, por dia ou unitário)',t:'money',v:p?at.a:null,ob:1,se:g=>!g('sobra')&&g('modo')!=='babaDesl'},{k:'rota',l:'Qual rotina (Todas = soma todas)',t:'select',v:at.rota||'',op:[['','Todas as rotinas'],...rotasBaba(S).map(r=>[r.id,r.nome])],se:g=>g('modo')==='babaDesl'},{k:'b1',l:'Quantidade',t:'number',v:at.b||1,se:s('qtd')},{k:'b2',l:'Dias',t:'number',v:at.b||20,se:s('dias')},{k:'b3',l:'Vezes a cada 7 dias',t:'number',v:at.b||1,se:s('semana')},
    {k:'b4',l:'Viagens por dia (ida e volta = 2)',t:'number',v:at.modo==='viagem'?at.b:2,se:s('viagem')},{k:'d',l:'Vezes a cada 7 dias',t:'number',v:at.d||3,se:s('viagem')},{k:'c',l:'Semanas (0 = conforme o mês, 4 ou 5)',t:'number',v:at.c||0,se:g=>g('sobra')||['semana','viagem'].includes(g('modo'))},{k:'ac',l:'Entra no acerto do §O§?',t:'select',w:1,v:p?.acerto||'',op:[['','Não'],...S.acerto.itens.filter(i=>i.grupo!=='ded').map(i=>[i.id,'Sim, em '+i.nome])]},{k:'cartao',l:'Cartão',t:'select',v:p?.cartao||cid,op:S.cartoes.map(c=>[c.id,c.nome])},
    ...(p&&!p.mes?[{k:'esc',l:'Aplicar',t:'select',v:'de',op:[['de',`de ${mc(m)} em diante`],['so',`só em ${mc(m)}`]]}]:p?[]:[{k:'rep',l:'Repetir',t:'select',v:'sim',op:[['sim',`todo mês, de ${mc(m)} em diante`],['nao',`só em ${mc(m)}`]]}]),
    ...(p&&p.mes?[]:[{k:'fim',l:'Último mês (opcional)',t:'month',v:p?.fim||'',se:g=>!g('rep')||g('rep')==='sim'}])].map(c=>c.se?{...c,se:q=>{try{return c.se(q)}catch(e){return true}}}:c));
  if(!o)return;const val={modo:o.sobra?'semana':o.modo,a:o.sobra||o.modo==='babaDesl'?0:o.a,b:o.sobra?1:{valor:0,qtd:o.b1,dias:o.b2,semana:o.b3,viagem:o.b4,babaDesl:1}[o.modo],c:o.c||0,d:o.d||0,sobra:o.sobra,max:o.sobra&&o.max>0?o.max:null,rota:o.rota||null};
  mut(`${p?(p.cartao!==o.cartao?'Previsão transferida de cartão':'Previsão alterada'):'Previsão criada'}: ${o.nome}`,()=>{
    if(p)p.acerto=o.ac||null;
    if(!p)return void S.previsoes.push({id:uid(),cartao:o.cartao,nome:o.nome,acerto:o.ac||null,...(o.rep==='sim'?{ini:m,fim:o.fim||null}:{mes:m}),...val});
    if(p.mes)return void Object.assign(p,{nome:o.nome,cartao:o.cartao},val);
    if(o.esc==='so'){if(o.cartao!==p.cartao){(p.aj??={})[m]={na:true};S.previsoes.push({id:uid(),cartao:o.cartao,nome:o.nome,mes:m,...val})}else (p.aj??={})[m]=val;return}
    const n=dividir(p,m);Object.assign(n,{nome:o.nome,cartao:o.cartao,fim:o.fim||null},val);if(n.aj)delete n.aj[m]});
}
async function parcela(cid){
  const o=await form('Nova parcela ou cobrança fixa',[{k:'nome',l:'Descrição',ob:1,w:1},{k:'v',l:'Valor por mês',t:'money',ob:1},{k:'ini',l:'Mês do cartão em que começa',t:'month',v:ui.m,ob:1},{k:'fim',l:'Último mês (vazio = sem fim)',t:'month'},{k:'cartao',l:'Cartão',t:'select',v:cid,op:S.cartoes.map(c=>[c.id,c.nome])}]);
  if(!o)return;if(o.fim&&o.fim<o.ini)return aviso('O último mês precisa ser depois do primeiro.');
  mut('Cobrança no cartão criada: '+o.nome,()=>{S.despesas.push({id:uid(),cat:'Compras parceladas',nome:o.nome,tipo:o.fim?'Parcelada':'Mensal',vals:[{de:o.ini,v:o.v}],dia:S.cartoes.find(c=>c.id===o.cartao).vence,ini:o.ini,fim:null,n:o.fim?mi(o.fim)-mi(o.ini)+1:null,ativo:true,forma:'Cartão',cartao:o.cartao,obs:''})});
}
/* criar ou alterar um item do acerto */
async function itemAcerto(id,grupo){
  const m=ui.m,i=id&&S.acerto.itens.find(x=>x.id===id),a=i&&acerto(S,m).itens.find(x=>x.id===id),g0=i?i.grupo:grupo||'gasto',
    val=a?a.valor:i?valItem(i,acertoVals(S,m).v,m)||0:null,desc=i&&i.desc?vig(i.desc,m)||'':'',dur=!i?'mensal':i.ini&&i.ini===i.fim?'so':i.fim?'ate':'mensal';
  const o=await form(i?'Editar: '+i.nome:{gasto:'Nova despesa da §F§',direto:'Novo custo paterno',ded:'Nova dedução'}[g0],[
    {k:'nome',l:'Nome',v:i?.nome,ob:1,w:1,ph:{gasto:'Escola, plano de saúde, roupas…',direto:'Uniforme, consulta, móveis…',ded:'Internet, gás…'}[g0]},
    {k:'desc',l:'Descrição: do que se trata',t:'area',v:desc,w:1,ph:'Ex.: cama e colchão, 3 parcelas'},
    {k:'g',l:'Grupo',t:'select',v:g0,op:[['gasto','Despesa da §F§'],['direto','Custo paterno'],['ded','Dedução (pago pelo §O§)']]},
    {k:'v',l:'Valor integral por mês',t:'money',v:val,ob:1},{k:'p',l:'% do §O§',t:'money',v:a?a.p:i?vig(i.pct,m):g0==='direto'?70:50,ob:1},
    ...(i?[{k:'esc',l:'Se mudou o valor, a % ou a descrição, aplicar',t:'select',w:1,v:'so',op:[['so',`valor e % só em ${mc(m)}`],['de',`tudo de ${mc(m)} em diante`]]}]:[]),
    {k:'dur',l:'Até quando vale',t:'select',v:dur,op:[['mensal','Mensal, sem data para acabar'],['ate','Até um mês definido'],['so','Um mês só']]},
    {k:'ini',l:'Começa em',t:'month',v:i?i.ini||'':m,ob:!i},{k:'fim',l:'Último mês',t:'month',v:i&&i.fim||'',ob:1,se:q=>q('dur')==='ate'},
    ...(i?[{k:'del',l:'Excluir este item de todos os meses',t:'check',w:1}]:[])]);
  if(!o)return;
  if(!(o.p>=0&&o.p<=100))return aviso('O percentual vai de 0 a 100.');
  const ini=o.ini||null,fim=o.dur==='mensal'?null:o.dur==='so'?ini||m:o.fim;if(ini&&fim&&fim<ini)return aviso('O último mês precisa ser igual ou depois do primeiro.');
  if(i&&o.del)return mut('Item excluído: '+i.nome,()=>{lixo('item do acerto',i.nome,'itens',i);S.acerto.itens=S.acerto.itens.filter(x=>x!==i)});
  mut(`${i?'Item alterado':'Item do acerto criado'}: ${o.nome}`,()=>{
    if(!i)return void S.acerto.itens.push({id:uid(),nome:o.nome,grupo:o.g,pct:[{de:ini,v:o.p}],desc:[{de:ini,v:o.desc}],vals:[{de:ini,v:o.v}],ini,fim});
    Object.assign(i,{nome:o.nome,grupo:o.g,ini:o.dur==='so'?ini||m:ini,fim});delete i.naoRepete;
    if(o.desc!==desc)i.desc=setVig(i.desc&&i.desc.length?i.desc:[{de:'2000-01',v:''}],m,o.desc);
    const mv=Math.abs(o.v-(val||0))>=EPS,mp=Math.abs(o.p-(a?a.p:vig(i.pct,m)))>=EPS,A=S.acerto.meses;
    if(o.esc==='so'){if(mv)mesAc(m)[id]=o.v;if(mp)((A[m]??={v:{},recs:[]}).p??={})[id]=o.p}
    else{
      /* o valor passa a ser mensal a partir daqui; os meses anteriores ficam como estavam */
      if(mv){i.vals=setVig(i.vals||[{de:'2000-01',v:0}],m,o.v);for(const k in A)if(k>=m&&A[k].v)delete A[k].v[id]}
      if(mp){i.pct=setVig(i.pct,m,o.p);for(const k in A)if(k>=m&&A[k].p)delete A[k].p[id]}
    }});
}
/* recebimento do §O§: valor livre (pode vir a mais ou a menos), data e observação */
async function recAcerto(m,i){
  const a=acerto(S,m),r=i!=null?a.recs[i]:null;
  const o=await form(r?'Editar recebimento':'Recebimento do §O§, '+mc(m),[{k:'v',l:'Quanto ele pagou',t:'money',v:r?r.v:a.pend>EPS?a.pend:null,ob:1},{k:'data',l:'Data',t:'date',v:r?r.data:isoHoje()<m+'-01'?m+'-'+p2(S.acerto.dia):isoHoje(),ob:1},{k:'conta',l:'Conta',t:'select',v:r&&r.conta,op:S.contas.map(c=>[c.id,c.nome])},{k:'obs',l:'Observação (opcional)',v:r&&r.obs,w:1,ph:'Ex.: incluiu ajuda para o material escolar'}],'Salvar',`<p class="mut" style="margin-bottom:12px">Devido em ${mc(m)}: <b>${rs(a.liq)}</b>${a.rec?` · já recebido ${rs(a.rec)}`:''}. Pode registrar um valor maior ou menor.</p>`);
  if(!o)return;if(!(o.v>0))return aviso('O valor precisa ser maior que zero.');
  mut(`Recebido do §O§ (${mc(m)}): ${rs(o.v)}`,()=>{const L=destino('e',m,'acerto'),n={v:o.v,data:o.data,ts:Date.now(),conta:o.conta,obs:o.obs||''};if(r)L[i]=n;else L.push(n)});
}
function editaSim(id){const x=S.simulacoes.find(z=>z.id===id);if(!x)return fgav();
  gaveta('Editar simulação',`<p style="margin-bottom:10px"><b>${esc(x.nome)}</b> ${bt('Renomear','sren',`data-v="${x.id}"`,'s')}</p>${x.ef.map((q,i)=>`<div class="lin entre" style="padding:9px 0;border-bottom:1px solid var(--ln);gap:8px"><span class="pq">${esc(descEf(q))}</span><span style="white-space:nowrap">${bt('Editar','sefe',`data-v="${x.id}|${i}"`,'s')}<button class="ic" data-a="sefdel" data-v="${x.id}|${i}" aria-label="Remover efeito">✕</button></span></div>`).join('')||'<p class="vz">Sem efeitos.</p>'}<p class="lin" style="margin-top:12px;gap:8px">${bt('+ efeito','smais',`data-v="${x.id}"`,'s')}${bt('Ver no app','sver',`data-v="${x.id}"`,'s')}</p>`)}
async function editaEf(sid,i){
  const s=S.simulacoes.find(z=>z.id===sid),x=s&&s.ef[i];if(!x)return;
  const aD=S.despesas.filter(d=>!d.fatura&&!d.calc).map(d=>[d.id,d.nome]),aE=S.entradas.map(d=>[d.id,'Receita: '+d.nome]),pa=S.despesas.filter(d=>['Parcelada','Anual'].includes(d.tipo)&&!d.cartao).map(d=>[d.id,d.nome]);
  const de={k:'de',l:'A partir de',t:'month',v:x.de,ob:1},nm={k:'nome',l:'Nome (opcional)',v:x.nome,w:1};let c;
  if(x.k==='novaD')c=[nm,{k:'v',l:'Valor por mês ou por parcela',t:'money',v:x.v,ob:1},{k:'n',l:'Quantos meses ou parcelas (vazio = sem fim)',t:'number',v:x.n},de];
  if(x.k==='novaR')c=[nm,{k:'v',l:'Valor por mês',t:'money',v:x.v,ob:1},{k:'n',l:'Por quantos meses? (vazio = sem fim)',t:'number',v:x.n},de,{k:'trib',l:'Receita da PJ (paga imposto)',t:'check',v:x.trib,w:1}];
  if(x.k==='muda')c=[{k:'alvo',l:'O que muda',t:'select',op:[...aE,...aD],v:x.alvo,w:1},{k:'v',l:'Novo valor mensal',t:'money',v:x.v,ob:1},de];
  if(x.k==='fim')c=[{k:'alvo',l:'O que termina',t:'select',op:[...aE,...aD],v:x.alvo,w:1},{...de,l:'Primeiro mês sem'}];
  if(x.k==='antecipa')c=[{k:'alvo',l:'Qual parcelamento',t:'select',op:pa,v:x.alvo,w:1},{k:'q',l:'Quantas parcelas (as últimas)',t:'number',v:x.q,ob:1},{k:'desc',l:'Desconto (%)',t:'number',v:x.desc},{...de,l:'Pagar em'}];
  if(x.k==='cartao'){const sub=S.despesas.filter(d=>!d.cartao&&!d.fatura&&!d.calc&&d.ativo!==false).map(d=>[d.id,d.nome+(d.tipo==='Mensal'?' (mensal)':'')]);
    c=[{k:'cartao',l:'Cartão',t:'select',op:S.cartoes.map(q=>[q.id,q.nome]),v:x.cartao,w:1},{k:'sub',l:'Paga no cartão uma despesa que já existe?',t:'select',op:[['','Não, é uma compra nova'],...sub],v:x.sub||'',w:1},{k:'v',l:'Valor total',t:'money',v:x.v,ob:1},{k:'n',l:'Parcelas no cartão',t:'number',v:x.n,ob:1},{...de,l:'Mês da compra'},
      {k:'modo',l:'Como a parcela entra na fatura',t:'select',w:1,v:x.modo,op:[['livre','Dentro da fatura (fica em vermelho se passar do teto)'],['soma','Além da fatura (a parcela fica por fora do teto)']]},{k:'lim',l:'Limite total que quero testar (vazio = o app calcula o necessário)',t:'money',v:x.lim,w:1}]}
  const o=await form('Editar efeito',c);if(!o)return;
  mut('Simulação alterada: '+s.nome,()=>{const y=s.ef[i];for(const k in o)y[k]=o[k]===''?null:o[k];if(y.k==='novaD'||y.k==='novaR'){if(!y.nome)delete y.nome}if(y.k==='cartao'){y.n=Math.max(1,+y.n||1);if(!(y.lim>0))y.lim=null;if(!y.sub)y.sub=null}});editaSim(sid)}
async function novaSim(k,sid){
  const m=add(mesReal(S),1),aD=S.despesas.filter(d=>!d.fatura&&!d.calc).map(d=>[d.id,d.nome]),aE=S.entradas.map(d=>[d.id,'Receita: '+d.nome]),pa=S.despesas.filter(d=>['Parcelada','Anual'].includes(d.tipo)&&!d.cartao).map(d=>[d.id,d.nome]);
  if(!k){const z=await form('Adicionar efeito',[{k:'k',l:'O que muda',t:'select',w:1,op:[['mens','Nova despesa'],['aum','Alterar uma receita ou despesa'],['trab','Nova receita'],['fimpj','Encerrar uma receita ou despesa'],['ant','Antecipar parcelas'],['cart','Compra no cartão']]}],'Continuar');if(!z)return;k=z.k}
  const nm=n=>sid?[]:[{k:'nome',l:'Nome da simulação',v:n,ob:1,w:1}],de={k:'de',l:'A partir de',t:'month',v:m,ob:1},v=(l,d)=>({k:'v',l,t:'money',v:d,ob:1});let o,ef=[];
  if(k==='comp'){o=await form('Compra parcelada',[...nm('Notebook'),v('Valor total'),{k:'n',l:'Parcelas',t:'number',v:10,ob:1},de]);if(o)ef=[{k:'novaD',v:o.v/Math.max(1,o.n),n:Math.max(1,o.n),de:o.de}]}
  if(k==='mens'){o=await form('Nova despesa',[...nm('Nova despesa mensal'),v('Valor por mês'),{k:'n',l:'Por quantos meses? (vazio = sem fim)',t:'number',v:''},de]);if(o)ef=[{k:'novaD',v:o.v,n:o.n,de:o.de}]}
  if(k==='carro'){const c=S.despesas.find(d=>norm(d.nome).includes('financiamento do carro'));o=await form('Trocar de carro',[...nm('Trocar de carro'),{k:'alvo',l:'Financiamento que termina',t:'select',op:pa,v:c&&c.id,w:1},v('Nova parcela'),{k:'n',l:'Parcelas',t:'number',v:60,ob:1},{k:'ent',l:'Entrada a pagar (opcional)',t:'money'},de]);if(o)ef=[{k:'fim',alvo:o.alvo,de:o.de},{k:'novaD',nome:'Novo financiamento',v:o.v,n:o.n,de:o.de},...(o.ent?[{k:'novaD',nome:'Entrada do carro',v:o.ent,n:1,de:o.de}]:[])]}
  if(k==='aum'){o=await form('Alterar valor',[...nm('Aumento'),{k:'alvo',l:'O que muda',t:'select',op:[...aE,...aD],w:1},v('Novo valor mensal'),de]);if(o)ef=[{k:'muda',alvo:o.alvo,v:o.v,de:o.de}]}
  if(k==='trab'){o=await form('Nova receita',[...nm('Segundo trabalho'),v('Valor por mês'),{k:'n',l:'Por quantos meses? (vazio = sem fim)',t:'number',v:''},de,{k:'trib',l:'Receita da PJ (paga imposto)',t:'check',v:true,w:1}]);if(o)ef=[{k:'novaR',v:o.v,n:o.n,de:o.de,trib:o.trib}]}
  if(k==='fimpj'){o=await form('Encerrar',[...nm('Encerrar contrato PJ'),{k:'alvo',l:'O que termina',t:'select',op:[...aE,...aD],w:1},{...de,l:'Primeiro mês sem'}]);if(o)ef=[{k:'fim',alvo:o.alvo,de:o.de}]}
  if(k==='ant'){o=await form('Antecipar parcelas',[...nm('Antecipar parcelas'),{k:'alvo',l:'Qual parcelamento',t:'select',op:pa,w:1},{k:'q',l:'Quantas parcelas (as últimas)',t:'number',v:6,ob:1},{k:'desc',l:'Desconto (%)',t:'number',v:0},{...de,l:'Pagar em'}]);if(o)ef=[{k:'antecipa',alvo:o.alvo,q:o.q,desc:o.desc||0,de:o.de}]}
  if(k==='cart'){const ca=S.cartoes,ci=ca.find(c=>c.id==='inter')||ca[0],sub=S.despesas.filter(d=>!d.cartao&&!d.fatura&&!d.calc&&d.ativo!==false).map(d=>[d.id,d.nome+(d.tipo==='Mensal'?' (mensal)':'')]);
    o=await form('Compra no cartão',[...nm('IPVA no cartão'),{k:'cartao',l:'Cartão',t:'select',op:ca.map(c=>[c.id,c.nome]),v:ci&&ci.id,w:1},{k:'sub',l:'Paga no cartão uma despesa que já existe? (ex.: IPVA)',t:'select',op:[['','Não, é uma compra nova'],...sub],w:1},{k:'v',l:'Valor total (vazio = o que falta da despesa escolhida; mensal: valor × parcelas)',t:'money'},{k:'n',l:'Parcelas no cartão',t:'number',v:6,ob:1},{...de,l:'Mês da compra'},
      {k:'modo',l:'Como a parcela entra na fatura',t:'select',w:1,v:'livre',op:[['livre','Dentro da fatura (fica em vermelho se passar do teto)'],['soma','Além da fatura (a parcela fica por fora do teto)']]},{k:'lim',l:'Limite total que quero testar (vazio = o app calcula o necessário)',t:'money',w:1}],'Simular','<p class="mut" style="margin-bottom:12px">Deixe o limite vazio e o aplicativo mostra quanto de limite total você precisa pedir ao banco para a compra caber.</p>');
    if(o){if(!(o.v>0)&&o.sub){const d=S.despesas.find(q=>q.id===o.sub);o.v=soma(subMeses(d,o.de,o.n),m=>vig(d.vals,m))}if(!(o.v>0))return aviso('Informe o valor total ou escolha a despesa que vai para o cartão.');
      ef=[{k:'cartao',cartao:o.cartao,sub:o.sub||null,v:o.v,n:Math.max(1,o.n),de:o.de,modo:o.modo,lim:o.lim||null,acima:o.acima||null}]}}
  if(!o)return;
  mut(sid?'Efeito adicionado à simulação':'Simulação criada: '+o.nome,()=>{if(sid)S.simulacoes.find(x=>x.id===sid).ef.push(...ef);else S.simulacoes.push({id:uid(),nome:o.nome,ativa:true,ef})});
}

const A={
  fgav,menu:()=>$('nav').classList.toggle('ab'),ir:v=>{if(SR&&['simulador','dados'].includes(v))saiSim();if(ui.m<S.config.inicio)ui.m=S.config.inicio;ui.tela=v;fgav();$('nav').classList.remove('ab');render()},mes:v=>{ui.m=v;render()},ver,ctab:v=>{ui.cart=v;render()},ctabir:v=>{ui.cart=v;A.ir('cartoes')},
  tema:()=>{S.config.tema=S.config.tema==='escuro'?'claro':'escuro';salvar();render()},ret:()=>{S.config.ret=!S.config.ret;salvar();render()},
  abre:v=>{ui.ab[v]=!ui.ab[v];render()},desfaz:voltar,
  quita:v=>{const[q,m,id]=v.split('|');id==='acerto'?recAcerto(m):quitar(q,m,id)},
  recedit:v=>{const[m,i]=v.split('|');recAcerto(m,+i)},
  rdel:v=>{const[q,m,id,i]=v.split('|');if(!aberto(m))return;mut('Baixa removida ('+mc(m)+')',()=>{destino(q,m,id).splice(+i,1)});fgav()},
  dnova:()=>editaDesp(),enova:()=>editaEnt(),dmenu:v=>menuLanc('d',v),emenu:v=>menuLanc('e',v),
  medit:v=>{const[q,id]=v.split('|');fgav();q==='d'?editaDesp(id):editaEnt(id)},
  async mpag(v){const[q,id]=v.split('|'),m=ui.m,x=linha(q,m,id);if(!aberto(m))return;fgav();const o=await form((q==='d'?'Pagamento: ':'Recebimento: ')+x.nome,[{k:'v',l:'Valor',t:'money',v:x.pend,ob:1},{k:'data',l:'Data',t:'date',v:isoHoje(),ob:1},{k:'conta',l:'Conta',t:'select',v:contaLanc(q,id),op:S.contas.map(c=>[c.id,c.nome])},{k:'quit',l:'Encerrar o mês mesmo se o valor for menor',t:'check',w:1}]);if(!o)return;
    mut(`${q==='d'?'Pago':'Recebido'}: ${x.nome} (${mc(m)}), ${rs(o.v)}`,()=>{destino(q,m,id).push({v:o.v,data:o.data,ts:Date.now(),conta:o.conta});if(o.quit)(q==='d'?cel(m,'d',id):cel(m,'e',id)).quitado=true})},
  mna:v=>{const[q,id]=v.split('|'),m=ui.m;if(!aberto(m))return;fgav();mut('Aplicação no mês alterada: '+(D(id)||E_(id)).nome+' ('+mc(m)+')',()=>{const r=cel(m,q,id);r.na=!r.na})},
  mprev:v=>{const[q,id]=v.split('|'),m=ui.m;if(!aberto(m))return;fgav();mut('Valor previsto restabelecido: '+(D(id)||E_(id)).nome,()=>{const r=cel(m,q,id);delete r.atual;delete r.quitado})},
  async mobs(v){const[q,id]=v.split('|'),m=ui.m,r=((S.meses[m]||{})[q]||{})[id]||{};fgav();const o=await form('Anotação de '+mc(m),[{k:'obs',l:'Observação',t:'area',v:r.obs,w:1}]);if(o)mut('Anotação salva',()=>{cel(m,q,id).obs=o.obs})},
  async msusp(v){const[q,id]=v.split('|'),x=q==='d'?D(id):E_(id);fgav();if(x.pausaDe)return mut('Suspensão retirada: '+x.nome,()=>{delete x.pausaDe;delete x.pausaAte});const o=await form('Suspender '+x.nome,[{k:'de',l:'De',t:'month',v:ui.m,ob:1},{k:'ate',l:'Até',t:'month',v:ui.m,ob:1}]);if(o)mut(`Suspensa: ${x.nome}, ${mc(o.de)} a ${mc(o.ate)}`,()=>{x.pausaDe=o.de;x.pausaAte=o.ate})},
  mprorr:v=>{const x=D(v.split('|')[1]),m=ui.m;if(!aberto(m))return;fgav();mut(`Prorrogada: ${x.nome}, parcela de ${mc(m)} vai para o final`,()=>{(x.adiadas??=[]).push(m)})},
  async mant(v){const x=D(v.split('|')[1]),ms=mesesRestantes(x,add(ui.m,1));fgav();if(!ms.length)return aviso('Não há parcelas futuras para antecipar.');const o=await form('Antecipar '+x.nome,[{k:'q',l:`Quantas das ${ms.length} parcelas seguintes`,t:'number',v:ms.length,ob:1},{k:'tot',l:'Valor total a pagar, se tiver desconto',t:'money'}],'Antecipar',`<p class="mut" style="margin-bottom:12px">O pagamento entra em ${mc(ui.m)} e as últimas parcelas deixam de ser cobradas.</p>`);if(!o||!(o.q>0))return;
    mut(`Antecipadas ${Math.min(o.q,ms.length)} parcelas: ${x.nome}`,()=>{const pg=ui.m,id=uid(),ult=ms.slice(-o.q),val=o.tot??soma(ult,m=>vig(x.vals,m));x.pular=[...(x.pular||[]),...ult];S.despesas.push({id,nome:`Antecipação — ${x.nome} (${ult.length}x)`,cat:x.cat,tipo:'Única',vals:[{de:pg,v:val}],ini:pg,dia:x.dia,ativo:true,cartao:x.cartao||null,forma:x.forma,obs:''})})},
  async mfim(v){const[q,id]=v.split('|'),x=q==='d'?D(id):E_(id);fgav();const o=await form('Encerrar '+x.nome,[{k:'fim',l:'Último mês que conta',t:'month',v:x.fim||ui.m,ob:1}],'Encerrar');if(o)mut(`Encerrada: ${x.nome}, último mês ${mc(o.fim)}`,()=>{x.fim=o.fim})},
  mativ:v=>{const[q,id]=v.split('|'),x=q==='d'?D(id):E_(id);fgav();mut((x.ativo===false?'Reativada: ':'Inativada: ')+x.nome,()=>{if(x.ativo===false){x.ativo=true;delete x.inativoDe}else{x.ativo=false;x.inativoDe=ui.m}})},
  mdel:v=>{const[q,id]=v.split('|'),L=q==='d'?'despesas':'entradas',x=S[L].find(z=>z.id===id);fgav();mut('Excluída: '+x.nome,()=>{lixo(q==='d'?'despesa':'receita',x.nome,L,x);S[L]=S[L].filter(z=>z!==x)})},
  lrest:v=>{const x=S.lixeira[+v];mut('Restaurado: '+x.nome,()=>{(x.tipo==='itens'?S.acerto.itens:S[x.tipo]).push(x.obj);S.lixeira.splice(+v,1)})},
  async cats(){const o=await form('Categorias',[{k:'t',l:'Uma por linha',t:'area',v:S.categorias.join('\n'),w:1}]);if(o){const n=o.t.split('\n').map(x=>x.trim()).filter(Boolean);mut('Categorias atualizadas',()=>{const uso=S.despesas.map(d=>d.cat);S.categorias=[...new Set([...n,...uso])]})}},
  async fechar(){const m=ui.m,t=totais(S,m),pe=t.aPagar+t.aReceber;const o=await confirma('Fechar '+mc(m),`Os valores deste mês ficam congelados e não mudam mais quando você alterar cadastros.${pe>EPS?` Ainda há ${rs(t.aPagar)} a pagar e ${rs(t.aReceber)} a receber, que continuam aparecendo como atrasados.`:''}`,'Fechar mês');if(o)mut('Competência '+mc(m)+' fechada',()=>{(S.meses[m]??={}).fechado={ts:Date.now(),d:linhasD(S,m),e:linhasE(S,m)}})},
  reabrir(){mut('Competência '+mc(ui.m)+' reaberta',()=>{delete S.meses[ui.m].fechado})},
  async baixa(){const H=mesReal(S),h=isoHoje(),L=[];for(let m=S.config.inicio;m<=H;m=add(m,1)){for(const q of['d','e'])for(const x of(q==='d'?linhasD:linhasE)(S,m))if(x.pend>EPS&&!fech(m)&&m+'-'+p2(x.dia||28)<h)L.push({q,m,x})}
    const o=await form('Dar baixa no que já aconteceu',L.map((l,i)=>({k:'i'+i,l:`${l.q==='d'?'Pago':'Recebido'} em ${dt(l.m+'-'+p2(l.x.dia)).slice(0,5)}: ${l.x.nome}, ${rs(l.x.pend)}`,t:'check',v:true,w:1})),'Dar baixa','<p class="mut" style="margin-bottom:12px">Desmarque o que ainda não foi pago ou recebido. A data usada é a do vencimento; se for anterior ao saldo que você informou, o saldo não muda.</p>');
    if(o)mut('Baixa em lote',()=>{const t0=Date.now();L.forEach((l,i)=>{if(o['i'+i])destino(l.q,l.m,l.x.id).push({v:l.x.pend,data:l.m+'-'+p2(l.x.dia),ts:t0,conta:S.contas[0]&&S.contas[0].id})})})},
  async saldo(v){const c=S.contas.find(x=>x.id===v),o=await form('Saldo da '+c.nome,[{k:'v',l:'Saldo que aparece no banco agora',t:'money',v:c.saldo==null?null:saldo(S).det.find(x=>x.c===c).v,ob:1,w:1}]);if(o){fgav();mut(`Saldo da ${c.nome}: ${rs(o.v)}`,()=>{c.saldo=o.v;c.data=isoHoje();c.ts=Date.now()})}},
  async conta(){const o=await form('Nova conta',[{k:'nome',l:'Nome',ob:1},{k:'v',l:'Saldo atual',t:'money',ob:1}]);if(o)mut('Conta criada: '+o.nome,()=>{S.contas.push({id:uid(),nome:o.nome,saldo:o.v,data:isoHoje(),ts:Date.now()})})},
  contadel:v=>{const c=S.contas.find(x=>x.id===v);mut('Conta excluída: '+c.nome,()=>{lixo('conta',c.nome,'contas',c);S.contas=S.contas.filter(x=>x!==c)})},
  async imp(){const i=S.imposto,o=await form('Imposto da PJ',[{k:'simples',l:'Simples (%)',t:'money',v:i.simples,ob:1},{k:'prolabore',l:'Pró-labore (% do faturamento)',t:'money',v:i.prolabore,ob:1},{k:'inss',l:'INSS (% do pró-labore)',t:'money',v:i.inss,ob:1},{k:'b',l:'Base de cálculo',t:'select',v:i.mesAnterior?'a':'m',op:[['a','Faturamento do mês anterior'],['m','Faturamento do próprio mês']]}]);if(o)mut('Cálculo do imposto alterado',()=>{S.imposto={simples:o.simples,prolabore:o.prolabore,inss:o.inss,mesAnterior:o.b==='a'}})},
  anovo:g=>itemAcerto(null,g),amenu:v=>itemAcerto(v),
  wpp(){const m=ui.m,a=acerto(S,m),f=g=>a.itens.filter(i=>i.grupo===g&&i.valor>0),n=v=>'R$ '+num(v);
    const t=nmx`*Acerto mensal §F§: ${ml(m)}*\n\n*Despesas*\n${[...f('gasto'),...f('direto')].map(i=>`• ${i.nome}${i.desc?' ('+i.desc.replace(/\.$/,'')+')':''}: ${n(i.valor)}${i.p!==100?` (${String(i.p).replace('.',',')}% = ${n(i.parte)})`:''}`).join('\n')}\n*Sua parte: ${n(a.bruto)}*\n\n*Deduções*\n${f('ded').map(i=>`• ${i.nome}: ${n(i.valor)} (${String(i.p).replace('.',',')}% = ${n(i.parte)})`).join('\n')}\n*Total das deduções: ${n(a.ded)}*\n\n*Valor a transferir: ${n(a.liq)}*\nVencimento: ${dt(a.limite)}${a.rec?`\nRecebido: ${n(a.rec)}\nSaldo pendente: ${n(a.pend)}`:''}`;
    gaveta('Resumo para WhatsApp',`<textarea class="ent" style="width:100%" rows="22" id="wt" aria-label="Texto do resumo">${esc(t)}</textarea><div class="rod">${bt('Copiar texto','wcopia','','p')}<a class="bt" style="text-decoration:none;color:inherit" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(t)}">Abrir no WhatsApp</a></div>`)},
  async wcopia(){const t=$('#wt');try{await navigator.clipboard.writeText(t.value)}catch(e){t.select();document.execCommand('copy')}aviso('Texto copiado.')},
  compra,gedit:compra,gdel:v=>{const g=S.compras.find(x=>x.id===v);mut('Gasto excluído: '+g.desc,()=>{lixo('gasto no cartão',g.desc,'compras',g);S.compras=S.compras.filter(x=>x!==g)})},
  pnova:v=>previsao(v),
  cabe,parnova:v=>parcela(v),
  csobra:v=>{const p=S.previsoes.find(x=>x.id===v),m=ui.m;mut(`Alimentação em ${mc(m)}: toda a sobra`,()=>{(p.aj??={})[m]={...(p.aj[m]||{}),max:0}})},
  cmax200:v=>{const p=S.previsoes.find(x=>x.id===v),m=ui.m;mut(`Alimentação em ${mc(m)}: até R$ 200,00 a cada 7 dias`,()=>{(p.aj??={})[m]={...(p.aj[m]||{}),max:200};if(+p.max===200&&Object.keys(p.aj[m]).length===1)delete p.aj[m]})},
  tetoap:v=>{const[id,m,val]=v.split('|'),c=S.cartoes.find(x=>x.id===id);mut(`Teto do ${c.nome} em ${mc(m)}: ${rs(+val)}`,()=>{(c.tetos??={})[m]=+val})},
  tetovolta:v=>{const[id,m]=v.split('|'),c=S.cartoes.find(x=>x.id===id);mut(`Teto do ${c.nome} em ${mc(m)}: padrão`,()=>{delete c.tetos[m]})},
  pmenu(v){const p=S.previsoes.find(x=>x.id===v),aj=p.aj&&p.aj[ui.m],dv=`data-v="${v}"`;gaveta(p.nome,`<p class="mut">${p.mes?'Só em '+mc(p.mes):`Todo mês desde ${mc(p.ini)}${p.fim?' até '+mc(p.fim):''}`}</p><div class="lin" style="margin-top:14px">${bt('Editar ou trocar de cartão','pedit',dv)}${aj?bt('Voltar ao automático neste mês','pauto',dv):''}${p.mes?'':bt('Pular '+mc(ui.m),'ppula',dv)}${p.mes?'':bt(`Encerrar antes de ${mc(ui.m)}`,'pfim',dv)}${bt('Excluir','pdel',dv,'x')}</div>${Object.entries(p.aj||{}).filter(([,x])=>x.na).map(([m])=>`<p class="pq" style="margin-top:10px">Pulada em ${mc(m)}</p>`).join('')}`)},
  pauto:v=>{const p=S.previsoes.find(x=>x.id===v);fgav();mut(`${p.nome}: valor automático em ${mc(ui.m)}`,()=>{delete p.aj[ui.m]})},
  ppula:v=>{const p=S.previsoes.find(x=>x.id===v);fgav();mut(`${p.nome}: sem gasto em ${mc(ui.m)}`,()=>{(p.aj??={})[ui.m]={na:true}})},
  pfim:v=>{const p=S.previsoes.find(x=>x.id===v);fgav();mut(`${p.nome}: último mês ${mc(add(ui.m,-1))}`,()=>{p.fim=add(ui.m,-1)})},
  pedit:v=>{fgav();previsao(null,v)},pdel:v=>{const p=S.previsoes.find(x=>x.id===v);fgav();mut('Previsão excluída: '+p.nome,()=>{lixo('previsão de cartão',p.nome,'previsoes',p);S.previsoes=S.previsoes.filter(x=>x!==p)})},
  async predis(v){const L=cartao(S,S.cartoes.find(c=>c.id===v),ui.m).linhas.filter(l=>!l.sobra),op=L.map(l=>[l.id,`${l.nome} (restam ${rs(l.resta)})`]);if(L.length<2)return aviso('Cadastre ao menos duas previsões de valor definido.');const o=await form('Redistribuir valores',[{k:'de',l:'Tirar de',t:'select',op},{k:'pa',l:'Colocar em',t:'select',op,v:op[1][0]},{k:'v',l:'Valor',t:'money',ob:1}],'Salvar',`<p class="mut" style="margin-bottom:12px">Vale só para ${mc(ui.m)}. A alimentação já se ajusta sozinha.</p>`);if(!o||o.de===o.pa)return;const x=L.find(l=>l.id===o.de),y=L.find(l=>l.id===o.pa);if(o.v>x.prev+EPS)return aviso(`${x.nome} tem só ${rs(x.prev)} previstos.`);
    mut(`Redistribuído ${rs(o.v)} de ${x.nome} para ${y.nome}`,()=>{fixaMes(o.de,x.prev-o.v);fixaMes(o.pa,y.prev+o.v)})},
  async limite(v){const c=S.cartoes.find(x=>x.id===v),d=dispCartao(S,c),o=await form('Limite disponível do '+c.nome,[{k:'v',l:'Limite disponível que o banco mostra agora',t:'money',ob:1,w:1},{k:'aj',l:'Se o banco mostrar menos que o calculado, lançar a diferença como gasto não identificado',t:'check',w:1}],'Atualizar',`<p class="mut" style="margin-bottom:12px">Pelos seus lançamentos, deveria estar em <b>${rs(d.atual)}</b>.</p>`);if(!o)return;const dif=d.atual-o.v;
    mut(`Limite do ${c.nome}: ${rs(o.v)}${Math.abs(dif)<EPS?', igual ao calculado':`, ${rs(Math.abs(dif))} ${dif>0?'a menos':'a mais'} que o calculado`}`,()=>{c.disp=o.v;c.dispData=isoHoje();c.dispTs=Date.now();for(const g of S.compras)if(g.cartao===c.id)g.refletida=true;if(o.aj&&dif>EPS)S.compras.push({id:uid(),cartao:c.id,desc:'Gasto não identificado (conciliação)',v:dif,data:isoHoje(),prev:null,n:1,refletida:true})})},
  async csim(v){const c=S.cartoes.find(x=>x.id===v),o=await form('Simular limite do '+c.nome,[{k:'mais',l:'Aumentar o limite do banco em',t:'money',w:1},{k:'tsoma',l:'Somar o aumento também ao teto da fatura deste mês',t:'check',v:true,w:1},{k:'pg',l:'Pagar a fatura antes, no valor de',t:'money'},{k:'red',l:'Perder limite temporário de',t:'money',v:null}],'Simular');if(!o)return;const H=ui.tela==='cartoes'&&ui.m>=mesCart(S)?ui.m:mesCart(S),a=cartao(S,c,H),S2=JSON.parse(JSON.stringify(S)),c2=S2.cartoes.find(x=>x.id===c.id),nt=a.teto+(o.tsoma&&o.mais>0?o.mais:0);if(nt!==a.teto)(c2.tetos??={})[H]=nt;const b=cartao(S2,c2,H,(o.mais||0)+(o.pg||0)-(o.red||0)),f=k=>k.falta>EPS?`<span class="neg">faltam ${rs(k.falta)}</span>`:`livre ${rs(k.livre)}`;
    gaveta('Simulação de limite',`<table><thead><tr><th></th><th class="n">Hoje</th><th class="n">Simulado</th></tr></thead><tbody>${c.limite?`<tr><td>Limite total do cartão</td><td class="n">${rs(+c.limite)}</td><td class="n"><b>${rs(+c.limite+(o.mais||0))}</b></td></tr>`:''}<tr><td>Teto da fatura</td><td class="n">${rs(a.teto)}</td><td class="n">${rs(b.teto)}</td></tr><tr><td>Limite livre no banco</td><td class="n">${a.cur?rs(a.d.atual):'—'}</td><td class="n">${a.cur?rs(a.d.atual+(o.mais||0)+(o.pg||0)-(o.red||0)):'—'}</td></tr><tr><td>Pode gastar no período</td><td class="n">${rs(a.base)}</td><td class="n">${rs(b.base)}</td></tr><tr><td>O que limita</td><td class="n">${a.preso==='limite'?'limite do banco':'teto da fatura'}</td><td class="n">${b.preso==='limite'?'limite do banco':'teto da fatura'}</td></tr><tr><td>Ainda previsto</td><td class="n">${rs(a.resta)}</td><td class="n">${rs(b.resta)}</td></tr>${a.comida?`<tr><td>Alimentação a cada 7 dias</td><td class="n">${rs(a.comida.porSemana)}</td><td class="n">${rs(b.comida.porSemana)}</td></tr>`:''}<tr class="tt"><td>Resultado</td><td class="n">${f(a)}</td><td class="n">${f(b)}</td></tr></tbody></table><p class="mut pq" style="margin-top:10px">Nada foi alterado nos seus dados.</p>${o.mais>0?`<div class="av" style="margin-top:12px"><span>Se pedir mais ${rs(o.mais)} ao banco, o limite total do ${esc(c.nome)} passa de ${rs(+c.limite||0)} para <b>${rs((+c.limite||0)+o.mais)}</b>, e o limite livre de hoje para <b>${rs((a.cur?a.d.atual:0)+o.mais)}</b>.${nt!==a.teto?` O teto da fatura de ${mc(H)} vai para <b>${rs(nt)}</b>; isso aumenta a fatura que você paga em ${mc(add(H,1))}.`:''}</span></div><p style="margin-top:10px">${bt('O banco aumentou: aplicar '+rs((+c.limite||0)+o.mais)+(nt!==a.teto?' e teto '+rs(nt):''),'climmais',`data-v="${c.id}|${o.mais}|${nt!==a.teto?H+':'+nt:''}"`,'p')}</p>`:''}`)},
  climmais:v=>{const[id,x,tt]=v.split('|'),c=S.cartoes.find(z=>z.id===id),d=+x;if(!c||!(d>0))return;fgav();const[tm,tv]=(tt||'').split(':');mut(`Limite total do ${c.nome}: ${rs((+c.limite||0)+d)} (mais ${rs(d)})${tm?`, teto de ${mc(tm)}: ${rs(+tv)}`:''}`,()=>{c.limite=(+c.limite||0)+d;if(c.disp!=null){c.disp=+c.disp+d}if(tm)(c.tetos??={})[tm]=+tv})},
  async cedit(v){const c=S.cartoes.find(x=>x.id===v),o=await form('Cartão '+c.nome,[{k:'nome',l:'Nome',v:c.nome,ob:1},{k:'limite',l:'Limite total contratado',t:'money',v:c.limite},{k:'temp',l:'Limite temporário',t:'money',v:c.temp},{k:'limMax',l:'Limite máximo que posso pedir ao banco',t:'money',v:limMax(c)},{k:'teto',l:'Máximo por fatura',t:'money',v:c.teto,ob:1,aj:`Vale de ${mc(ui.m)} em diante.`},{k:'tetoMin',l:'Teto mínimo por fatura (para sugestões)',t:'money',v:c.tetoMin||2000},{k:'fecha',l:'Dia de fechamento (0 = último dia)',t:'number',v:c.fecha,ob:1},{k:'vence',l:'Dia de vencimento',t:'number',v:c.vence,ob:1},{k:'paga',l:'Dia em que eu pago a fatura (se for antes do vencimento)',t:'number',v:c.paga??c.vence},{k:'modoFat',l:'Na projeção, usar',t:'select',w:1,v:c.modoFat,op:[['teto','O teto, ou o lançado quando passar dele'],['calc','O lançado mais o previsto']]}]);if(!o)return;
    mut('Cartão configurado: '+o.nome,()=>{Object.assign(c,o,{temp:o.temp||0});const d=S.despesas.find(x=>x.fatura===c.id);if(d){d.dia=o.vence;if(Math.abs(vig(d.vals,ui.m)-o.teto)>=EPS)d.vals=setVig(d.vals,ui.m,o.teto)}})},
  async cnovo(){const o=await form('Novo cartão',[{k:'nome',l:'Nome',ob:1},{k:'limite',l:'Limite total',t:'money'},{k:'disp',l:'Limite disponível agora',t:'money',ob:1},{k:'teto',l:'Teto planejado por fatura',t:'money',ob:1},{k:'fecha',l:'Dia de fechamento (0 = último dia)',t:'number',v:0},{k:'vence',l:'Dia de vencimento',t:'number',v:10,ob:1}]);if(o)mut('Cartão criado: '+o.nome,()=>{const id=uid();S.cartoes.push({id,nome:o.nome,limite:o.limite,temp:0,disp:o.disp,dispData:isoHoje(),dispTs:Date.now(),fecha:o.fecha||0,vence:o.vence,teto:o.teto,modoFat:'teto'});S.despesas.push({id:uid(),cat:'Cartões',nome:'Fatura '+o.nome,tipo:'Mensal',vals:[{de:ui.m,v:o.teto}],ini:add(mesReal(S),1),dia:o.vence,ativo:true,forma:'Conta',fatura:id,obs:''})})},
  snova:v=>novaSim(v),smais:v=>novaSim(null,v),sdel:v=>{const x=S.simulacoes.find(z=>z.id===v);mut('Simulação excluída: '+x.nome,()=>{lixo('simulação',x.nome,'simulacoes',x);S.simulacoes=S.simulacoes.filter(z=>z!==x)})},
  imes:v=>{const H=mesReal(S),c=ui.mi||H;ui.mi=+v===0?null:add(c,+v);if(ui.mi&&ui.mi<S.config.inicio)ui.mi=S.config.inicio;if(ui.mi)ui.m=ui.mi;else ui.m=H;render();scrollTo(0,0)},
  sver:v=>{fgav();entraSim(v)},ssai:()=>{const v=ui.tela;saiSim();ui.tela='simulador';render()},
  sedit:v=>editaSim(v),sefe:v=>{const[s,i]=v.split('|');editaEf(s,+i)},
  sefdel:v=>{const[s,i]=v.split('|'),x=S.simulacoes.find(z=>z.id===s);mut('Efeito removido de '+x.nome,()=>{x.ef.splice(+i,1)});editaSim(s)},
  async sren(v){const x=S.simulacoes.find(z=>z.id===v),o=await form('Renomear simulação',[{k:'nome',l:'Nome',v:x.nome,ob:1,w:1}]);if(o)mut('Simulação renomeada: '+o.nome,()=>{x.nome=o.nome});editaSim(v)},
  async sof(v){const x=S.simulacoes.find(z=>z.id===v);if(!await confirma('Tornar oficial','Os lançamentos desta simulação passam a fazer parte das suas despesas e receitas.','Tornar oficial'))return;mut('Simulação virou dado oficial: '+x.nome,()=>{S=Object.assign(S,simular(S,[x]));for(const L of[S.despesas,S.entradas])for(const d of L)if(String(d.id).startsWith('sim')){d.id=uid();d.nome=d.nome.replace('[Simulação] ','');if(d.cat==='Simulação')d.cat='Outros'}S.simulacoes=S.simulacoes.filter(z=>z.id!==v)})},
  async backup(){const ok=await gravarArq(JSONB(),`JA_copia_de_seguranca_${isoHoje()}.json`,{description:'Cópia de segurança',accept:{'application/json':['.json']}});if(ok){S.config.ultimoBackup=Date.now();salvar();render();aviso('Cópia de segurança salva.')}},
  restaura(){arquivo('',async f=>{let d;try{d=JSON.parse((await f.text()).replace(/^\uFEFF/,''));d=d.dados||d;if(d.tipo==='ja-mes')return aplicaMes(d);if(!d.despesas||!d.acerto)throw 0}catch(e){return aviso('Este arquivo não é uma cópia de segurança do aplicativo.')}
    if(await confirma('Restaurar cópia','Os dados atuais serão trocados pelos desta cópia. Dá para desfazer logo depois.','Restaurar'))mut('Cópia restaurada: '+f.name,()=>{const l=S.log;S=d;migrar(S);S.log=[...l,...(d.log||[])].slice(0,800)})})},
  async pasta(){try{const h=await showDirectoryPicker({mode:'readwrite'});await kp('pasta',h);ui.pasta=h.name;ui.pastaOk=true;await gravaPasta(true);render()}catch(e){if(e.name!=='AbortError')aviso('O navegador não permitiu usar esta pasta.')}},
  async pastaok(){const h=await kg('pasta');ui.pastaOk=h&&await h.requestPermission({mode:'readwrite'})==='granted';if(ui.pastaOk)await gravaPasta(true);render()},
  async celular(){if(await gravarArq(new Blob([htmlCom(S)],{type:'text/html'}),`JA_celular_${isoHoje()}.html`,{description:'Aplicativo',accept:{'text/html':['.html']}}))aviso('Cópia para o celular gerada.')},
  impx(){arquivo('.xlsx',importar)},imgac,entrar,sair,syncagora:()=>sem()?entrar():sincroniza(true),
  async nomes(){const n=NM(),o=await form('Nomes usados no aplicativo',[{k:'U',l:'Seu nome',v:n.U,ob:1},{k:'UF',l:'Nome completo (aparece no menu)',v:n.UF},{k:'F',l:'Nome da filha ou filho',v:n.F,ob:1},{k:'O',l:'Nome do pai (da pensão)',v:n.O,ob:1}],'Salvar','<p class="mut" style="margin-bottom:12px">Ficam só nos seus dados, não no código do aplicativo.</p>');if(o)mut('Nomes atualizados',()=>{S.config.nomes=o})},xls:exportar,pdfac,pdfmes
};
/* valor digitado vale só para o mês aberto */
function fixaMes(id,v){const p=S.previsoes.find(x=>x.id===id),n={modo:'valor',a:v,b:0,c:0,sobra:false};if(p.mes)Object.assign(p,n);else(p.aj??={})[ui.m]=n}
const htmlCom=s=>SRC.replace(/(<script id="seed"[^>]*>)[\s\S]*?(<\/script>)/,(_,a,b)=>a+JSON.stringify({...s,foto:Date.now(),log:[]}).replace(/</g,'\\u003c')+b);
function arquivo(tipo,f){aviso('Escolha o arquivo…');const i=document.createElement('input');i.type='file';if(tipo)i.accept=tipo;i.id='arq';i.style.display='none';i.onchange=()=>{if(i.files[0]){aviso('Lendo '+i.files[0].name+'…');f(i.files[0])}else aviso('Nenhum arquivo escolhido.');i.remove()};$('#arq')?.remove();document.body.append(i);i.click()}
/* cópia automática: na pasta escolhida; sem pasta, um arquivo por dia em Downloads */
let pedindo=false;
function autoCopia(){if(ui.pasta||(typeof syncOk==='function'&&syncOk()&&lsg('ja-conta')))return;const h=isoHoje();if(S.config.ultimoAuto===h)return;S.config.ultimoAuto=h;S.config.ultimoBackup=Date.now();salvar();baixar(JSONB(),`JA_copia_de_seguranca_${h}.json`);aviso('Cópia de segurança do dia salva em Downloads.')}
/* o Chrome só libera a pasta depois de um clique: o primeiro clique de cada vez que o app abre já pede */
document.addEventListener('pointerdown',async()=>{if(!ui.pasta||ui.pastaOk||pedindo)return;pedindo=true;try{const h=await kg('pasta');ui.pastaOk=h&&await h.requestPermission({mode:'readwrite'})==='granted';if(ui.pastaOk){await gravaPasta(false);render()}}catch(e){}},true);
async function gravaPasta(falar){try{const h=await kg('pasta');if(!h||await h.queryPermission({mode:'readwrite'})!=='granted')return;const a=await h.getFileHandle(`JA_copia_de_seguranca_${isoHoje()}.json`,{create:true}),w=await a.createWritable();await w.write(JSONB());await w.close();S.config.ultimoBackup=Date.now();if(falar)aviso('Cópia gravada na pasta.')}catch(e){if(falar)aviso('Não consegui gravar na pasta.')}}
const mesAc=m=>{const A=S.acerto.meses[m]??={v:{},recs:[]};if(!temV(A))A.v={...acertoVals(S,m).v};return A.v};

/* ---- edição direta ---- */
const C={
  mes:e=>{if(e.value){ui.m=e.value;render()}},hor:e=>{S.config.horizonte=+e.value;salvar();render()},horp:e=>{S.config.horizontePainel=+e.value;salvar();render()},
  fq:e=>{(ui.fd??={}).q=e.value;render()},fcat:e=>{(ui.fd??={}).cat=e.value;render()},fst:e=>{(ui.fd??={}).st=e.value;render()},
  datual:(e,id,v)=>{const d=D(id),k=d&&d.fatura&&S.cartoes.find(z=>z.id===d.fatura);if(!k)return valorMes('d',id,v);
    /* fatura: o valor vem do teto do cartão (mês das compras); mudar aqui muda o teto lá em Cartões */
    const m=ui.m,cic=add(m,-off(k));mut(`Teto da fatura do ${k.nome} (compras de ${mc(cic)}): ${rs(v)}`,()=>{(k.tetos??={})[cic]=v;const r=S.meses[m]?.d?.[id];if(r)delete r.atual})},eatual:(e,id,v)=>valorMes('e',id,v),
  dpago:(e,id,v)=>aberto(ui.m)&&setPago('d',ui.m,id,v??0),erec:(e,id,v)=>aberto(ui.m)&&setPago('e',ui.m,id,v??0),
  aval:(e,id,v)=>aberto(ui.m)&&mut(`Acerto ${mc(ui.m)}: ${S.acerto.itens.find(i=>i.id===id).nome} ${rs(v||0)}`,()=>{mesAc(ui.m)[id]=v||0}),
  async apct(e,id,v){const i=S.acerto.itens.find(i=>i.id===id),m=ui.m,at=acerto(S,m).itens.find(x=>x.id===id).p;if(v==null||Math.abs(v-at)<EPS)return render();if(!(v>=0&&v<=100)){aviso('O percentual vai de 0 a 100.');return render()}
    const o=await form(`${i.nome}: ${String(v).replace('.',',')}% do §O§`,[{k:'esc',l:'Aplicar',t:'select',w:1,v:'so',op:[['so',`só em ${mc(m)}`],['de',`de ${mc(m)} em diante`]]}]);if(!o)return render();
    mut(`Percentual de ${i.nome}: ${String(v).replace('.',',')}% ${o.esc==='so'?'só em '+mc(m):'de '+mc(m)+' em diante'}`,()=>{if(o.esc==='so')((S.acerto.meses[m]??={v:{},recs:[]}).p??={})[id]=v;else{i.pct=setVig(i.pct,m,v);for(const k in S.acerto.meses)if(k>=m&&S.acerto.meses[k].p)delete S.acerto.meses[k].p[id]}})},
  pval:(e,id,v)=>{const p=S.previsoes.find(x=>x.id===id),l=cartao(S,S.cartoes.find(c=>c.id===p.cartao),ui.m).linhas.find(x=>x.id===id);if(v!=null&&Math.abs(v-l.prev)<EPS)return render();if(v==null)return p.aj&&p.aj[ui.m]?A.pauto(id):render();mut(`Previsão de ${p.nome} em ${mc(ui.m)}: ${rs(v)}`,()=>fixaMes(id,v))},
  csaldo:(e,id,v)=>{const c=S.contas.find(x=>x.id===id);if(c)mut(`Dinheiro na ${c.nome}: ${rs(v)}`,()=>{c.saldo=v;c.data=isoHoje();c.ts=Date.now()})},
  cdisp:(e,id,v)=>{const c=S.cartoes.find(x=>x.id===id);if(c)mut(`Limite livre do ${c.nome}: ${rs(v)}`,()=>{c.disp=v;c.dispData=isoHoje();c.dispTs=Date.now();for(const g of S.compras)if(g.cartao===c.id)g.refletida=true})},
  reserva:(e,_,v)=>mut('Reserva mínima: '+rs(v||0),()=>{S.config.reserva=v||0}),inicio:e=>e.value&&mut('Início do controle: '+mc(e.value),()=>{S.config.inicio=e.value}),repac:e=>mut('Repetição do acerto '+(e.checked?'ligada':'desligada'),()=>{S.config.repetirAcerto=e.checked}),
  qimp:(e,id,v)=>{if(!v)return;const c=S.cartoes.find(x=>x.id===id),m=ui.m,data=m===isoHoje().slice(0,7)?isoHoje():m+'-01';if(!c)return;
    mut(`Imprevisto no ${c.nome}: ${rs(v)} em ${dt(data).slice(0,5)}`,()=>{S.compras.push({id:uid(),cartao:c.id,desc:'Imprevisto',v,data,prev:null,n:1,refletida:false})});const es=estouros(S,c);if(es.length)aviso(`Atenção: ${c.nome} passa do que cabe em ${es.map(k=>mc(k.m)).slice(0,4).join(', ')}.`)},
  qadd:(e,id,v)=>{if(!v)return;const p=S.previsoes.find(x=>x.id===id),c=S.cartoes.find(x=>x.id===p.cartao),m=ui.m,data=m===isoHoje().slice(0,7)?isoHoje():m+'-01';
    mut(`${p.nome}: ${rs(v)} em ${dt(data).slice(0,5)}`,()=>{S.compras.push({id:uid(),cartao:c.id,desc:p.nome,v,data,prev:p.id,n:1,refletida:false})});const es=estouros(S,c);if(es.length)aviso(`Atenção: ${c.nome} passa do que cabe em ${es.map(k=>mc(k.m)).slice(0,4).join(', ')}.`)},
  edia:(e,id,v)=>{const m=ui.m;if(!aberto(m))return;if(v!=null&&!(v>=1&&v<=31&&Number.isInteger(v))){aviso('O dia vai de 1 a 31.');return render()}const x=linha('e',m,id);if(v===x.dia)return render();
    mut(`${x.nome} (${mc(m)}): dia previsto ${v??'padrão'}`,()=>{const r=id==='acerto'?(S.acerto.meses[m]??={v:{},recs:[]}):cel(m,'e',id);if(v==null)delete r.dia;else r.dia=v})},
  edata:(e,id)=>{const m=ui.m,d=e.value;if(!aberto(m))return;const x=linha('e',m,id),L=destino('e',m,id);
    if(!d){if(!L.length)return render();return mut(`${x.nome} (${mc(m)}): recebimento apagado`,()=>{L.length=0})}
    if(L.length)return mut(`${x.nome} (${mc(m)}): recebido em ${dt(d)}`,()=>{L[L.length-1].data=d});
    mut(`Recebido: ${x.nome} (${mc(m)}), ${rs(x.pend)} em ${dt(d)}`,()=>{L.push({v:x.pend,data:d,ts:Date.now(),conta:S.contas[0]&&S.contas[0].id})})},
  teto:(e,id,v)=>{const c=S.cartoes.find(x=>x.id===id),m=ui.m,p=tetoPadrao(S,c,m);if(v==null||Math.abs(v-tetoDe(S,c,m))<EPS)return render();
    mut(`Teto do ${c.nome} em ${mc(m)}: ${rs(v)}`,()=>{c.tetos??={};if(Math.abs(v-p)<EPS)delete c.tetos[m];else c.tetos[m]=v});const k=cartao(S,c,m);if(k.falta>EPS)aviso(`Com ${rs(v)}, faltam ${rs(k.falta)} para os gastos previstos de ${mc(m)}.`);else if(k.comida&&k.comida.max&&k.comida.porSemana<k.comida.max-EPS)aviso(`Com ${rs(v)}, a alimentação cai para ${rs(k.comida.porSemana)} a cada 7 dias.`)},
  efim:(e,id)=>{const x=E_(id),v=e.value||null,u=ultima(x);if(v===u)return render();if(v&&x.ini&&v<x.ini){aviso('O último mês precisa ser depois do início, '+mc(x.ini)+'.');return render()}
    mut(v?`${x.nome}: recebe até ${mc(v)}`:`${x.nome}: sem data de fim`,()=>{if(x.tipo==='Parcelada'&&v){x.n=mi(v)-mi(x.ini)+1;x.fim=null}else{if(x.tipo==='Parcelada'){x.tipo='Mensal';x.n=null}x.fim=v}if(x.ativo===false&&(!x.inativoDe||!v||v>=x.inativoDe)){x.ativo=true;delete x.inativoDe}})},
  aobs:e=>{const m=ui.m,v=e.value.trim(),A=S.acerto.meses[m];if((A&&A.obs||'')===v)return;mut('Observação do acerto ('+mc(m)+') salva',()=>{const B=S.acerto.meses[m]??={v:{},recs:[]};if(!temV(B))B.v={...acertoVals(S,m).v};B.obs=v},true)},
  cmax:(e,id,v)=>{const p=S.previsoes.find(x=>x.id===id),m=ui.m;mut(v?`Alimentação em ${mc(m)}: até ${rs(v)} a cada 7 dias`:`Alimentação em ${mc(m)}: toda a sobra`,()=>{(p.aj??={})[m]={...(p.aj[m]||{}),max:v||0}})},
  sat:(e,id)=>{S.simulacoes.find(x=>x.id===id).ativa=e.checked;salvar();render()}
};
function valorMes(q,id,v){const m=ui.m;if(!aberto(m))return;const x=linha(q,m,id);if(v!=null&&Math.abs(v-x.atual)<EPS)return render();mut(v==null?`${x.nome} (${mc(m)}): de volta ao previsto`:`${x.nome} (${mc(m)}): ${rs(x.atual)} → ${rs(v)}`,()=>{const r=cel(m,q,id);if(v==null)delete r.atual;else r.atual=v})}
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&!b.disabled){const f=A[b.dataset.a],v=b.dataset.v;if(f){if(sincronizando()&&!['ir','menu','tema'].includes(b.dataset.a)){aviso('Sincronizando com o Drive antes…');espera().then(()=>f(v))}else f(v)}}else{if(!e.target.closest('nav'))$('nav').classList.remove('ab');if(!e.target.closest('#gav,#avs,dialog'))fgav()}});
document.addEventListener('change',e=>{const c=e.target.dataset&&e.target.dataset.c;if(!c)return;const[k,id]=c.split('|');setTimeout(()=>{if(['qimp','datual','eatual','dpago','erec','aval','apct','pval','reserva','qadd','edia','teto','cmax','csaldo','cdisp'].includes(k)){const v=ler(e.target.value.replace('%',''));if(Number.isNaN(v)||v<0){aviso('Valor inválido. Use o formato 1.234,56.');return render()}C[k](e.target,id,v)}else C[k](e.target,id)},0)});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('input.c'))e.target.blur();if(e.key==='Escape')fgav();if((e.ctrlKey||e.metaKey)&&e.key==='z'&&!/INPUT|TEXTAREA/.test(e.target.tagName)){e.preventDefault();voltar()}});

/* ---- PDF ---- */
const pdfN=v=>'R$ '+num(v).replace('−','-');
function novoPdf(t,sub){t=nmx(t);const d=new jspdf.jsPDF();d.setFillColor(62,42,32);d.rect(0,0,210,26,'F');d.setTextColor(220,184,104);d.setFont('times','bold');d.setFontSize(20);d.text('J.A',12,17);d.setTextColor(251,243,228);d.setFont('helvetica','bold');d.setFontSize(13);d.text(t,32,13);d.setFont('helvetica','normal');d.setFontSize(10);d.text(sub,32,20);d.setTextColor(40);return d}
const tab=(d,y,head,body,foot)=>{head=head.map(nmx);body=body.map(r=>r.map(nmx));foot=foot&&foot.map(nmx);d.autoTable({startY:y,head:[head],body,foot:foot?[foot]:undefined,showFoot:'lastPage',theme:'grid',styles:{fontSize:9,cellPadding:2,textColor:[51,35,26],lineColor:[226,214,195]},headStyles:{fillColor:[82,58,45],textColor:[251,243,228]},footStyles:{fillColor:[241,233,219],textColor:[51,35,26]},columnStyles:Object.fromEntries(head.slice(1).map((_,i)=>[i+1,{halign:'right'}])),didParseCell:c=>{if(c.section!=='body'&&c.column.index>0)c.cell.styles.halign='right'}});return d.lastAutoTable.finalY+8};
/* demonstrativo do acerto como imagem, para mandar no WhatsApp */
function imgAcerto(m){
  const a=acerto(S,m),W=1080,P=56,cv=document.createElement('canvas'),x=cv.getContext('2d'),n=v=>'R$ '+num(v).replace('−','-'),SER='Georgia,"Times New Roman",serif',SAN='"Segoe UI",Roboto,Arial,sans-serif';
  const quebra=(t,f,w)=>{x.font=f;const o=[];let l='';for(const p of String(t).split(' ')){const q=l?l+' '+p:p;if(x.measureText(q).width>w&&l){o.push(l);l=p}else l=q}if(l)o.push(l);return o};
  const blocos=[];const it=g=>a.itens.filter(i=>g.includes(i.grupo)&&i.valor>EPS);
  blocos.push({t:'cab',h:150});blocos.push({t:'tit',s:'Despesas da '+NM().F,h:64});
  for(const i of it(['gasto','direto'])){const d=i.desc?quebra(nmx(i.desc),'22px '+SAN,520):[];blocos.push({t:'lin',i,d,h:58+d.length*28})}
  blocos.push({t:'sub',s:'Parte do '+NM().O,v:a.bruto,h:62});
  if(it(['ded']).length){blocos.push({t:'tit',s:'Deduções',h:64});for(const i of it(['ded'])){const d=i.desc?quebra(nmx(i.desc),'22px '+SAN,520):[];blocos.push({t:'lin',i,d,neg:1,h:58+d.length*28})}blocos.push({t:'sub',s:'Total das deduções',v:-a.ded,h:62})}
  blocos.push({t:'tot',h:150});
  if(a.rec>EPS)blocos.push({t:'rec',h:40+a.recs.length*34+44});
  const ob=a.obs?quebra(nmx(a.obs),'24px '+SAN,W-2*P-40):[];if(ob.length)blocos.push({t:'obs',o:ob,h:70+ob.length*34});
  blocos.push({t:'rod',h:70});
  const H=blocos.reduce((s,b)=>s+b.h,0)+P;cv.width=W;cv.height=H;
  x.fillStyle='#f6f1e8';x.fillRect(0,0,W,H);let y=0;const dir=(t,X,Y)=>{x.textAlign='right';x.fillText(t,X,Y);x.textAlign='left'};
  for(const b of blocos){
    if(b.t==='cab'){x.fillStyle='#3e2a20';x.fillRect(0,0,W,130);x.fillStyle='#dcb868';x.font='bold 30px '+SER;x.fillText('J.A',P,56);x.fillStyle='#fbf3e4';x.font='bold 40px '+SER;x.fillText('Acerto mensal — '+NM().F,P,100);x.font='26px '+SAN;dir(ML[+m.slice(5,7)-1]+' de '+m.slice(0,4),W-P,100)}
    if(b.t==='tit'){x.fillStyle='#75614f';x.font='bold 24px '+SAN;x.fillText(b.s.toUpperCase(),P,y+44);x.fillStyle='#e2d6c3';x.fillRect(P,y+56,W-2*P,2)}
    if(b.t==='lin'){const i=b.i;x.fillStyle='#33231a';x.font='28px '+SAN;x.fillText(nmx(i.nome),P,y+38);x.font='bold 28px '+SAN;dir((b.neg?'- ':'')+n(i.parte),W-P,y+38);x.fillStyle='#75614f';x.font='22px '+SAN;dir(n(i.valor)+' × '+String(+i.p.toFixed(2)).replace('.',',')+'%',W-P-190,y+38);b.d.forEach((l,k)=>x.fillText(l,P,y+68+k*28));x.fillStyle='#ece3d4';x.fillRect(P,y+b.h-2,W-2*P,1)}
    if(b.t==='sub'){x.fillStyle='#f1e9db';x.fillRect(P,y+8,W-2*P,46);x.fillStyle='#33231a';x.font='bold 26px '+SAN;x.fillText(b.s,P+16,y+40);dir((b.v<0?'- ':'')+n(Math.abs(b.v)),W-P-16,y+40)}
    if(b.t==='tot'){x.fillStyle='#2c5a44';x.fillRect(P,y+20,W-2*P,112);x.fillStyle='#e2ece3';x.font='26px '+SAN;x.fillText('Valor a transferir',P+28,y+62);x.font='22px '+SAN;x.fillText('Vencimento '+dt(a.limite),P+28,y+100);x.fillStyle='#fff';x.font='bold 54px '+SER;dir(n(a.liq),W-P-28,y+96)}
    if(b.t==='rec'){x.fillStyle='#33231a';x.font='24px '+SAN;let yy=y+36;for(const r of a.recs){x.fillText('Recebido em '+dt(r.data)+(r.obs?' — '+r.obs:''),P,yy);dir(n(r.v),W-P,yy);yy+=34}x.font='bold 24px '+SAN;x.fillStyle=a.pend>EPS?'#a33a2a':'#2c5a44';x.fillText(a.pend>EPS?'Saldo pendente':a.excedente>EPS?'Pago a mais':'Quitado',P,yy+6);dir(n(a.pend>EPS?a.pend:a.excedente),W-P,yy+6)}
    if(b.t==='obs'){x.fillStyle='#fffdf8';x.strokeStyle='#e2d6c3';x.lineWidth=2;x.beginPath();x.roundRect(P,y+10,W-2*P,b.h-20,14);x.fill();x.stroke();x.fillStyle='#75614f';x.font='bold 22px '+SAN;x.fillText('Observações',P+20,y+44);x.fillStyle='#33231a';x.font='24px '+SAN;b.o.forEach((l,k)=>x.fillText(l,P+20,y+80+k*34))}
    if(b.t==='rod'){x.fillStyle='#75614f';x.font='20px '+SAN;x.fillText('Valores integrais × percentual de cada responsável. Gerado em '+dt(isoHoje())+'.',P,y+46)}
    y+=b.h;
  }
  return new Promise(r=>cv.toBlob(r,'image/png'));
}
async function imgac(){
  const m=ui.m,b=await imgAcerto(m),nome=nmx(`Acerto_§F§_${m}.png`),f=new File([b],nome,{type:'image/png'});
  const url=URL.createObjectURL(b);
  gaveta('Imagem do acerto',`<img src="${url}" alt="Demonstrativo do acerto de ${mc(m)}" style="width:100%;border:1px solid var(--ln);border-radius:10px"><div class="rod">${navigator.canShare&&navigator.canShare({files:[f]})?bt('Enviar pelo WhatsApp','imgshare','','v'):''}${bt('Baixar imagem','imgbaixa','','p')}</div><p class="mut pq">No celular, "Enviar" abre a lista de apps: escolha o WhatsApp. No computador, baixe e arraste a imagem para a conversa.</p>`);
  A.imgshare=async()=>{try{await navigator.share({files:[f]})}catch(e){if(e.name!=='AbortError')aviso('Não consegui abrir o compartilhamento. Use Baixar imagem.')}};
  A.imgbaixa=()=>baixar(b,nome);
}
async function pdfac(){const m=ui.m,a=acerto(S,m),d=novoPdf('Demonstrativo mensal: §F§',ml(m)),f=g=>a.itens.filter(i=>g.includes(i.grupo)&&i.valor>0).map(i=>[i.nome+(i.desc?'\n'+i.desc:''),pdfN(i.valor),String(i.p).replace('.',',')+'%',pdfN(i.parte)]);
  let y=tab(d,34,['Despesas','Valor integral','% §O§','Parte do §O§'],f(['gasto','direto']),['Responsabilidade bruta','','',pdfN(a.bruto)]);y=tab(d,y,['Deduções','Valor integral','%','Dedução'],f(['ded']),['Total das deduções','','',pdfN(a.ded)]);
  tab(d,y,['Resumo do acerto','Valor'],[['Responsabilidade bruta',pdfN(a.bruto)],['Deduções','- '+pdfN(a.ded)],['Valor líquido devido',pdfN(a.liq)],['Data limite',dt(a.limite)],['Valor recebido',pdfN(a.rec)+(a.recs.length?' em '+a.recs.map(r=>dt(r.data)).join(', '):'')]],['Saldo pendente',pdfN(a.pend)]);
  await gravarArq(d.output('blob'),nmx(`Acerto_§F§_${m}.pdf`),{description:'PDF',accept:{'application/pdf':['.pdf']}})}
async function pdfmes(){const m=ui.m,t=totais(S,m),d=novoPdf('Relatório financeiro mensal',ml(m));
  let y=tab(d,34,['Resumo','Previsto','Atualizado','Realizado'],[['Entradas',pdfN(t.prevE),pdfN(soma(t.e,x=>x.atual)),pdfN(t.recebido)],['Despesas',pdfN(t.prevD),pdfN(t.custo),pdfN(t.pago)]],['Sobra',pdfN(t.sobraPrev),pdfN(t.sobraAtual),pdfN(t.resultado)]);
  y=tab(d,y,['Entradas','Valor do mês','Recebido','Pendente'],t.e.map(x=>[x.nome,pdfN(x.atual),pdfN(x.rec),pdfN(x.pend)]));tab(d,y,['Despesas','Previsto','Atualizado','Pago','Pendente'],t.d.map(x=>[x.nome+(x.k?` ${x.k}/${x.n}`:''),pdfN(x.prev),pdfN(x.atual),pdfN(x.pago),pdfN(x.pend)]),['Total',pdfN(t.prevD),pdfN(t.custo),pdfN(t.pago),pdfN(t.aPagar)]);
  await gravarArq(d.output('blob'),`Relatorio_${m}.pdf`,{description:'PDF',accept:{'application/pdf':['.pdf']}})}

/* ---- Excel ---- */
async function exportar(){
  const W=new ExcelJS.Workbook(),H=mesReal(S),P=projecao(S,S.config.horizonte),ms=[];
  const aba=(n,cab,lin,larg=[])=>{n=nmx(n);cab=cab.map(nmx);lin=lin.map(r=>r.map(x=>typeof x==='string'?nmx(x):x));const w=W.addWorksheet(n,{views:[{state:'frozen',ySplit:1,xSplit:1}]});w.addRow(cab);lin.forEach(l=>w.addRow(l));const r=w.getRow(1);r.font={bold:true,color:{argb:'FFFBF3E4'}};r.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF3E2A20'}};w.columns.forEach((c,i)=>{c.width=larg[i]||(i?15:34)});w.eachRow((r,i)=>{if(i>1)r.eachCell((c,k)=>{if(typeof c.value==='number'&&!['Dia','Parcelas'].includes(cab[k-1]))c.numFmt='#,##0.00'})});return w};
  const R=v=>Math.round(v*100)/100;
  aba('Projeção',['Indicador',...P.map(r=>mc(r.m))],[['Saldo inicial','ini'],['Receitas','rec'],['Despesas fixas','fixas'],['Parcelamentos','parcelas'],['Cartões','cartoes'],['Despesas variáveis','variaveis'],['Atrasados','atras'],['Total de despesas','desp'],['Sobra mensal','sobra'],['Saldo acumulado','fim']].map(([n,k])=>[n,...P.map(r=>R(r[k]))]));
  for(let m=S.config.inicio;m<=P[P.length-1].m;m=add(m,1))ms.push(m);
  aba('Lançamentos',['Descrição','Competência','Natureza','Categoria','Parcela','Dia','Previsto','Atualizado','Pago ou recebido','Pendente','Situação'],ms.flatMap(m=>[...linhasE(S,m).map(x=>[x.nome,mc(m),'Entrada','',x.k?x.k+'/'+x.n:'',x.dia,R(x.prev),R(x.atual),R(x.rec),R(x.pend),x.status]),...linhasD(S,m).map(x=>[x.nome,mc(m),'Despesa',x.cat,x.k?x.k+'/'+x.n:'',x.dia,R(x.prev),R(x.atual),R(x.pago),R(x.pend),x.status])]));
  aba('Cadastro de despesas',['Despesa','Categoria','Tipo','Valor previsto','Dia','Início','Final','Parcelas','Forma','Ativa','Observações'],S.despesas.map(d=>[d.nome,d.cat,d.tipo,R(d.calc?imposto(S,H,'prev').total:vig(d.vals,H)),d.dia,mc(d.ini),mc(ultima(d)),d.n||'',d.cartao?'Cartão '+S.cartoes.find(c=>c.id===d.cartao)?.nome:d.forma,d.ativo===false?'Não':'Sim',d.obs||'']));
  aba('Cadastro de entradas',['Fonte','Tipo','Valor','Dia','Início','Final','Imposto da PJ'],S.entradas.map(d=>[d.nome,d.tipo,R(vig(d.vals,H)),d.dia,mc(d.ini),mc(ultima(d)),d.trib?'Sim':'Não']));
  const I_=S.acerto.itens;aba('§O§ - Pensão',['Competência',...I_.map(i=>i.nome),'Bruto','Deduções','Líquido','Recebido','Pendente','Situação'],Object.keys(S.acerto.meses).sort().map(m=>{const a=acerto(S,m);return[mc(m),...I_.map(i=>R((a.itens.find(x=>x.id===i.id)||{valor:0}).valor)),R(a.bruto),R(a.ded),R(a.liq),R(a.rec),R(a.pend),a.status]}),[16]);
  const N=id=>(S.cartoes.find(c=>c.id===id)||{}).nome;aba('Cartões - previsões',['Categoria','Cartão','Mês','Previsto','Utilizado','Ainda preciso'],S.cartoes.flatMap(c=>Array.from({length:12},(_,i)=>add(H,i)).flatMap(m=>cartao(S,c,m).linhas.map(l=>[l.nome,c.nome,mc(m),R(l.prev),R(l.usado),R(l.resta)]))));
  aba('Cartões - gastos',['Descrição','Cartão','Data','Valor','Parcelas','Previsão'],S.compras.map(g=>[g.desc,N(g.cartao),dt(g.data),R(g.v),g.n||1,(S.previsoes.find(p=>p.id===g.prev)||{nome:'Imprevisto'}).nome]));
  const b=await W.xlsx.writeBuffer();await gravarArq(new Blob([b],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),`JA_Gestao_Financeira_${isoHoje()}.xlsx`,{description:'Excel',accept:{'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':['.xlsx']}})
}
async function lerPlanilha(f){
  const W=new ExcelJS.Workbook();await W.xlsx.load(await f.arrayBuffer());
  const sh=n=>W.worksheets.find(w=>norm(w.name)===n),D_=sh('cadastro_despesas'),En=sh('entradas'),J=sh('jasmine_roberto');if(!D_||!En||!J)throw Error('abas');
  const g=(w,a)=>{let v=w.getCell(a).value;if(v&&typeof v==='object'&&!(v instanceof Date))v=v.richText?v.richText.map(x=>x.text).join(''):'result'in v||'formula'in v||'sharedFormula'in v?v.result:v.text;return v&&v.error?null:v??null},ym=v=>v instanceof Date?v.toISOString().slice(0,7):null,tp={Mensal:'Mensal',Parcelado:'Parcelada',Única:'Única'};
  const mG=ym(g(D_,'G4'))||S.config.inicio,r={mG,d:[],e:[],a:{}};
  for(let i=5;i<=195;i++){const n=g(D_,'C'+i),t=tp[g(D_,'D'+i)];if(!n||!t)continue;r.d.push({nome:String(n).trim(),cat:g(D_,'B'+i)||'Outros',tipo:t,v:+g(D_,'E'+i)||0,dia:+g(D_,'F'+i)||10,at:+g(D_,'G'+i)||0,pago:String(g(D_,'H'+i)||'').toUpperCase(),ini:ym(g(D_,'I'+i)),n:+g(D_,'J'+i)||null,ativo:norm(g(D_,'K'+i))==='sim'})}
  for(let i=4;i<=99;i++){const n=g(En,'B'+i),t=tp[g(En,'C'+i)];if(!n||!t)continue;r.e.push({nome:String(n).trim(),tipo:t,v:+g(En,'D'+i)||0,ini:ym(g(En,'E'+i)),n:+g(En,'F'+i)||null,ativo:norm(g(En,'G'+i))==='sim',rec:norm(g(En,'J'+i))==='sim'})}
  const ids=['cuidadora','terapias','medic','mercado','jiu','paterno','financ','luz','cond'];
  for(let i=4;i<=122;i++){const m=ym(g(J,'A'+i));if(!m)continue;const v={};'BCDEFGIJK'.split('').forEach((c,k)=>{const x=g(J,c+i);if(x!=null&&x!=='')v[ids[k]]=+x});const rc=+g(J,'R'+i)||0,ds=g(J,'S'+i);if(Object.keys(v).length)r.a[m]={v,recs:rc?[{v:rc,data:ds instanceof Date?ds.toISOString().slice(0,10):m+'-10',ts:0}]:[]}}
  return r;
}
function aplicarPlanilha(r,puro){
  const ch=n=>norm(n).replace(/ - cartao credito$/,'').trim(),achar=(L,n)=>L.find(x=>{const a=ch(x.nome),b=ch(n);return a===b||a.startsWith(b)||b.startsWith(a)});
  if(puro){S.despesas=[];S.entradas=[];S.meses={};S.acerto.meses={}}
  const M=S.meses[r.mG]??={};M.d??={};M.e??={};let novos=0;
  for(const x of r.d){let d=achar(S.despesas,x.nome);if(!d){if(!puro&&S.simulacoes.some(s=>{const z=q=>norm(q).replace(/[^a-z0-9]/g,'').slice(0,10);return z(s.nome)===z(x.nome)}))continue;novos++;d={id:uid()+novos,nome:x.nome,cat:x.cat,tipo:x.tipo,vals:[{de:'2000-01',v:x.v}],dia:x.dia,ini:x.ini,fim:null,n:x.n,ativo:x.ativo,forma:'Conta',obs:''};S.despesas.push(d)}else if(!d.calc&&Math.abs(vig(d.vals,r.mG)-x.v)>=EPS)d.vals=setVig(d.vals,r.mG,x.v);
    if(d.cartao||d.calc||(d.vinculo&&!puro))continue;const c=M.d[d.id]??={};if(Math.abs(x.at-x.v)>=EPS)c.atual=x.at;else delete c.atual;if(x.pago==='SIM'&&!(c.pags||[]).length)c.pags=[{v:x.at,data:r.mG+'-'+p2(x.dia),ts:0}]}
  for(const x of r.e){let d=achar(S.entradas,x.nome);if(!d){novos++;d={id:uid()+novos,nome:x.nome,tipo:x.tipo,vals:[{de:'2000-01',v:x.v}],dia:5,ini:x.ini,fim:null,n:x.n,trib:false,ativo:x.ativo,obs:''};S.entradas.push(d)}else if(Math.abs(vig(d.vals,r.mG)-x.v)>=EPS)d.vals=setVig(d.vals,r.mG,x.v);if(x.rec){const c=M.e[d.id]??={};if(!(c.recs||[]).length)c.recs=[{v:x.v,data:r.mG+'-'+p2(d.dia),ts:0}]}}
  for(const m in r.a){const a=S.acerto.meses[m];const nv={...r.a[m].v},it=S.acerto.itens.find(i=>i.id==='paterno'),pp=it?((a&&a.p&&a.p.paterno)??vig(it.pct,m)):100;if(nv.paterno!=null&&pp>0)nv.paterno=Math.round(nv.paterno/pp*1e4)/100; /* na planilha o percentual já vem aplicado */S.acerto.meses[m]={v:{...(a&&a.v),...nv},...(a&&a.p?{p:a.p}:{}),recs:a&&a.recs&&a.recs.length?a.recs:r.a[m].recs}}
  return novos;
}
async function importar(f){
  let r;try{r=await lerPlanilha(f)}catch(e){console.error(e);return aviso('Não reconheci o formato. A planilha precisa ter as abas CADASTRO_DESPESAS, ENTRADAS e JASMINE_ROBERTO.')}
  const o=await form('Importar planilha',[{k:'modo',l:'Como importar',t:'select',w:1,op:[['a','Atualizar valores, mantendo meus ajustes do aplicativo'],['s','Substituir cadastros pelos da planilha, sem vínculos']]}],'Importar',`<p style="margin-bottom:12px">Encontrei ${r.d.length} despesas, ${r.e.length} entradas e ${Object.keys(r.a).length} meses de acerto. Mês em preenchimento: ${mc(r.mG)}.</p>`);
  if(o)mut('Planilha importada: '+f.name,()=>{aplicarPlanilha(r,o.modo==='s')});
}

addEventListener('unhandledrejection',e=>{console.error(e.reason);aviso('Algo não funcionou: '+(e.reason&&e.reason.message||'erro'))});

/* ---- início ---- */
(async()=>{
  await abrir();const seed=JSON.parse($('#seed').textContent),g=await kg('estado');
  S=g&&!(seed.foto&&seed.foto>(g.savedAt||0))?g:seed;desfazer=S===g?(await kg('desfazer')||[]):[];
  {const vv=lsg('ja-ver');if(vv!==VERSAO){lss('ja-ver',VERSAO);if(vv)setTimeout(()=>aviso('Aplicativo atualizado: versão '+VERSAO),800)}}const novo=S===seed;delete S.foto;const antes=JSON.stringify(S);if(migrar(S)&&!novo)desfazer.push({desc:'Atualização do aplicativo',s:antes.replace(/"v":\d+/,'"v":18')});await kp('estado',S);
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
  ui.m=mesReal(S);if(!S.cartoes.length)ui.cart=null;const h=db&&await kg('pasta');if(h&&h.queryPermission){ui.pasta=h.name;ui.pastaOk=await h.queryPermission({mode:'readwrite'})==='granted'}
  lerBaba(true);render();rodape();setInterval(()=>{if(!document.hidden&&!$('#dlg').open&&lerBaba())render()},5000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&lerBaba())render()});
  document.addEventListener('visibilitychange',async()=>{if(document.hidden||SR||$('#dlg').open||(typeof syncOk==='function'&&syncOk()&&lsg('ja-conta')))return;const n=await kg('estado');if(n&&n.savedAt>S.savedAt){S=n;desfazer=await kg('desfazer')||[];render();aviso('Dados atualizados por outra janela.')}});
})();

/* resumo publicado pelo Controle BÁ / Jaja neste mesmo site (localStorage 'jaja-resumo'); fica guardado nos dados (e no Drive) */
function lerBaba(ini){if(typeof SR!=='undefined'&&SR)return false;let j;try{j=JSON.parse(localStorage.getItem('jaja-resumo')||'null')}catch(e){return false}
  if(!j||!j.meses||(S.babaApp&&S.babaApp.ts>=j.ts))return false;S.babaApp={ts:j.ts,versao:j.versao,meses:j.meses,rotas:j.rotas||[]};salvar();return true}
/* arquivo de lançamentos de um mês (ex.: dezembro): junta ao que já existe, sem trocar os dados */
async function aplicaMes(F){
  const m=F.m;if(!/^\d{4}-\d{2}$/.test(m||''))return aviso('Arquivo de mês inválido.');
  F.d=F.d||[];F.e=F.e||[];
  const ok=await confirma(F.titulo||('Lançar '+mc(m)),F.texto||`Este arquivo lança ${F.d.length} despesas e ${F.e.length} entradas de ${mc(m)}, como pagas e recebidas. O que você já tem não é apagado. Dá para desfazer logo depois.`,F.botao||'Lançar');if(!ok)return;
  const rel={novas:[],cartao:[]};
  mut('Lançamentos de '+mc(m),()=>{
    if(m<S.config.inicio)S.config.inicio=m;
    const dt_=(dia)=>m+'-'+p2(Math.min(28,+dia||1));
    for(const r of F.d){
      const nm=[r.nome,...(r.outros||[])].map(norm);
      let x=S.despesas.find(q=>!q.excluida&&nm.includes(norm(q.nome))&&occ(q,m));
      if(x&&x.cartao){rel.cartao.push(r.nome);continue}
      if(!x){x={id:uid(),nome:r.nome,cat:(S.categorias.includes(r.cat)||S.categorias.push(r.cat),r.cat),tipo:r.tipo==='Mensal'?'Única':r.tipo,vals:[{de:r.tipo==='Mensal'?m:r.ini||m,v:r.v}],ini:r.tipo==='Mensal'?m:r.ini||m,n:r.tipo==='Mensal'?1:r.n||null,fim:null,dia:r.dia,ativo:true,forma:'Conta',conta:r.conta||null,obs:r.obs||''};S.despesas.push(x);rel.novas.push(r.nome)}
      const c=cel(m,'d',x.id);c.atual=r.mes;
      if(r.pago){if(r.mes>EPS)c.pags=[{v:r.mes,data:dt_(r.dia),ts:0}];else c.quitado=true}
    }
    for(const r of F.e){
      const x=S.entradas.find(q=>norm(q.nome).startsWith(norm(r.nome)));if(!x)continue;
      const c=cel(m,'e',x.id),v=r.v??vig(x.vals,m);if(r.v!=null)c.atual=r.v;
      if(r.rec)c.recs=[{v,data:dt_(r.dia??x.dia),ts:0}];
    }
    if(F.acertoNa){(S.acerto.meses[m]??={}).na=true}
    /* tirar despesas lançadas no lugar errado (vão para a lixeira) */
    for(const q of F.remover||[]){const L=S.despesas.filter(d=>norm(d.nome).includes(norm(q.palavra))&&occ(d,m));for(const d of L){lixo('despesa',d.nome,'despesas',d);S.despesas=S.despesas.filter(z=>z!==d);for(const mm in S.meses)if(S.meses[mm].d)delete S.meses[mm].d[d.id];(rel.rem??=[]).push(d.nome)}}
    /* previsões do cartão (gasto que ainda vai acontecer) */
    for(const q of F.p||[]){const c=S.cartoes.find(z=>z.id===q.cartao)||S.cartoes[0];if(!c)continue;if(S.previsoes.some(z=>z.cartao===c.id&&norm(z.nome)===norm(q.nome)&&(z.mes===m||!z.mes)))continue;S.previsoes.push({id:uid(),cartao:c.id,mes:m,nome:q.nome,modo:'valor',a:+q.v,b:0,c:0,acerto:null,d:3,sobra:false,max:null,obs:q.obs||''});(rel.prev??=[]).push(q.nome+' ('+c.nome+')')}
    /* despesas repetidas no mês (mesma palavra e mesmo valor): fica uma, as outras vão para a lixeira */
    for(const q of F.dedupe||[]){const L=S.despesas.filter(d=>!d.cartao&&occ(d,m)&&norm(d.nome).includes(norm(q.palavra))&&Math.abs(vig(d.vals,m)-q.v)<0.01);
      const fica=L.find(d=>(S.meses[m]?.d?.[d.id]?.pags||[]).length)||L[0];for(const d of L)if(d!==fica){lixo('despesa',d.nome,'despesas',d);S.despesas=S.despesas.filter(z=>z!==d);(rel.dup??=[]).push(d.nome)}}
    /* tudo do mês que ainda aparece pendente foi pago */
    if(F.quitarMes)for(const x of linhasD(S,m))if(x.pend>EPS){const c=cel(m,'d',x.id);(c.pags??=[]).push({v:x.pend,data:m+'-'+p2(Math.min(28,x.dia||28)),ts:0});(rel.quit??=[]).push(x.nome)}
    /* saldo do banco informado agora: vale a partir deste momento */
    if(F.saldo){const c=S.contas.find(z=>norm(z.nome).includes(norm(F.saldo.conta)))||S.contas[0];if(c){c.saldo=+F.saldo.v;c.data=isoHoje();c.ts=Date.now();rel.saldo=c.nome+' '+rs(+F.saldo.v)}}
  });
  ui.m=m;render();
  aviso(`${mc(m)} ajustado.`+(rel.rem?` Removidas (estão na lixeira): ${rel.rem.join(', ')}.`:'')+(rel.prev?` Previsão no cartão: ${rel.prev.join(', ')}.`:'')+(rel.dup?` Repetidas na lixeira: ${rel.dup.join(', ')}.`:'')+(rel.quit?` Marcadas como pagas: ${rel.quit.join(', ')}.`:'')+(rel.saldo?` Saldo: ${rel.saldo}.`:'')+(rel.novas.length?` Novas despesas: ${rel.novas.join(', ')}.`:'')+(rel.cartao.length?` Já estão no cartão, ficaram de fora: ${rel.cartao.join(', ')}.`:''));
}
