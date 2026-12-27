'use strict';
const APP_VERSION='1.0.13';
/* ================= utilidades ================= */
const $=i=>document.getElementById(i),f=$('f');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const p2=n=>String(n).padStart(2,'0'),iso=d=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`,hoy=()=>iso(new Date);
const nf=new Intl.NumberFormat('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:'always'}),din=n=>n==null?'—':nf.format(n)+' €';
const r2=n=>Math.round((n+Number.EPSILON)*100)/100,suma=l=>r2(l.reduce((s,g)=>s+(g.total||0),0));
const num=v=>{let s=String(v??'').replace(/[^\d.,-]/g,'');if(!s)return null;const c=s.lastIndexOf(','),d=s.lastIndexOf('.');
  if(c>-1&&d>-1)s=c>d?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'');else if(c>-1)s=s.replace(',','.');else if(/^-?\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');
  const n=parseFloat(s);return isFinite(n)?r2(n):null};
const fechaES=s=>s?s.split('-').reverse().join('/'):'sin fecha';
const diaLargo=s=>{const [a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c).toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long'})};
const llano=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const nid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const ico=k=>`<svg class="ico" aria-hidden="true"><use href="#i-${k}"/></svg>`;
const avisar=t=>{$('aviso').textContent=t||'';$('aviso').hidden=!t};
const carga={},lib=u=>carga[u]||(carga[u]=new Promise((r,j)=>{const s=document.createElement('script');s.src=u;s.onload=r;s.onerror=()=>{delete carga[u];j(new Error('lib'))};document.head.append(s)}));
document.querySelectorAll('[data-cierra]').forEach(b=>b.onclick=()=>b.closest('dialog').close());

/* ================= base de datos en el móvil ================= */
const ALM=['gastos','fotos','hojas','clientes','dias','ajustes'];let bd;
const abreBD=()=>new Promise((r,j)=>{const q=indexedDB.open('mis-gastos',1);q.onupgradeneeded=()=>ALM.forEach(n=>q.result.createObjectStore(n,{keyPath:'id'}));q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});
const tx=(n,modo,fn)=>new Promise((r,j)=>{const t=bd.transaction(n,modo),q=fn(n.map(x=>t.objectStore(x)));t.oncomplete=()=>r(q?.result);t.onerror=t.onabort=()=>j(t.error||new Error('bd'))});
const pon=(n,v)=>tx([n],'readwrite',([s])=>s.put(v)),trae=(n,id)=>tx([n],'readonly',([s])=>s.get(id)),todos=n=>tx([n],'readonly',([s])=>s.getAll()),quita=(n,id)=>tx([n],'readwrite',([s])=>s.delete(id));

/* ================= estado ================= */
const TIPOS0=['Desayuno','Comida','Cena','Gasolina','Peajes','Parking','Hotel','Varios'];
let gastos=new Map,hojas=new Map,clientes=new Map,dias=new Map,aj={id:'general',tipos:TIPOS0,nombre:'',empresa:'',hoja:null,claveOcr:'',borrados:[]};
const work=new Set;let abierto=null,tocados=new Set;
const guardaAj=()=>pon('ajustes',aj);
/* todo cambio de un gasto pasa por aquí: lleva la hora del cambio y avisa a la carpeta */
const ponGasto=async g=>{g.mod=Date.now();await pon('gastos',g);gastos.set(g.id,g);sincPronto()};
const deHoja=(h=aj.hoja)=>[...gastos.values()].filter(g=>g.hoja===h);
const orden=(a,b)=>(a.fecha||'').localeCompare(b.fecha||'')||(a.hora||'').localeCompare(b.hora||'')||a.creado-b.creado;
const nomCli=id=>{const c=clientes.get(id)||cliViejos.get(id);return c?[c.codigo,c.nombre].filter(Boolean).join(' · ')+(c.pot?' (potencial)':''):id};
const cliViejos=new Map;
const cliDe=fe=>dias.get(fe)?.clientes||[];

/* dos pantallas: la lista de hojas y, dentro de cada una, sus tickets */
let dentro=false;
function entraHoja(id){aj.hoja=id;guardaAj();if(!dentro){dentro=true;history.pushState({hoja:1},'')}pinta();scrollTo(0,0);preparaHoja(id)}
$('volver').onclick=()=>history.back();
addEventListener('popstate',()=>{dentro=!!history.state?.hoja&&hojas.has(aj.hoja);avisar('');pinta();scrollTo(0,0)});
function pinta(){
  if(!hojas.has(aj.hoja))dentro=false;
  $('vHojas').hidden=$('barraHojas').hidden=dentro;$('vHoja').hidden=$('barraHoja').hidden=$('volver').hidden=$('hojaCab').hidden=!dentro;
  if(dentro)pintaHoja();else pintaHojas();pintaCarpeta()}
const ordenHojas=()=>[...hojas.values()].sort((a,b)=>b.mes.localeCompare(a.mes)||b.creado-a.creado);
function pintaHojas(){let h='',y='';desl=null;
  for(const x of ordenHojas()){if(x.mes.slice(0,4)!==y){y=x.mes.slice(0,4);h+=`<p class="grupo">${y}</p>`}
    const l=deHoja(x.id),ok=l.filter(g=>g.ok),pe=l.length-ok.length;
    h+=`<div class="hoja"><button class="fila" data-hoja="${esc(x.id)}"><span><b>${esc(x.nombre)}</b> <span class="mut">${nGastos(ok.length)}${porGuardar(x)?' · sin guardar':''}</span>${pe?` <span class="rev">${pe} por revisar</span>`:''}</span><span class="imp">${din(suma(ok))}</span></button><button class="quita" data-quita="${esc(x.id)}" aria-label="Borrar ${esc(x.nombre)}">${ico('papelera')}</button></div>`}
  $('listaHojas').innerHTML=h;$('sinHojas').hidden=hojas.size>0}
const nGastos=n=>n===1?'1 gasto':n+' gastos';
$('listaHojas').onclick=async e=>{const q=e.target.closest('[data-quita]');if(q){if(confirma(q,deHoja(q.dataset.quita).length)){await borraHoja(q.dataset.quita);pinta()}return}
  const b=e.target.closest('[data-hoja]');if(b)entraHoja(b.dataset.hoja)};
/* borrar una hoja se lleva sus tickets y sus fotos: pide un segundo toque */
function confirma(b,n){if(b.dataset.seguro)return true;b.dataset.seguro=1;b.dataset.rot=b.getAttribute('aria-label')||'';b.removeAttribute('aria-label');b.textContent=n?`¿Seguro? Borrar con ${n===1?'su ticket':`sus ${n} tickets`}`:'¿Seguro? Borrar';b.classList.add('red');setTimeout(()=>sueltaBorrar(b),5000);return false}
const sueltaBorrar=b=>{if(b.dataset.rot)b.setAttribute('aria-label',b.dataset.rot);delete b.dataset.seguro;if(b.classList.contains('quita'))b.innerHTML=ico('papelera');else b.textContent='Borrar';b.classList.remove('red')};
async function borraHoja(id){const ids=deHoja(id).map(g=>g.id);
  await tx(['gastos','fotos','hojas'],'readwrite',([a,b,c])=>{ids.forEach(i=>{a.delete(i);b.delete(i)});c.delete(id)});
  ids.forEach(i=>gastos.delete(i));hojas.delete(id);aj.borrados=[...(aj.borrados||[]),...ids,id].slice(-3000);if(aj.hoja===id)aj.hoja=null;await guardaAj();sincPronto()}
$('nuevaHoja').onclick=()=>abreHoja();
function pintaHoja(){
  $('hojaNom').textContent=hojas.get(aj.hoja).nombre;
  const l=deHoja(),ok=l.filter(g=>g.ok),pe=l.filter(g=>!g.ok).sort((a,b)=>b.creado-a.creado);
  $('total').textContent=din(suma(ok));$('cuenta').textContent=nGastos(ok.length);
  const pg=porGuardar(hojas.get(aj.hoja));$('guardaHoja').hidden=DIRECTA||!ok.length;$('guardaHoja').disabled=!pg;$('guardaHoja').textContent=pg?'Guardar':'Guardada';
  let h='';if(pe.length)h+='<p class="grupo">Por revisar</p>'+pe.map(fila).join('');
  let d='';for(const g of ok.sort((a,b)=>orden(b,a))){if(g.fecha!==d){d=g.fecha;const c=cliDe(d);
      h+=`<p class="grupo"><span>${esc(diaLargo(d))}</span><span>${din(suma(ok.filter(x=>x.fecha===d)))}</span></p><button class="dia${c.length?'':' no'}" data-dia="${d}">${c.length?esc(c.map(i=>cliX(i).nombre).join(', ')):ico('mas')+'Añadir clientes visitados'}</button>`}h+=fila(g)}
  $('lista').innerHTML=h;$('vacio').hidden=l.length>0;
}
let desl=null;const BORRAR=ico('papelera')+'Borrar';
function fila(g){const t=work.has(g.id)?'Leyendo el ticket…':g.tipo||(g.ok?'Sin tipo':'Ticket nuevo');
  const s=g.id===desl;
  return `<div class="desliza${s?' fuera':''}" data-desliza="${esc(g.id)}"><div class="tras"${s?'':' inert'}><button data-edita="${esc(g.id)}">${ico('lapiz')}Editar</button><button class="red" data-borra="${esc(g.id)}">${BORRAR}</button></div><button class="fila" data-id="${esc(g.id)}">${g.mini?`<img src="${esc(g.mini)}" alt="" draggable="false">`:`<i>${sinTicket(g)?ico('sin').replace('ico','ico sin'):g.manual?ico('lapiz'):''}</i>`}<b>${esc(t)}${sinTicket(g)?'<small>Sin recibo</small>':''}</b><span class="imp">${g.total==null?'':din(g.total)}${g.moneda&&g.original!=null?`<small>${enMoneda(g.original,g.moneda)}</small>`:''}</span></button>${sinFoto(g)?`<button class="saca" data-saca="${esc(g.id)}" aria-label="Sacar foto: ${esc(t)} ${g.total==null?'':din(g.total)}"><span>${ico('camara')}</span></button>`:''}${g.manual&&sinFoto(g)?`<button class="sinr" data-sinr="${esc(g.id)}" aria-label="Sin recibo: ${esc(t)} ${g.total==null?'':din(g.total)}">${ico('sin')}Sin recibo</button>`:''}</div>`}
$('lista').onclick=async e=>{const d=e.target.closest('[data-dia]');if(d)return abreDia(d.dataset.dia);
  const x=e.target.closest('[data-borra]');if(x){if(x.dataset.seguro){await borraGasto(x.dataset.borra);desl=null;pinta()}else{x.dataset.seguro=1;x.textContent='¿Seguro?';setTimeout(()=>sueltaBorra(x),5000)}return}
  const r=e.target.closest('[data-sinr]');if(r){desliza(null);const g=gastos.get(r.dataset.sinr);if(g?.manual){try{await ponGasto({...g,sinTicket:true});pinta()}catch{avisar('No se ha guardado. Inténtalo otra vez.')}}return}
  const c=e.target.closest('[data-saca]');if(c){desliza(null);return pideFoto(c.dataset.saca,'camLista')}
  const b=e.target.closest('[data-id],[data-edita]');if(!b)return;if(b.dataset.id&&b.dataset.id===desl)return desliza(null);desliza(null);abrir(b.dataset.id||b.dataset.edita)};
/* deslizar un gasto: solo uno abierto a la vez; tocar en otro sitio lo cierra */
const ANCHO=168; /* el mismo que .tras */
let gesto=null,comeClic=false;
const sueltaBorra=x=>{delete x.dataset.seguro;x.innerHTML=BORRAR};
function desliza(id){desl=id;document.querySelectorAll('#lista .desliza').forEach(d=>{const s=d.dataset.desliza===id,x=d.querySelector('[data-borra]');d.classList.toggle('fuera',s);d.querySelector('.tras').inert=!s;if(!s&&x.dataset.seguro)sueltaBorra(x)})}
addEventListener('pointerdown',e=>{if(!e.isPrimary)return;comeClic=false;gesto=null;const d=e.target.closest('#lista .desliza');
  if(desl&&d?.dataset.desliza!==desl){comeClic=!!e.target.closest('#lista');desliza(null)}
  if(d&&!e.button)gesto={d,b:d.querySelectorAll('.fila,.saca,.sinr'),id:e.pointerId,x:e.clientX,y:e.clientY,de:d.dataset.desliza===desl?-ANCHO:0,va:false}});
addEventListener('pointermove',e=>{const g=gesto;if(!g||e.pointerId!==g.id)return;const x=e.clientX-g.x,y=e.clientY-g.y;
  if(!g.va){if(Math.hypot(x,y)<8)return;if(Math.abs(y)>=Math.abs(x)){gesto=null;return}g.va=true;g.d.setPointerCapture(g.id);g.d.classList.add('mueve')}
  g.en=Math.min(0,Math.max(-ANCHO,g.de+x));g.b.forEach(b=>b.style.transform=`translateX(${g.en}px)`)});
const sueltaGesto=e=>{const g=gesto;if(!g||e.pointerId!==g.id)return;gesto=null;if(!g.va)return;g.d.classList.remove('mueve');g.b.forEach(b=>b.style.transform='');comeClic=true;
  const abre=e.type==='pointercancel'?g.de<0:g.en<(g.de?-ANCHO+50:-50);desliza(abre?g.d.dataset.desliza:null)};
addEventListener('pointerup',e=>{sueltaGesto(e);setTimeout(()=>comeClic=false,300)});addEventListener('pointercancel',sueltaGesto);
$('lista').addEventListener('click',e=>{if(comeClic){comeClic=false;e.stopPropagation()}},true);

/* ================= hojas ================= */
let hEd=null,hTocado=false;
/* nombre de los archivos de una hoja: «Diciembre 2026 Nacional», «… Internacional» o el país */
const baseArch=h=>[nomMes(h.mes).replace(' de ',' '),h.pais||h.ambito].join(' ').replace(/[\\/:*?"<>|]/g,' ').replace(/\s+/g,' ').trim();
const nomArch=h=>{const b=baseArch(h),i=[...hojas.values()].filter(x=>llano(baseArch(x))===llano(b)).sort((a,c)=>a.creado-c.creado).findIndex(x=>x.id===h.id);return i>0?`${b} (${i+1})`:b};
const nomHoja=()=>baseArch({mes:$('hMes').value||hoy().slice(0,7),ambito:$('hAmb').value,pais:$('hPais').value.trim()});
const AMBITOS=['Nacional','Internacional'];
function abreHoja(h){hEd=h||null;hTocado=!!h;$('hojaT').textContent=h?'Editar hoja':'Nueva hoja de gastos';$('borrarHoja').hidden=!h;sueltaBorrar($('borrarHoja'));$('estH').textContent='';
  $('hMes').value=h?.mes||hoy().slice(0,7);$('hAmb').innerHTML=[...new Set([...AMBITOS,h?.ambito||'Nacional'])].map(a=>`<option>${esc(a)}</option>`).join('');$('hAmb').value=h?.ambito||'Nacional';$('hPais').value=h?.pais||'';$('filaPais').hidden=$('hAmb').value==='Nacional';$('hNom').value=h?.nombre||nomHoja();$('hArch').textContent=h?nomArch(h):nomHoja();$('dHoja').showModal()}
$('hMes').oninput=$('hPais').oninput=$('hAmb').oninput=()=>{const n=$('hAmb').value==='Nacional';$('filaPais').hidden=n;if(n)$('hPais').value='';if(!hTocado)$('hNom').value=nomHoja();$('hArch').textContent=nomHoja()};
$('hNom').oninput=()=>{hTocado=true};
$('editarHoja').onclick=()=>abreHoja(hojas.get(aj.hoja));
$('fh').onsubmit=async e=>{e.preventDefault();const nueva=!hEd,h={...(hEd||{id:nid(),creado:Date.now()}),mes:$('hMes').value||hoy().slice(0,7),ambito:$('hAmb').value,pais:$('hPais').value.trim(),nombre:$('hNom').value.trim()||nomHoja(),mod:Date.now()};
  if([...hojas.values()].some(x=>x.id!==h.id&&llano(x.nombre)===llano(h.nombre))){$('estH').textContent='Ya tienes una hoja con ese nombre. Cámbialo.';return}
  await pon('hojas',h);hojas.set(h.id,h);sincPronto();$('dHoja').close();if(nueva)entraHoja(h.id);else pinta()};
$('borrarHoja').onclick=async()=>{if(!confirma($('borrarHoja'),deHoja(hEd.id).length))return;await borraHoja(hEd.id);$('dHoja').close();if(dentro)history.back();else pinta()};

/* ================= clientes de un día (uno o varios) ================= */
function selector(cont,get,set){
  cont.innerHTML=`<h3>Clientes visitados</h3><p class="mut" data-t></p><div data-s></div><div data-b><input type="search" placeholder="Buscar nombre o referencia" aria-label="Buscar cliente" style="margin-top:10px"><div class="res" hidden></div></div>`;
  const q=cont.querySelector('input'),res=cont.querySelector('.res');
  const p=()=>{const c=get();cont.querySelector('[data-s]').innerHTML=c.map((id,i)=>`<div class="chip"><span>${esc(nomCli(id))}</span><button type="button" data-x="${i}" aria-label="Quitar ${esc(nomCli(id))}">×</button></div>`).join('');cont.querySelector('[data-b]').hidden=!clientes.size;res.hidden=true;q.value=''};
  const busca=()=>{const t=llano(q.value).split(/\s+/).filter(Boolean),c=get(),usos={};dias.forEach(d=>d.clientes.forEach(i=>usos[i]=(usos[i]||0)+1));
    const l=[...clientes.values()].filter(x=>!c.includes(x.id)&&t.every(w=>llano([x.codigo,x.nombre,x.otro].join(' ')).includes(w))).sort((a,b)=>(usos[b.id]||0)-(usos[a.id]||0)||a.nombre.localeCompare(b.nombre,'es'));
    res.innerHTML=l.slice(0,40).map(x=>`<button type="button" data-c="${esc(x.id)}">${esc(nomCli(x.id))}${x.otro?`<span class="mut otro">${esc(x.otro)}</span>`:''}</button>`).join('')||'<p class="mut" style="padding:12px">Ningún cliente coincide.</p>';res.hidden=false};
  q.oninput=q.onfocus=busca;q.onkeydown=e=>{if(e.key==='Enter')e.preventDefault()};
  cont.onclick=e=>{const x=e.target.closest('[data-x]'),c=e.target.closest('[data-c]');if(x)set(get().filter((_,i)=>i!=x.dataset.x));else if(c)set([...get(),c.dataset.c]);else return;p()};
  return t=>{cont.querySelector('[data-t]').textContent=clientes.size?t:'Aún no hay clientes. Se leen de los Excel de tu carpeta (Ajustes).';p()};
}
let cSel=[],dSel=[],dFe='',cTocado=false;
const verF=selector($('cliF'),()=>cSel,v=>{cSel=v;cTocado=true}),verD=selector($('cliD'),()=>dSel,v=>{dSel=v});
const txtDia=fe=>fe?`Opcional, uno o varios. Valen para todos los tickets del ${fechaES(fe)}.`:'Opcional, uno o varios.';
const guardaDia=async(fe,c)=>{const v={id:fe,clientes:c,mod:Date.now()};await pon('dias',v);dias.set(fe,v);sincPronto()};
function abreDia(fe){dFe=fe;dSel=[...cliDe(fe)];$('diaT').textContent=diaLargo(fe);verD(txtDia(fe));$('dDia').showModal()}
$('guardarDia').onclick=async()=>{await guardaDia(dFe,dSel);$('dDia').close();pinta()};

/* ================= imagen ================= */
async function aLienzo(blob,max){const u=URL.createObjectURL(blob);
  try{const i=new Image;i.src=u;await new Promise((r,j)=>{i.onload=r;i.onerror=()=>j(new Error('img'))});const k=Math.min(1,max/Math.max(i.naturalWidth,i.naturalHeight)),c=document.createElement('canvas');
    c.width=Math.round(i.naturalWidth*k);c.height=Math.round(i.naturalHeight*k);c.getContext('2d').drawImage(i,0,0,c.width,c.height);return c}finally{setTimeout(()=>URL.revokeObjectURL(u),2000)}}
const aJpg=(c,q)=>new Promise((r,j)=>c.toBlob(b=>b?r(b):j(new Error('jpg')),'image/jpeg',q)),buf=async(c,q)=>(await aJpg(c,q)).arrayBuffer();
const TODO=[[0,0],[1,0],[1,1],[0,1]];
const tope=v=>Math.min(1,Math.max(0,v));
function valida(c){let a2=0;for(let i=0;i<4;i++){const a=c[i],b=c[(i+1)%4],d=c[(i+2)%4];a2+=a[0]*b[1]-b[0]*a[1];if((b[0]-a[0])*(d[1]-b[1])-(b[1]-a[1])*(d[0]-b[0])<=0)return false}return a2/2>.01}
function enderezar(src,q,aclarar){
  const W=src.width,H=src.height,P=q.map(([x,y])=>[x*(W-1),y*(H-1)]),di=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  let w=(di(P[0],P[1])+di(P[3],P[2]))/2,h=(di(P[0],P[3])+di(P[1],P[2]))/2;const k=Math.min(1,1200/w,2600/h);w=Math.max(8,Math.round(w*k));h=Math.max(8,Math.round(h*k));
  const s=src.getContext('2d').getImageData(0,0,W,H).data,out=document.createElement('canvas');out.width=w;out.height=h;
  const g2=out.getContext('2d'),im=g2.createImageData(w,h),o=im.data,[[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=P;
  const ax=x1-x2,bx=x3-x2,sx=x0-x1+x2-x3,ay=y1-y2,by=y3-y2,sy=y0-y1+y2-y3,den=ax*by-bx*ay;
  const g=(sx*by-bx*sy)/den,hh=(ax*sy-sx*ay)/den,a=x1-x0+g*x1,b=x3-x0+hh*x3,d=y1-y0+g*y1,e=y3-y0+hh*y3;
  for(let j=0,n=0;j<h;j++)for(let i=0;i<w;i++,n+=4){const u=(i+.5)/w,v=(j+.5)/h,z=g*u+hh*v+1,x=Math.min(W-1.001,Math.max(0,(a*u+b*v+x0)/z)),y=Math.min(H-1.001,Math.max(0,(d*u+e*v+y0)/z)),X=x|0,Y=y|0,fx=x-X,fy=y-Y,t=(Y*W+X)*4,l=W*4;
    for(let c=0;c<3;c++)o[n+c]=(s[t+c]*(1-fx)+s[t+4+c]*fx)*(1-fy)+(s[t+l+c]*(1-fx)+s[t+l+4+c]*fx)*fy;o[n+3]=255}
  if(aclarar)luz(o,w,h);g2.putImageData(im,0,0);return out}
/* iguala la iluminación: estima el blanco del papel por zonas y divide */
function luz(o,w,h){
  const B=Math.max(12,Math.round(w/28)),gw=Math.ceil(w/B),gh=Math.ceil(h/B);let m=new Float32Array(gw*gh);
  for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){const v=[];for(let j=y*B;j<Math.min(h,(y+1)*B);j+=2)for(let i=x*B;i<Math.min(w,(x+1)*B);i+=2){const n=(j*w+i)*4;v.push(o[n]*.3+o[n+1]*.59+o[n+2]*.11)}v.sort((a,b)=>a-b);m[y*gw+x]=v[v.length*.85|0]}
  const paso=max=>{const r=new Float32Array(gw*gh);for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){let t=max?-1:0,c=0;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const X=x+i,Y=y+j;if(X<0||Y<0||X>=gw||Y>=gh)continue;const q=m[Y*gw+X];if(max)t=Math.max(t,q);else{t+=q;c++}}r[y*gw+x]=max?t:t/c}m=r};
  paso(1);paso(0);paso(0);
  for(let y=0,n=0;y<h;y++){const gy=Math.min(gh-1,Math.max(0,(y+.5)/B-.5)),Y=gy|0,Y1=Math.min(gh-1,Y+1),fy=gy-Y;for(let x=0;x<w;x++,n+=4){const gx=Math.min(gw-1,Math.max(0,(x+.5)/B-.5)),X=gx|0,X1=Math.min(gw-1,X+1),fx=gx-X;
    const bg=(m[Y*gw+X]*(1-fx)+m[Y*gw+X1]*fx)*(1-fy)+(m[Y1*gw+X]*(1-fx)+m[Y1*gw+X1]*fx)*fy,k=Math.min(3.2,Math.max(1,248/Math.max(bg,1)));for(let c=0;c<3;c++){const v=Math.min(1,o[n+c]*k/255);o[n+c]=255*Math.min(1,Math.max(0,(v-.12)/.82))}}}}

/* ================= lectura en línea (OCR.space, motor 2: servidores en la UE) ================= */
const OCR_URL='https://api.ocr.space/parse/image',OCR_MAX=1e6; /* el plan gratuito admite fotos de hasta 1 MB */
async function fotoOcr(lienzo){for(let c=lienzo,q=.85;;q-=.1){const b=await aJpg(c,q);if(b.size<=OCR_MAX)return{b,k:lienzo.width/c.width};
  if(q<.6){const n=document.createElement('canvas');n.width=Math.round(c.width*.8);n.height=Math.round(c.height*.8);n.getContext('2d').drawImage(c,0,0,n.width,n.height);c=n;q=.95}}}
async function ocrSpace(lienzo,clave){
  const {b,k}=await fotoOcr(lienzo),d=new FormData;for(const [n,v] of Object.entries({apikey:clave,language:'spa',OCREngine:'2',isOverlayRequired:'true',isTable:'true'}))d.append(n,v);d.append('file',b,'ticket.jpg');
  const x=await fetch(OCR_URL,{method:'POST',body:d,referrerPolicy:'no-referrer',signal:AbortSignal.timeout(45000)}),t=await x.text();let o={};try{o=JSON.parse(t)}catch{}
  if(!x.ok||o.IsErroredOnProcessing||!o.ParsedResults?.length)throw Object.assign(new Error('ocr'),{ocr:x.status,motivo:[o.error,o.ErrorMessage,o.ErrorDetails,Object.keys(o).length?'':t].flat().filter(Boolean).join(' ').slice(0,200)});
  return{...o.ParsedResults[0],k}}
const errorOcr=e=>e.name==='TimeoutError'?'tarda demasiado':!e.ocr?'no hay conexión':/not valid|invalid|E555/i.test(e.motivo)?'la clave no es válida':e.ocr===429||/maximum|limit|exceed/i.test(e.motivo)?'se ha llegado al límite de uso':'OCR.space no ha podido leerlo ('+e.ocr+')';
/* pasa la respuesta al formato que usa el recorte; k convierte sus píxeles a los de la foto en pantalla */
function lineasDe(o,k){
  const lineas=(o.TextOverlay?.Lines||[]).map(l=>{const words=l.Words.map(w=>({text:w.WordText,confidence:90,bbox:{x0:w.Left*k,y0:w.Top*k,x1:(w.Left+w.Width)*k,y1:(w.Top+w.Height)*k}})),a=words[0]?.bbox,z=words.at(-1)?.bbox;
    return a&&{words,confidence:90,bbox:{x0:Math.min(...words.map(w=>w.bbox.x0)),y0:Math.min(...words.map(w=>w.bbox.y0)),x1:Math.max(...words.map(w=>w.bbox.x1)),y1:Math.max(...words.map(w=>w.bbox.y1))},baseline:{x0:a.x0,y0:(a.y0+a.y1)/2,x1:z.x1,y1:(z.y0+z.y1)/2}}}).filter(Boolean);
  return{texto:(o.ParsedText||'').replace(/\t+/g,' '),lineas}}
/* ================= lectura sin internet (de reserva) ================= */
let ocr;const lector=()=>ocr||(ocr=(async()=>{await lib('tesseract.min.js');const b=new URL('./',location.href).href;
  return Tesseract.createWorker('spa',1,{workerPath:b+'worker.min.js',corePath:b+'tesseract-core-simd-lstm.wasm.js',langPath:b.replace(/\/$/,''),gzip:true,cacheMethod:'none',workerBlobURL:false})})().catch(e=>{ocr=null;throw e}));
const lee=async c=>{const w=await lector(),{data}=await w.recognize(c,{},{text:true,blocks:true});const ls=[];(data.blocks||[]).forEach(b=>b.paragraphs.forEach(p=>p.lines.forEach(l=>ls.push(l))));return{texto:data.text||'',lineas:ls}};
/* recorte a partir de dónde está el texto, más el QR si lo hay */
function encuadre(c,ls){
  const W=c.width,H=c.height,pal=ls.flatMap(l=>l.words).filter(w=>w.confidence>45&&/[\p{L}\d]{2}/u.test(w.text)&&w.bbox.y1-w.bbox.y0<H*.12);
  if(pal.length<6)return TODO;
  const bl=ls.filter(l=>l.confidence>45&&l.bbox.x1-l.bbox.x0>W*.2).map(l=>Math.atan2(l.baseline.y1-l.baseline.y0,l.baseline.x1-l.baseline.x0)).filter(a=>Math.abs(a)<.35).sort((a,b)=>a-b),an=bl.length?bl[bl.length>>1]:0,co=Math.cos(an),si=Math.sin(an);
  const gi=(x,y)=>[x*co+y*si,-x*si+y*co],de=(u,v)=>[u*co-v*si,u*si+v*co],U=[],V=[];
  pal.forEach(({bbox:b})=>[[b.x0,b.y0],[b.x1,b.y0],[b.x1,b.y1],[b.x0,b.y1]].forEach(([x,y])=>{const [u,v]=gi(x,y);U.push(u);V.push(v)}));
  U.sort((a,b)=>a-b);V.sort((a,b)=>a-b);let u0=U[U.length*.01|0],u1=U[Math.ceil(U.length*.99)-1],v0=V[0],v1=V[V.length-1];
  const d=c.getContext('2d').getImageData(0,0,W,H).data,paso=Math.max(3,Math.round(H/400)),lum=(u,v)=>{const [x,y]=de(u,v).map(Math.round);if(x<0||y<0||x>=W||y>=H)return-1;const n=(y*W+x)*4;return d[n]};
  let hueco=0,fin=v1;for(let v=v1;v<H*1.1&&hueco<H*.09;v+=paso){let cr=0,ant=-1,n=0;for(let u=u0;u<u1;u+=3){const q=lum(u,v);if(q<0)continue;n++;if(ant>=0&&Math.abs(q-ant)>90)cr++;ant=q}if(n&&cr>=8){fin=v;hueco=0}else hueco+=paso}
  v1=fin;const mu=(u1-u0)*.09,mv=(u1-u0)*.07;u0-=mu;u1+=mu;v0-=mv;v1+=mv;
  const q=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]].map(([u,v])=>{const [x,y]=de(u,v);return[tope(x/W),tope(y/H)]});return valida(q)?q:TODO}
const MES={ene:1,feb:2,mar:3,abr:4,may:5,jun:6,jul:7,ago:8,sep:9,oct:10,nov:11,dic:12,jan:1,apr:4,aug:8,dec:12};
const SITIOS='Bilbao,Leioa,Getxo,Barakaldo,Basauri,Galdakao,Durango,Erandio,Portugalete,Santurtzi,Sestao,Amorebieta,Gernika,Bermeo,Mungia,Zamudio,Derio,Bergara,Arrasate,Eibar,Donostia,San Sebastián,Irun,Tolosa,Beasain,Azpeitia,Zarautz,Vitoria-Gasteiz,Vitoria,Llodio,Pamplona,Tudela,Logroño,Haro,Miranda de Ebro,Burgos,Aranda de Duero,Santander,Torrelavega,Castro Urdiales,Oviedo,Gijón,Avilés,A Coruña,Santiago de Compostela,Vigo,Lugo,Ourense,Pontevedra,San Cibrao,León,Ponferrada,Valladolid,Palencia,Zamora,Salamanca,Segovia,Ávila,Soria,Madrid,Getafe,Alcalá de Henares,Toledo,Guadalajara,Cuenca,Ciudad Real,Albacete,Zaragoza,Huesca,Teruel,Barcelona,Martorell,Sabadell,Terrassa,Tarragona,Reus,Lleida,Girona,Castellón,Valencia,Sagunto,Alicante,Elche,Murcia,Cartagena,Almería,Granada,Málaga,Jaén,Córdoba,Sevilla,Huelva,Cádiz,Jerez,Algeciras,Badajoz,Cáceres,Mérida,Palma,Las Palmas,Santa Cruz de Tenerife'.split(',');
const TIPICOS=[[/gasolin|gasoil|gas[oó]leo|diesel|di[eé]sel|repsol|cepsa|moeve|galp|estaci[oó]n de servicio|litros/,'Gasolina'],[/peaje|autopista|bidegi|via-?t|abertis/,'Peajes'],[/parking|aparcamiento|estacionamiento|\bola\b|aparkaleku/,'Parking'],[/hotel|hostal|habitaci[oó]n|alojamiento|pensi[oó]n/,'Hotel']];
const COMER=/restaurante|jatetxe|taberna|bar\b|cafe|men[uú]|asador|pizz|burger|sidrer|comensal|mesa|cerveza|vino|pan\b|bocad|cocina/;
function extrae(t){
  const ls=t.split('\n').map(s=>s.trim()).filter(Boolean),r={};
  /* total: puntúa cada importe por las palabras de su línea */
  const pt=new Map;ls.forEach((l,i)=>{const L=llano(l).replace(/0(?=[a-z])/g,'o'),im=[...l.matchAll(/(?<![\d.,\/:-])(\d{1,3}(?:[. ]\d{3})+|\d{1,5})\s?[.,]\s?(\d{2})(?![\d\/:-]|[.,]\d)/g)].map(m=>r2(+m[1].replace(/\D/g,'')+m[2]/100)).filter(n=>n>0&&n<20000);
    let s=1;if(/\bt[o0]ta[l1i]|a pagar|importe total|total eur/.test(L)&&!/sub ?tota|base|iva|bai|ivn|ima\b|bez|descuento/.test(L))s=8;else if(/tarjeta|visa|mastercard|contactless|importe|venta|pagado|kreditu|guztira/.test(L))s=4;else if(/recibido|entregado|efectivo/.test(L))s=2;else if(/base|iva|cambio|devolver|dto|descuento|precio|litro/.test(L))s=.2;
    if(!im.length&&s===8&&ls[i+1]){const m=ls[i+1].match(/^\D{0,3}(\d{1,5})[.,](\d{2})\D{0,5}$/);if(m){im.push(r2(+m[1]+m[2]/100))}}
    im.forEach(n=>pt.set(n,(pt.get(n)||0)+s))});
  if(pt.size){const mx=Math.max(...pt.keys());r.total=[...pt].map(([n,s])=>[n,s+(n===mx?1.5:0)]).sort((a,b)=>b[1]-a[1]||b[0]-a[0])[0][0]}
  /* fecha y hora */
  const lim=hoy(),min=iso(new Date(Date.now()-400*864e5)),fe=(y,m,d)=>{y=+y<100?2000+ +y:+y;const D=new Date(y,m-1,+d);if(D.getMonth()!==m-1||D.getDate()!==+d)return;const s=iso(D);if(s<=lim&&s>=min)return s};let lf=-1;
  for(let i=0;i<ls.length&&!r.fecha;i++){const l=ls[i];for(const m of l.matchAll(/(\d{1,2})\s?[\/.\-]\s?(\d{1,2})\s?[\/.\-]\s?(20\d{2}|\d{2})(?!\d)/g))r.fecha||=fe(m[3],+m[2],m[1]);
    let m;if(!r.fecha&&(m=l.match(/(20\d{2})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/)))r.fecha=fe(m[1],+m[2],m[3]);if(!r.fecha&&(m=llano(l).match(/(\d{1,2})[ \-\/.]*(?:de )?([a-z]{3})[a-z]*\.?[ \-\/.]*(?:de )?(20\d{2}|\d{2})\b/))&&MES[m[2]])r.fecha=fe(m[3],MES[m[2]],m[1]);if(r.fecha)lf=i}
  const ho=ls.flatMap((l,i)=>[...l.matchAll(/(?<![\d:])([01]?\d|2[0-3])\s?[:;]\s?([0-5]\d)(?::[0-5]\d)?(?!\d)/g)].map(m=>[Math.abs(i-(lf<0?0:lf)),p2(m[1])+':'+m[2]])).sort((a,b)=>a[0]-b[0]);if(ho.length)r.hora=ho[0][1];
  /* localidad: junto al código postal, y si no, una conocida */
  const lim2=s=>{s=(s||'').replace(/\bC\.?\s?P\.?:?/gi,'').replace(/\(.*?\)/g,'').replace(/[^\p{L}\s'’\-\/]/gu,' ').replace(/\s+/g,' ').trim();return s.length>2&&s.length<32&&!/tel|tlf|cif|nif|total|factura|euro|iva/i.test(s)?s:''};
  const conocidos=[...new Set([...[...gastos.values()].map(g=>g.localidad).filter(Boolean),...SITIOS])],titulo=s=>{const k=conocidos.find(c=>llano(c)===llano(s));return k||s.toLowerCase().replace(/(^|[\s\-\/])\p{L}/gu,x=>x.toUpperCase())};
  for(const l of ls.slice(0,Math.max(14,ls.length))){const m=l.match(/(?<![\d\-])(0[1-9]|[1-4]\d|5[0-2])\d{3}(?!\d)/);if(!m||/tel|tlf|cif|nif|factura/i.test(l))continue;const a=lim2(l.slice(m.index+5).split(',')[0]),b=lim2(l.slice(0,m.index).split(',').pop());const s=a||b;if(s){r.localidad=titulo(s);break}}
  if(!r.localidad){const T=' '+llano(t).replace(/[^a-zñ\-]+/g,' ')+' ',k=conocidos.filter(c=>T.includes(' '+llano(c)+' ')).sort((a,b)=>b.length-a.length)[0];if(k)r.localidad=k}
  /* tipo */
  const T=llano(t),k=TIPICOS.find(([x])=>x.test(T));let ti=k?.[1];if(COMER.test(T)&&ti!=='Hotel'&&ti!=='Gasolina'||!ti){const h=r.hora?+r.hora.slice(0,2)+ +r.hora.slice(3)/60:null;if(COMER.test(T)&&h!=null)ti=h<12?'Desayuno':h<18?'Comida':'Cena';else if(COMER.test(T))ti='Comida'}
  if(ti&&aj.tipos.includes(ti))r.tipo=ti;return r}

const memoria=new Map;
async function lienzoDe(id){let c=memoria.get(id);if(!c){c=await aLienzo(new Blob([(await trae('fotos',id)).orig],{type:'image/jpeg'}),2200);guardaMem(id,c)}return c}
const guardaMem=(id,c)=>{memoria.set(id,c);if(memoria.size>2)memoria.delete(memoria.keys().next().value)};
async function ponRecorte(id,c,q,aclarar=true,importado=false){
  const n=enderezar(c,q,aclarar),v=await trae('fotos',id);if(!v||!gastos.has(id))return n;v.rec=await buf(n,.8);await pon('fotos',v);
  const m=document.createElement('canvas');m.width=92;m.height=116;const k=92/n.width;m.getContext('2d').fillStyle='#fff';m.getContext('2d').fillRect(0,0,92,116);m.getContext('2d').drawImage(n,0,0,92,n.height*k);
  const g={...gastos.get(id),mini:m.toDataURL('image/jpeg',.6),ancho:n.width,alto:n.height,esq:q};if(importado){await pon('gastos',g);gastos.set(id,g)}else await ponGasto(g);
  if(abierto===id&&!corte)verFoto(v.rec);return n}
let cola=Promise.resolve();
/* solo: la foto llega a un gasto ya guardado; se recorta, pero sus datos no se tocan */
const leer=(id,forzar,solo)=>{if(work.has(id))return;work.add(id);if(abierto===id){$('estado').textContent='Leyendo el ticket…';$('releer').disabled=$('recortar').disabled=true}pinta();return cola=cola.then(()=>leerYa(id,forzar,solo))};
async function leerYa(id,forzar,solo){let msg;
  try{const c=await lienzoDe(id),claro=enderezar(c,TODO,true);let R,por='';
    if(aj.claveOcr)try{const o=await ocrSpace(c,aj.claveOcr);R=lineasDe(o,o.k*claro.width/c.width)}catch(e){console.error(e);por=errorOcr(e)}
    const enLinea=!!R;R??=await lee(claro);const {texto,lineas}=R;let d=extrae(texto);
    const g0=gastos.get(id);if(!g0)return;const q=forzar&&g0.esq?g0.esq:encuadre(claro,lineas),n=await ponRecorte(id,c,q);
    if(solo){msg='Foto añadida. Comprueba que se lee bien y guarda.';return}
    if(!enLinea&&(!d.total||!d.fecha||!d.localidad||!d.hora||forzar)){const e=extrae((await lee(n)).texto);d={...e,...d}}
    if(!gastos.has(id))return;const g={...gastos.get(id)};
    if(!g.ok){for(const k of ['total','fecha','hora','localidad','tipo'])if(d[k]!=null)g[k]=d[k];if(g.moneda&&d.total!=null){g.original=d.total;g.total=null}g.falta=['total','fecha','hora','localidad'].filter(k=>d[k]==null);await ponGasto(g)}
    if(abierto===id){for(const [k,v] of Object.entries(d))if(forzar||!tocados.has(k))mete(k,v);if(!cTocado){cSel=[...cliDe(f.elements.fecha.value)];verF(txtDia(f.elements.fecha.value))}comprobar(['total','fecha','hora','localidad'].filter(k=>d[k]==null))}
    msg=(por?`Leído sin conexión: ${por}. `:'')+(d.total?'Comprueba el total y guarda.':'No he encontrado el total. Escríbelo tú.')}
  catch(e){console.error(e);msg='No he podido leerlo. Escribe los datos: la foto está guardada.';
    if(solo){msg='Foto añadida sin recortar. Puedes ajustar el recorte.';await lienzoDe(id).then(c=>ponRecorte(id,c,TODO)).catch(console.error)}}
  finally{work.delete(id);if(abierto===id){$('estado').textContent=msg||'';$('releer').disabled=$('recortar').disabled=false}pinta()}}
const errorFoto=e=>e?.message==='img'?'Ese archivo no se puede abrir como imagen.':e?.name==='QuotaExceededError'?'No queda espacio en el móvil para esta foto. Libera espacio y repítela.':'No se ha guardado la foto. Hazla otra vez con la cámara del móvil y súbela desde Galería.';
async function entrar(files){avisar('');const l=[...files];
  for(const file of l){try{const c=await aLienzo(file,2200),id=nid(),g={id,hoja:aj.hoja,creado:Date.now(),mod:Date.now(),ok:false,total:null,fecha:hoy(),hora:'',localidad:'',tipo:'',nota:'',falta:[],...monedaNueva()};
      const orig=await buf(c,.8);await tx(['gastos','fotos'],'readwrite',([a,b])=>{a.put(g);b.put({id,orig})});gastos.set(id,g);guardaMem(id,c);sincPronto();pinta();if(l.length===1)abrir(id);leer(id)}
    catch(e){console.error(e);avisar(errorFoto(e))}}}
for(const i of ['camara','galeria'])$(i).onchange=e=>{const l=[...e.target.files];e.target.value='';entrar(l)};
/* foto para un gasto que no la tiene: hecho a mano, o leído de la carpeta sin ella */
/* gasto del que no hay recibo (un taxi, por ejemplo): no se le pide foto */
const sinTicket=g=>!!g.manual&&!!g.sinTicket;
const sinFoto=g=>gastos.has(g.id)&&!sinTicket(g)&&(!!g.manual||noFoto.has(g.id));
let fotoPara=null;const pideFoto=(id,cam)=>{fotoPara=id;$(cam).click()};
for(const i of ['camLista','camFicha'])$(i).onchange=e=>{const a=e.target.files[0];e.target.value='';if(a&&fotoPara)anadeFoto(fotoPara,a)};
$('sacaFoto').onclick=()=>pideFoto(abierto,'camFicha');
/* va en la misma cola que la lectura de la carpeta, para que no se pisen */
async function anadeFoto(id,file){const di=t=>{if(abierto===id)$('estado').textContent=t;else avisar(t)};let g;avisar('');di('Guardando la foto…');
  await enSerie(async()=>{try{const c=await aLienzo(file,2200),orig=await buf(c,.8),y=gastos.get(id);if(!y)return;const {manual,sinTicket:_,...n}={...y,mod:Date.now()};
      hecho.nuevas[id]=1;await tx(['gastos','fotos','ajustes'],'readwrite',([a,b,h])=>{a.put(n);b.put({id,orig});h.put(hecho)});gastos.set(id,n);noFoto.delete(id);guardaMem(id,c);sincPronto();g=n}
    catch(e){console.error(e);delete hecho.nuevas[id];di(errorFoto(e))}});
  if(!g)return;avisar('');pinta();if(abierto===id){fichaFoto(g);const v=await trae('fotos',id);if(abierto===id&&v)verFoto(v.orig)}else if(!document.querySelector('dialog[open]'))abrir(id);leer(id,false,g.ok)}

/* ================= moneda extranjera =================
   g.total va siempre en euros. En otra moneda se guardan además: moneda, original, cambio (unidades por 100 €), recargo (%) y cambioFecha (vacía si el cambio se escribió a mano).
   Cambio oficial: tipos de referencia del BCE, servidos por frankfurter.dev. Solo se pide la tabla: no sale ningún dato del gasto. */
const CAMBIO_URL='https://api.frankfurter.dev/v1/latest?base=EUR';
const MONEDAS='EUR GBP NOK SEK DKK CHF USD AED AUD BHD BRL CAD CNY CZK HKD HUF IDR ILS INR ISK JPY KRW MAD MXN MYR NZD PHP PLN QAR RON RUB SAR SGD THB TRY ZAR'.split(' ');
const PAISES=[[/inglaterra|reino unido|escocia|gales|irlanda del norte/,'GBP'],[/noruega/,'NOK'],[/suecia/,'SEK'],[/dinamarca/,'DKK'],[/islandia/,'ISK'],[/suiza/,'CHF'],[/estados unidos|ee\.? ?uu|\busa\b/,'USD'],[/polonia/,'PLN'],[/chequia|republica checa/,'CZK'],[/hungria/,'HUF'],[/rumania/,'RON'],[/turquia/,'TRY'],[/brasil/,'BRL'],[/mexico/,'MXN'],[/\bindia\b/,'INR'],[/china/,'CNY'],[/rusia/,'RUB'],[/emiratos|dubai/,'AED'],[/arabia/,'SAR'],[/barein|bahrein/,'BHD'],[/marruecos/,'MAD']];
$('fMon').innerHTML=MONEDAS.map(m=>`<option>${m}</option>`).join('');
const enMoneda=(n,m)=>nf.format(n)+' '+m,nfC=new Intl.NumberFormat('es-ES',{maximumFractionDigits:4,useGrouping:false});
const numC=v=>{const s=v.replace(/\s/g,'').replace(',','.');return /^\d*\.?\d+$|^\d+\.$/.test(s)?parseFloat(s):null};
/* un ticket nuevo empieza con la moneda del último de su hoja o, si es el primero, con la del país */
function monedaNueva(){const u=deHoja().filter(g=>g.ok).sort((a,b)=>b.creado-a.creado)[0],p=llano(hojas.get(aj.hoja)?.pais),m=u?u.moneda:PAISES.find(([x])=>x.test(p))?.[1];return m?{moneda:m}:{}}
let aceptado=null,cFecha='';
async function tablaCambio(){const g=await trae('ajustes','cambios');if(g&&Date.now()-g.cuando<36e5)return g;
  try{const x=await fetch(CAMBIO_URL,{cache:'no-cache',referrerPolicy:'no-referrer',credentials:'omit',signal:AbortSignal.timeout(10000)});if(!x.ok)throw new Error('cambio '+x.status);const {date,rates}=await x.json();if(!date||!rates)throw new Error('cambio');const t={id:'cambios',fecha:date,tipos:rates,cuando:Date.now()};await pon('ajustes',t);return t}
  catch(e){console.error(e);return g?{...g,vieja:true}:null}}
function abreCambio(g){aceptado=g.ok&&g.moneda?{moneda:g.moneda,original:g.original,cambio:g.cambio,recargo:g.recargo,cambioFecha:g.cambioFecha,total:g.total}:null;cFecha='';
  const m=g.moneda||'EUR';if(!MONEDAS.includes(m))$('fMon').add(new Option(m));$('fMon').value=m;if(g.moneda)mete('total',g.original);
  if(aceptado){$('fCambio').value=nfC.format(g.cambio);$('fRecargo').value=g.recargo?nfC.format(g.recargo):'';cFecha=g.cambioFecha;$('cOrigen').textContent=origen(cFecha)}else ponCambio()}
const origen=fe=>fe?`Cambio oficial del BCE del ${fechaES(fe)}.`:'Cambio escrito a mano.';
/* pone el último cambio publicado de la moneda elegida */
async function ponCambio(){const id=abierto,m=$('fMon').value;aceptado=null;cFecha='';$('fCambio').value='';$('fRecargo').value=aj.recargo?nfC.format(aj.recargo):'';if(m==='EUR')return;
  $('cOrigen').textContent='Consultando el último cambio publicado…';const t=await tablaCambio();if(abierto!==id||$('fMon').value!==m||$('fCambio').value)return;const c=t?.tipos[m];
  if(c){$('fCambio').value=nfC.format(c*100);cFecha=t.fecha;$('cOrigen').textContent=(t.vieja?'Sin conexión: uso el último que tengo. ':'')+origen(cFecha)}
  else $('cOrigen').textContent=t?`El BCE no publica el cambio del ${m}. Escríbelo tú.`:'No he podido consultar el cambio. Escríbelo tú o inténtalo con conexión.';pintaCambio()}
function calculo(){const original=num(f.elements.total.value),cambio=numC($('fCambio').value),recargo=$('fRecargo').value.trim()?numC($('fRecargo').value):0;if(original==null||!cambio||recargo==null)return null;
  const base=original/cambio*100;return{moneda:$('fMon').value,original,cambio,recargo,cambioFecha:cFecha,base:r2(base),total:r2(base*(1+recargo/100))}}
const aceptadoYa=()=>{const c=calculo();return c&&aceptado&&['moneda','original','cambio','recargo'].every(k=>c[k]===aceptado[k])?aceptado:null};
function pintaCambio(){const m=$('fMon').value;$('cambio').hidden=m==='EUR';if(m==='EUR')return;$('cMon').textContent=m;const c=calculo(),ya=aceptadoYa();
  $('cRes').textContent=!c?(num(f.elements.total.value)==null?'Escribe el total del ticket.':''):ya?`${enMoneda(ya.original,m)} = ${din(ya.total)}`:c.recargo?`${enMoneda(c.original,m)} = ${din(c.base)}. Con el ${nfC.format(c.recargo)} %: ${din(c.total)}`:`${enMoneda(c.original,m)} = ${din(c.total)}`;
  $('cRes').classList.toggle('listo',!!ya);$('cAcepta').hidden=!!ya||!c;if(c)$('cAcepta').textContent=`Aceptar ${din(c.total)}`}
$('fCambio').oninput=()=>{cFecha='';$('cOrigen').textContent=origen('')};
$('cAcepta').onclick=()=>{const c=calculo();if(!c)return;const {base,...a}=c;aceptado=a;aj.recargo=a.recargo;guardaAj();$('estado').textContent='';pintaCambio()};

/* ================= ficha ================= */
const mete=(k,v)=>{const e=f.elements[k];if(e)e.value=k==='total'?(v==null?'':nf.format(v)):v??''};
let fotoU;const verFoto=b=>{if(fotoU)URL.revokeObjectURL(fotoU);fotoU=URL.createObjectURL(new Blob([b],{type:'image/jpeg'}));$('foto').src=fotoU};
let faltan=[];
function comprobar(fa){if(fa)faltan=fa;const a=[],t=num(f.elements.total.value),fe=f.elements.fecha.value,ho=f.elements.hora.value;
  const fal=faltan.filter(k=>!tocados.has(k));if(fal.length&&!gastos.get(abierto)?.ok)a.push('No he podido leer: '+fal.map(k=>k==='fecha'?'fecha (he puesto la de hoy)':k).join(', ')+'.');
  const d=[...gastos.values()].find(g=>g.id!==abierto&&g.ok&&t!=null&&(g.moneda?g.original:g.total)===t&&(g.moneda||'EUR')===f.elements.moneda.value&&g.fecha===fe&&(!ho||!g.hora||g.hora===ho));if(d)a.push(`Puede estar repetido: ya tienes ${din(d.total)} el ${fechaES(d.fecha)} en «${hojas.get(d.hoja)?.nombre||''}».`);
  if(fe>hoy())a.push('La fecha es posterior a hoy.');$('dudas').textContent=a.join('\n');$('dudas').hidden=!a.length;pintaCambio()}
/* ticket a mano, sin foto: no existe hasta que se guarda */
let borrador=null;
const gastoDe=id=>gastos.get(id)||(borrador?.id===id?borrador:undefined);
$('aMano').onclick=()=>{avisar('');borrador={id:nid(),hoja:aj.hoja,creado:Date.now(),ok:false,manual:true,total:null,fecha:hoy(),hora:'',localidad:'',tipo:'',nota:'',falta:[],...monedaNueva()};abrir(borrador.id)};
const fichaFoto=g=>{const no=!!g.manual||noFoto.has(g.id);$('marco').hidden=$('recortar').hidden=$('releer').hidden=no;$('sacaFoto').hidden=!sinFoto(g);$('filaSin').hidden=!g.manual;$('fSin').checked=sinTicket(g)};
$('fSin').onchange=()=>{const g=gastoDe(abierto);if(g)$('sacaFoto').hidden=!sinFoto({...g,sinTicket:$('fSin').checked})};
async function abrir(id){const g=gastoDe(id);if(!g)return;abierto=id;tocados=new Set;cTocado=false;verCorte(null);
  $('fichaT').textContent=g.ok?'Gasto':g.manual?'Ticket manual':'Revisar ticket';const sf=!g.manual&&noFoto.has(id);fichaFoto(g);$('borrar').hidden=!gastos.has(id);$('guardar').textContent=g.ok?'Guardar cambios':'Guardar gasto';$('borrar').textContent='Borrar';$('releer').disabled=$('recortar').disabled=work.has(id);$('estado').textContent=work.has(id)?'Leyendo el ticket…':sf?'Falta la foto de este ticket. Sácala ahora o vuelve a leer la carpeta con las fotos guardadas en ella.':'';
  const ts=[...new Set([...aj.tipos,g.tipo].filter(Boolean))];$('fTipo').innerHTML='<option value="">Elige…</option>'+ts.map(t=>`<option>${esc(t)}</option>`).join('');
  $('fHoja').innerHTML=[...hojas.values()].map(h=>`<option value="${esc(h.id)}">${esc(h.nombre)}</option>`).join('');
  $('locs').innerHTML=[...new Set([...gastos.values()].map(x=>x.localidad).filter(Boolean))].map(x=>`<option value="${esc(x)}">`).join('');
  for(const k of ['total','tipo','fecha','hora','localidad','hoja','nota'])mete(k,g[k]);abreCambio(g);cSel=[...cliDe(g.fecha)];verF(txtDia(g.fecha));comprobar(g.falta||[]);
  $('foto').removeAttribute('src');$('dFicha').showModal();$('dFicha').scrollTop=0;const v=await trae('fotos',id);if(abierto===id&&v)verFoto(v.rec||v.orig)}
$('dFicha').addEventListener('close',()=>{abierto=borrador=null;verCorte(null)});
f.oninput=e=>{const n=e.target.name;if(!n)return;tocados.add(n);if(n==='fecha'){if(!cTocado)cSel=[...cliDe(e.target.value)];verF(txtDia(e.target.value))}if(n==='moneda')ponCambio();comprobar()};
f.onsubmit=async e=>{e.preventDefault();const id=abierto,v=Object.fromEntries(['tipo','fecha','hora','localidad','hoja','nota'].map(k=>[k,f.elements[k].value.trim()]));v.total=num(f.elements.total.value);
  const no=(t,k)=>{$('estado').textContent=t;f.elements[k].focus()};if(v.total==null)return no('Falta el total.','total');if(!v.tipo)return no('Elige el tipo de gasto.','tipo');if(!v.fecha)return no('Falta la fecha.','fecha');
  const mon=f.elements.moneda.value,ext=mon==='EUR'?null:aceptadoYa();if(mon!=='EUR'&&!ext)return no('Acepta el cambio a euros antes de guardar.','cambio');
  try{const {moneda,original,cambio,recargo,cambioFecha,sinTicket:_,...y}=gastoDe(id),g={...y,...v,...ext,...(y.manual&&$('fSin').checked?{sinTicket:true}:{}),ok:true,falta:[]};await ponGasto(g);if(cTocado)await guardaDia(v.fecha,cSel);aj.hoja=v.hoja;await guardaAj();$('dFicha').close();pinta()}catch{$('estado').textContent='No se ha guardado. Inténtalo otra vez.'}};
async function borraGasto(id){await tx(['gastos','fotos'],'readwrite',([a,b])=>{a.delete(id);b.delete(id)});gastos.delete(id);aj.borrados=[...(aj.borrados||[]),id].slice(-3000);await guardaAj();sincPronto()}
$('borrar').onclick=async()=>{if($('borrar').textContent==='Borrar'){$('borrar').textContent='¿Seguro? Borrar';setTimeout(()=>$('borrar').textContent='Borrar',4000);return}
  await borraGasto(abierto);$('dFicha').close();pinta()};
$('releer').onclick=()=>leer(abierto,true);
/* recorte a mano */
let corte=null,cual=-1;const svg=$('puntos'),im=$('foto');
function verCorte(q){corte=q;svg.toggleAttribute('hidden',!q);$('marco').classList.toggle('corte',!!q);$('aplicar').hidden=$('entera').hidden=!q;$('recortar').hidden=$('releer').hidden=!!q;dib()}
function dib(){if(!corte)return;const w=im.clientWidth,h=im.clientHeight;Object.assign(svg.style,{left:im.offsetLeft+'px',top:im.offsetTop+'px',width:w+'px',height:h+'px'});svg.setAttribute('viewBox',`0 0 ${w||1} ${h||1}`);svg.querySelector('polygon').setAttribute('points',corte.map(([x,y])=>x*w+','+y*h).join(' '));svg.querySelectorAll('circle').forEach((c,i)=>{c.setAttribute('cx',corte[i][0]*w);c.setAttribute('cy',corte[i][1]*h)})}
im.addEventListener('load',dib);addEventListener('resize',dib);
$('recortar').onclick=async()=>{const id=abierto,v=await trae('fotos',id);if(abierto!==id)return;verFoto(v.orig);verCorte((gastos.get(id).esq||TODO).map(p=>[...p]));$('estado').textContent='Arrastra las cuatro esquinas hasta el borde del ticket.'};
$('entera').onclick=()=>{corte=TODO.map(p=>[...p]);dib()};
svg.onpointerdown=e=>{const r=svg.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;let m=70;cual=-1;corte.forEach((p,i)=>{const d=Math.hypot(p[0]*r.width-x,p[1]*r.height-y);if(d<m){m=d;cual=i}});if(cual>-1){svg.setPointerCapture(e.pointerId);e.preventDefault()}};
svg.onpointermove=e=>{if(cual<0||!corte)return;const r=svg.getBoundingClientRect();corte[cual]=[tope((e.clientX-r.left)/r.width),tope((e.clientY-r.top)/r.height)];dib()};
svg.onpointerup=svg.onpointercancel=()=>{cual=-1};
$('aplicar').onclick=async()=>{const id=abierto,q=corte;if(!valida(q)){$('estado').textContent='Las esquinas se cruzan. Colócalas en las cuatro puntas del ticket.';return}
  $('estado').textContent='Recortando…';verCorte(null);try{await ponRecorte(id,await lienzoDe(id),q);$('estado').textContent='Recorte guardado.'}catch{$('estado').textContent='No se ha guardado el recorte.'}pinta()};

/* ================= informe ================= */
let listoArch=null;
async function comparte(...l){const files=l.map(x=>new File([x.data],x.filename,{type:x.data.type}));
  if(navigator.canShare?.({files})){await navigator.share({files});return}
  for(const {filename,data} of l){const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);await new Promise(r=>setTimeout(r,250))}}
const elegidos=()=>deHoja().filter(g=>g.ok).sort(orden).map((g,i)=>({...g,n:i+1}));
const quien=()=>[aj.nombre,aj.empresa].filter(Boolean).join(' · '),limpio=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w .-]/g,'').trim().replace(/\s+/g,'_')||'Hoja';
$('abrirInforme').onclick=()=>{const l=elegidos(),p=deHoja().length-l.length,sc=new Set(l.map(g=>g.fecha).filter(d=>!cliDe(d).length)).size;$('infHoja').textContent=hojas.get(aj.hoja).nombre;$('infTotal').textContent=din(suma(l));$('infCuenta').textContent=nGastos(l.length);
  $('faltan').textContent=[p?(p===1?'Hay 1 ticket por revisar que no entra.':`Hay ${p} tickets por revisar que no entran.`):'',sc?(sc===1?'Hay 1 día sin clientes.':`Hay ${sc} días sin clientes.`):''].filter(Boolean).join(' ');$('xls').disabled=$('pdf').disabled=!l.length;$('estInf').textContent='';$('estInf').classList.remove('listo');$('enviarInf').hidden=true;$('dInf').showModal()};
async function sacar(fn){$('xls').disabled=$('pdf').disabled=true;$('enviarInf').hidden=true;$('estInf').classList.remove('listo');$('estInf').textContent='Preparando el archivo…';
  try{listoArch=await fn();if(await escribeEn('Informes/'+listoArch.filename,listoArch.data))listoArch.nota=(listoArch.nota||'')+'. Guardado en la carpeta, en Informes.';$('estInf').textContent='Listo: '+listoArch.filename+(listoArch.nota||'');$('estInf').classList.add('listo');$('enviarInf').hidden=false}catch(e){console.error(e);$('estInf').textContent='No se ha podido crear el archivo. Inténtalo otra vez.'}finally{$('xls').disabled=$('pdf').disabled=false}}
$('enviarInf').onclick=()=>comparte(listoArch).catch(e=>{if(e?.name!=='AbortError')$('estInf').textContent='No se ha podido compartir. Prepara el archivo otra vez.'});
$('xls').onclick=()=>sacar(excel);$('pdf').onclick=()=>sacar(pdf);
const cliX=id=>clientes.get(id)||cliViejos.get(id)||{codigo:'',nombre:id};
async function excel(){await lib('exceljs.min.js');const l=elegidos(),h=hojas.get(aj.hoja),wb=new ExcelJS.Workbook,num2='#,##0.00';
  const hoja=(nom,C)=>{const ws=wb.addWorksheet(nom,{views:[{state:'frozen',ySplit:4}],pageSetup:{paperSize:9,orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0}});C.forEach(([,w],i)=>ws.getColumn(i+1).width=w);ws.getCell('A1').value=h.nombre;ws.getCell('A1').font={bold:true,size:16};ws.getCell('A2').value=quien();
    C.forEach(([t],i)=>{const c=ws.getRow(4).getCell(i+1);c.value=t;c.font={bold:true,color:{argb:'FFFFFFFF'}};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF111111'}}});return ws};
  const fe=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(Date.UTC(y,m-1,d))},NC=Math.max(1,...l.map(g=>cliDe(g.fecha).length)),cols=d=>{const c=cliDe(d).map(cliX);return[...Array(NC).keys()].flatMap(i=>[c[i]?.codigo||'',(c[i]?.nombre||'')+(c[i]?.pot?' (potencial)':'')])},CC=[...Array(NC).keys()].flatMap(i=>[['Referencia '+(i+1),14],['Cliente '+(i+1),26]]);
  const ex=l.some(g=>g.moneda),CX=ex?[['Importe original',16],['Moneda',9],['Cambio por 100 €',16],['Recargo %',11]]:[];
  const ws=hoja('Gastos',[['Nº',5],['Fecha',12],['Hora',8],['Tipo de gasto',16],['Localidad o país',22],['Total €',12],...CX,...CC,['Nota',30]]),u=4+l.length;
  l.forEach((g,i)=>{const r=ws.getRow(5+i);r.values=[g.n,fe(g.fecha),g.hora||'',g.tipo,g.localidad||'',g.total,...(ex?g.moneda?[g.original,g.moneda,g.cambio,g.recargo]:['','','','']:[]),...cols(g.fecha),g.nota||''];if(ex){r.getCell(7).numFmt=num2;r.getCell(9).numFmt='#,##0.00##'}r.getCell(2).numFmt='dd/mm/yyyy';r.getCell(6).numFmt=num2;r.eachCell({includeEmpty:true},c=>c.border={bottom:{style:'hair',color:{argb:'FFBBBBBB'}}})});
  const t=ws.getRow(u+1);t.getCell(4).value='Total';t.getCell(6).value={formula:`SUM(F5:F${u})`,result:suma(l)};t.getCell(6).numFmt=num2;t.font={bold:true};ws.autoFilter={from:{row:4,column:1},to:{row:u,column:7+CX.length+2*NC}};
  const D=[...new Set(l.map(g=>g.fecha))],w2=hoja('Por día',[['Fecha',12],['Tickets',10],['Total €',12],...CC]);
  D.forEach((d,i)=>{const x=l.filter(g=>g.fecha===d),r=w2.getRow(5+i);r.values=[fe(d),null,null,...cols(d)];r.getCell(1).numFmt='dd/mm/yyyy';r.getCell(2).value={formula:`COUNTIF(Gastos!B$5:B$${u},A${5+i})`,result:x.length};r.getCell(3).value={formula:`SUMIF(Gastos!B$5:B$${u},A${5+i},Gastos!F$5:F$${u})`,result:suma(x)};r.getCell(3).numFmt=num2});
  const T=[...new Set(l.map(g=>g.tipo))],w3=hoja('Por tipo',[['Tipo de gasto',20],['Tickets',10],['Total €',12]]);
  T.forEach((k,i)=>{const x=l.filter(g=>g.tipo===k),r=w3.getRow(5+i);r.getCell(1).value=k;r.getCell(2).value={formula:`COUNTIF(Gastos!D$5:D$${u},A${5+i})`,result:x.length};r.getCell(3).value={formula:`SUMIF(Gastos!D$5:D$${u},A${5+i},Gastos!F$5:F$${u})`,result:suma(x)};r.getCell(3).numFmt=num2});
  return{filename:nomArch(h)+'.xlsx',data:new Blob([await wb.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}}
/* coloca los tickets en columnas; uno apaisado ocupa dos */
function colocar(l,n){const M=8,G=4,Y0=19,YF=289,LB=10,cw=(210-2*M-(n-1)*G)/n,mitad=(YF-Y0-G)/2;
  const pack=o=>{const pg=[];return{pos:o.map(g=>{const a=(g.alto||4)/(g.ancho||3),sp=a<.55?Math.min(n,2):1,w=cw*sp+G*(sp-1);let h=Math.min(w*a,YF-Y0-LB)+LB;if(h>mitad&&h<mitad*1.3)h=mitad;
      for(let p=0;;p++){pg[p]??=Array(n).fill(Y0);let b=null;for(let c=0;c+sp<=n;c++){const y=Math.max(...pg[p].slice(c,c+sp));if(y+h<=YF+.01&&(!b||y<b.y))b={c,y}}if(b){for(let c=b.c;c<b.c+sp;c++)pg[p][c]=b.y+h+G;return[g,{p,x:M+b.c*(cw+G),y:b.y,w,h,LB}]}}}),n:pg.length}};
  const A=pack(l),B=pack([...l].sort((a,b)=>(b.alto||4)/(b.ancho||3)-(a.alto||4)/(a.ancho||3)));return B.n<A.n?B:A}
async function pdf(){await lib('jspdf.umd.min.js');const l=elegidos(),h=hojas.get(aj.hoja),d=new jspdf.jsPDF({unit:'mm',format:'a4',compress:true}),corta=(t,w)=>{t=String(t||'');if(d.getTextWidth(t)<=w)return t;while(t&&d.getTextWidth(t+'…')>w)t=t.slice(0,-1);return t+'…'};
  const cab=t=>{d.setFont('helvetica','bold').setFontSize(13).setTextColor(0);d.text(corta(t,130),8,12);d.setFont('helvetica','normal').setFontSize(8.5);d.text(corta(quien(),60),202,12,{align:'right'});d.setDrawColor(0).setLineWidth(.6).line(8,15,202,15)};
  const ex=l.some(g=>g.moneda),K=[[8,8,'Nº'],[17,18,'Fecha'],[37,10,'Hora'],[49,24,'Tipo'],[75,34,'Localidad'],[111,ex?42:68,'Clientes']];let y=999,prim=true;
  for(const g of l){if(y>280){if(!prim)d.addPage();prim=false;cab(h.nombre);y=22;d.setFont('helvetica','bold').setFontSize(8.5);K.forEach(([x,,s])=>d.text(s,x,y));if(ex)d.text('Original',180,y,{align:'right'});d.text('Total €',202,y,{align:'right'});y+=6;d.setFont('helvetica','normal')}
    [String(g.n),fechaES(g.fecha),g.hora,g.tipo,g.localidad,cliDe(g.fecha).map(i=>cliX(i).nombre).join(', ')].forEach((s,i)=>d.text(corta(s,K[i][1]),K[i][0],y));if(g.moneda)d.text(enMoneda(g.original,g.moneda),180,y,{align:'right'});d.text(nf.format(g.total),202,y,{align:'right'});d.setDrawColor(210).setLineWidth(.1).line(8,y+1.8,202,y+1.8);y+=6}
  d.setFont('helvetica','bold').setFontSize(11);d.text('Total  '+din(suma(l)),202,y+3,{align:'right'});
  const base=d.getNumberOfPages(),conFoto=l.filter(g=>!g.manual),{n,pos}=colocar(conFoto,+$('cols').value);for(let i=0;i<n;i++){d.addPage();cab(h.nombre)}let k=0,mal=0;
  for(const [g,p] of pos){$('estInf').textContent=`Colocando ticket ${++k} de ${conFoto.length}…`;d.setPage(base+1+p.p);d.setDrawColor(90).setLineWidth(.2).rect(p.x,p.y,p.w,p.h);d.setTextColor(0).setFont('helvetica','bold').setFontSize(8);const im=(g.moneda?enMoneda(g.original,g.moneda)+' = ':'')+din(g.total),iw=d.getTextWidth(im);
    d.text(corta(`${g.n}. ${fechaES(g.fecha)} ${g.hora||''}`,p.w-iw-6),p.x+2,p.y+4);d.text(im,p.x+p.w-2,p.y+4,{align:'right'});d.setFont('helvetica','normal');d.text(corta([g.tipo,g.localidad].filter(Boolean).join(' · '),p.w-4),p.x+2,p.y+8);
    try{const v=await trae('fotos',g.id),by=new Uint8Array(v.rec||v.orig),q=d.getImageProperties(by),e=Math.min((p.w-2)/q.width,(p.h-p.LB-1)/q.height),w=q.width*e;d.addImage(by,'JPEG',p.x+(p.w-w)/2,p.y+p.LB,w,q.height*e,g.id,'NONE')}catch{mal++;d.text('Foto no disponible',p.x+2,p.y+16)}}
  const N=d.getNumberOfPages();for(let i=1;i<=N;i++){d.setPage(i).setFont('helvetica','normal').setFontSize(8).setTextColor(90);d.text(`Página ${i} de ${N}`,202,294,{align:'right'})}
  return{filename:nomArch(h)+' tickets.pdf',data:new Blob([d.output('arraybuffer')],{type:'application/pdf'}),nota:mal?`. Faltan ${mal} fotos.`:''}}

/* ================= ajustes ================= */
function pintaAj(){const p=[...clientes.values()].filter(c=>c.pot).length,n=clientes.size-p;$('cliEst').textContent=clientes.size?`${n} clientes y ${p} potenciales.`:'Todavía no hay ninguno.';
  $('ocrEst').textContent=aj.claveOcr?'Lectura en línea activada con OCR.space. Sin conexión lee el propio móvil.':'Ahora lee el propio móvil, sin conexión. Con una clave gratuita de OCR.space lee mejor.';$('quitaClave').hidden=!aj.claveOcr}
$('abrirAjustes').onclick=()=>{pintaAj();pintaCarpeta();$('aTipos').value=aj.tipos.join('\n');$('aNom').value=aj.nombre;$('aEmp').value=aj.empresa;$('cClave').value='';$('estCli').textContent=$('estOcr').textContent=$('estCar').textContent='';$('dAj').showModal();preparaHoja();
  navigator.storage?.estimate?.().then(e=>$('espacio').textContent=`Versión ${APP_VERSION}. Ocupa ${Math.round(e.usage/1048576)} MB en el móvil.`)};
$('fOcr').onsubmit=async e=>{e.preventDefault();const k=$('cClave').value.trim();if(!k)return;$('estOcr').textContent='Probando la clave…';const c=document.createElement('canvas');c.width=200;c.height=60;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,200,60);g.fillStyle='#000';g.font='30px sans-serif';g.fillText('TOTAL',20,40);
  try{await ocrSpace(c,k);aj.claveOcr=k;await guardaAj();$('cClave').value='';$('estOcr').textContent='Funciona. Los próximos tickets se leen en línea.'}catch(er){console.error(er);$('estOcr').textContent='No se ha guardado: '+errorOcr(er)+'.'}pintaAj()};
$('quitaClave').onclick=async()=>{aj.claveOcr='';await guardaAj();$('estOcr').textContent='Clave borrada de este móvil.';pintaAj()};
$('aNom').onchange=$('aEmp').onchange=()=>{aj.nombre=$('aNom').value.trim();aj.empresa=$('aEmp').value.trim();guardaAj()};
$('aTipos').onchange=()=>{const t=[...new Set($('aTipos').value.split('\n').map(s=>s.trim()).filter(Boolean))];if(t.length){aj.tipos=t;guardaAj()}};
$('fc').onsubmit=async e=>{e.preventDefault();const nombre=$('cNom').value.trim(),codigo=$('cCod').value.trim();if(!nombre){$('estCli').textContent='Falta el nombre del cliente.';return}const c={id:codigo||'n:'+llano(nombre),codigo,nombre};await pon('clientes',c);clientes.set(c.id,c);$('cNom').value=$('cCod').value='';$('estCli').textContent='Cliente añadido solo en este móvil. Ponlo también en tu Excel.';pintaAj()};
/* lee una lista de clientes (.xlsx o .csv). Formatos de Navision:
   clientes: «Código de cliente», «Nombre de búsqueda», «Nombre Comercial»…; potenciales: «Cliente Potencial» (la referencia), «Nombre», «Razón Social»… */
const textoCelda=c=>{try{return c.text??''}catch{return''}};
async function leeLista(file,pot){let filas=[];
  if(/\.xlsx$/i.test(file.name)){await lib('exceljs.min.js');const wb=new ExcelJS.Workbook;await wb.xlsx.load(await file.arrayBuffer());wb.worksheets[0].eachRow(r=>{const v=[];r.eachCell({includeEmpty:true},(c,i)=>v[i-1]=String(textoCelda(c)).trim());filas.push(v)})}
  else{const by=await file.arrayBuffer();let t=new TextDecoder('utf-8').decode(by);if(t.includes('\ufffd'))t=new TextDecoder('windows-1252').decode(by);t=t.replace(/^\ufeff/,'');const s=[';','\t',','].sort((a,b)=>t.split('\n')[0].split(b).length-t.split('\n')[0].split(a).length)[0];filas=t.split(/\r?\n/).map(l=>(l.match(new RegExp(`("([^"]|"")*"|[^${s}]*)(${s}|$)`,'g'))||[]).map(x=>x.replace(new RegExp(s+'$'),'').trim().replace(/^"|"$/g,'').replace(/""/g,'"')))}
  filas=filas.map(r=>Array.from(r,x=>x||'')).filter(r=>r.some(Boolean));let ic=-1,ino=-1,iot=-1,ini=0;const cab=filas.slice(0,8).map(r=>r.map(llano));
  cab.some((r,i)=>{const a=r.findIndex(x=>/^(cod|ref|cliente potencial|n[ºo°]?\.?( |$)|num|id\b)/.test(x)),busca=re=>r.findIndex((x,j)=>j!==a&&re.test(x)),b=[/^nombre/,/nombre|name/,/cliente|razon|empresa/].map(busca).find(j=>j>-1)??-1;
    if(a>-1&&b>-1){ic=a;ino=b;iot=r.findIndex((x,j)=>j!==a&&j!==b&&/nombre comercial|razon social/.test(x));ini=i+1;return true}});
  /* sin columna de código: vale con el nombre */
  if(ino<0)cab.some((r,i)=>{const b=r.findIndex(x=>/^(nombre|cliente|razon social|empresa)s?$/.test(x));if(b>-1){ino=b;ini=i+1;return true}});
  if(ino<0){if(filas.some(r=>r[1])){ic=0;ino=1}else ino=0}
  return filas.slice(ini).map(r=>({codigo:ic<0?'':r[ic]||'',nombre:r[ino]||r[iot]||'',otro:r[iot]||''})).filter(c=>c.nombre).map(({otro,...c})=>({id:(pot?'p:':'')+(c.codigo||'n:'+llano(c.nombre)),...c,...(otro&&llano(otro)!==llano(c.nombre)?{otro}:{}),pot:!!pot}))}
/* sustituye una de las dos listas; conserva los clientes ya usados en algún día */
async function ponClientes(l,pot){const usados=new Set([...dias.values()].flatMap(d=>d.clientes)),ids=new Set(l.map(c=>c.id)),t=[...[...clientes.values()].filter(c=>!ids.has(c.id)&&(!!c.pot!==!!pot||usados.has(c.id))),...l];
  await tx(['clientes'],'readwrite',([s])=>{s.clear();t.forEach(c=>s.put(c))});clientes=new Map(t.map(c=>[c.id,c]))}

/* ================= carpeta =================
   Mis gastos/clientes.xlsx, clientes_potenciales.xlsx, AAAA-MM/ (fotos), Hojas/ (un .json por hoja), Informes/
   Hasta la 1.0.11 los datos iban por mes (AAAA-MM/gastos_AAAA-MM.json): se siguen leyendo.
   Android (Chrome): se escribe sola en la carpeta elegida. iPhone: Safari no deja, así que se guarda hoja a hoja, a mano, con «Guardar en Archivos». */
const DIRECTA='showDirectoryPicker'in window;
/* hecho.hojas: lo último guardado de cada hoja; rutas: su archivo (Android); desde: cuándo empezó a tener cambios sin guardar.
   hecho.nuevas: fotos añadidas después a un gasto y aún sin guardar, aunque en la carpeta haya otra con su nombre */
let dir=null,dirListo=false,dirError='',hecho={id:'hecho',fotos:{},hojas:{},rutas:{},desde:{},listas:{},nuevas:{}},hechoListo=false;
const guardaHecho=()=>pon('ajustes',hecho);
const mesDe=g=>(g.fecha||iso(new Date(g.creado))).slice(0,7);
const marca=id=>'_'+id.slice(-5)+'.jpg';
const nomFoto=g=>[g.fecha||iso(new Date(g.creado)),(g.hora||'').replace(':','-'),g.ok?limpio(g.tipo||''):'por-revisar',g.total==null?'':g.total.toFixed(2).replace('.',',')].filter(Boolean).join('_')+marca(g.id);
const ruta=g=>mesDe(g)+'/'+nomFoto(g);
const nomMes=m=>{const [y,n]=m.split('-').map(Number),t=new Date(y,n-1,1).toLocaleDateString('es-ES',{month:'long',year:'numeric'});return t[0].toUpperCase()+t.slice(1)};
function datosHoja(h){const gs=deHoja(h.id).filter(g=>DIRECTA||g.ok).sort((a,b)=>a.creado-b.creado),fs=new Set(gs.map(g=>g.fecha)),ds=[...dias.values()].filter(d=>fs.has(d.id)),cs=new Set(ds.flatMap(d=>d.clientes));
  return JSON.stringify({app:'mis-gastos',v:3,mes:h.mes,hoja:h.id,gastos:gs.map(({mini,...g})=>({...g,...(g.manual?{}:{foto:nomFoto(g)})})),hojas:[h],dias:ds,clientes:[...clientes.values()].filter(c=>cs.has(c.id)),borrados:aj.borrados||[],ajustes:{tipos:aj.tipos,nombre:aj.nombre,empresa:aj.empresa}},null,1)}
/* en el iPhone no se puede renombrar lo ya guardado: basta con que la foto se haya guardado una vez */
const guardada=g=>!hecho.nuevas[g.id]&&(DIRECTA?hecho.fotos[g.id]===ruta(g):!!hecho.fotos[g.id]);
/* tickets cuya foto no está en este móvil (se leyó la carpeta sin ella): no hay nada que guardar, hay que volver a leerla */
const noFoto=new Set;
async function miraFotos(){const l=[...gastos.values()].filter(g=>!g.manual).map(g=>g.id),hay=new Set(await tx(['fotos'],'readonly',([s])=>s.getAllKeys()));noFoto.clear();for(const id of l)if(!hay.has(id))noFoto.add(id)}
const sinFotos=()=>[...noFoto].filter(id=>gastos.has(id)).length,txtFaltan=n=>n===1?'Falta 1 foto':`Faltan ${n} fotos`;
const pendientes=h=>[...gastos.values()].filter(g=>!g.manual&&!noFoto.has(g.id)&&(!h||g.hoja===h)&&(DIRECTA||g.ok)&&!guardada(g));
const firmaHoja=h=>{const {borrados,ajustes,...o}=JSON.parse(datosHoja(h));return JSON.stringify(o)};
const hojaPend=h=>pendientes(h.id).length>0||(hecho.hojas[h.id]===undefined?deHoja(h.id).some(g=>g.ok):hecho.hojas[h.id]!==firmaHoja(h));
const porGuardar=h=>!DIRECTA&&hechoListo&&hojaPend(h);
/* apunta desde cuándo tiene cada hoja cambios sin guardar; a los 7 días se avisa */
const PLAZO=7*864e5;
function atrasadas(){if(DIRECTA||!hechoListo)return[];const d={};for(const h of hojas.values())if(hojaPend(h))d[h.id]=hecho.desde[h.id]||Date.now();
  if(JSON.stringify(d)!==JSON.stringify(hecho.desde)){hecho.desde=d;guardaHecho().catch(console.error)}
  return Object.keys(d).filter(id=>Date.now()-d[id]>=PLAZO).sort((a,b)=>d[a]-d[b])}

/* --- escribir (Android) --- */
async function sitio(r,crear){const p=r.split('/'),n=p.pop();let d=dir;for(const x of p)d=await d.getDirectoryHandle(x,{create:crear});return[d,n]}
async function escribe(r,datos){const [d,n]=await sitio(r,true),w=await(await d.getFileHandle(n,{create:true})).createWritable();try{await w.write(datos);await w.close()}catch(e){await w.abort?.().catch(()=>{});throw e}}
async function borraArch(r){try{const [d,n]=await sitio(r,false);await d.removeEntry(n)}catch(e){if(e.name!=='NotFoundError')throw e}}
async function escribeEn(r,datos){if(!dirListo)return false;try{await escribe(r,datos);return true}catch(e){falla(e);return false}}
const falla=e=>{console.error(e);dirListo=false;dirError='No puedo escribir en la carpeta. Puede que se haya movido o que falte el permiso.';pintaCarpeta()};
let lote=null,espera,cadena=Promise.resolve();
const sincPronto=()=>{lote=null;clearTimeout(espera);espera=setTimeout(()=>{sinc();pintaCarpeta();preparaHoja()},1200)};
const sinc=()=>cadena=cadena.then(async()=>{if(!dirListo)return;
  try{for(const g of [...gastos.values()]){const r=ruta(g),v=hecho.fotos[g.id];if(v===r&&!hecho.nuevas[g.id])continue;const x=await trae('fotos',g.id);if(!x)continue;await escribe(r,x.orig);hecho.fotos[g.id]=r;delete hecho.nuevas[g.id];await guardaHecho();if(v&&v!==r)await borraArch(v)}
    for(const [id,r] of Object.entries(hecho.fotos))if(!gastos.has(id)){await borraArch(r);delete hecho.fotos[id];await guardaHecho()}
    const usada=(r,id)=>Object.entries(hecho.rutas).some(([i,x])=>i!==id&&x===r);
    for(const [id,r] of Object.entries(hecho.rutas))if(!hojas.has(id)){if(!usada(r,id))await borraArch(r);delete hecho.rutas[id];delete hecho.hojas[id];await guardaHecho()}
    for(const h of [...hojas.values()]){if(!deHoja(h.id).length&&hecho.hojas[h.id]===undefined)continue;const t=datosHoja(h),r=`Hojas/${nomArch(h)}.json`,v=hecho.rutas[h.id];if(hecho.hojas[h.id]===t&&v===r)continue;
      await escribe(r,t);hecho.hojas[h.id]=t;hecho.rutas[h.id]=r;await guardaHecho();if(v&&v!==r&&!usada(v,h.id))await borraArch(v)}
    dirError=''}catch(e){falla(e)}pintaCarpeta()});

/* --- leer: vale igual para la carpeta de Android y para los archivos elegidos en el iPhone --- */
async function listaDir(d,pre='',n=0){const l=[];for await(const [k,h] of d.entries()){if(h.kind==='file')l.push({nombre:k,ruta:pre+k,abre:()=>h.getFile()});else if(n<1&&k!=='Informes')l.push(...await listaDir(h,pre+k+'/',n+1))}return l}
async function importa(l){const av=[],r={tickets:0,fotos:0};
  for(const pot of [false,true]){const c=l.filter(x=>(pot?/potencial/i.test(x.nombre):/client/i.test(x.nombre)&&!/potencial/i.test(x.nombre))&&!/^[~.]/.test(x.nombre)),x=c.find(x=>/\.xlsx$/i.test(x.nombre))||c.find(x=>/\.(csv|txt)$/i.test(x.nombre)),que=pot?'clientes potenciales':'clientes';
    if(!x){if(c.length)av.push(`Guarda la lista de ${que} como .xlsx.`);continue}
    try{const file=await x.abre(),firma=['f2',file.name,file.size,file.lastModified].join('|');if(hecho.listas[que]===firma&&[...clientes.values()].some(c=>!!c.pot===pot))continue;const f=await leeLista(file,pot);if(!f.length)throw new Error('vacía');await ponClientes(f,pot);hecho.listas[que]=firma;r[que]=f.length}catch(e){console.error(e);av.push(`No he podido leer la lista de ${que}.`)}}
  const ds=[];for(const x of l.filter(x=>/\.json$/i.test(x.nombre)&&!/^[~.]/.test(x.nombre)))try{const d=JSON.parse(await(await x.abre()).text());if(d.app==='mis-gastos')ds.push(d)}catch(e){console.error(e);av.push(`${x.nombre} está dañado.`)}
  const vacio=!gastos.size,bor=new Set([...(aj.borrados||[]),...ds.flatMap(d=>d.borrados||[])]);
  if(ds.length){aj.borrados=[...bor].slice(-3000);if(vacio)Object.assign(aj,ds.sort((a,b)=>a.mes.localeCompare(b.mes)).at(-1).ajustes);
    const vivas=new Set(ds.flatMap(d=>d.gastos).filter(g=>!bor.has(g.id)).map(g=>g.hoja));
    for(const [k,m] of [['hojas',hojas],['dias',dias],['clientes',clientes]])for(const v of ds.flatMap(d=>d[k]||[]))if(!(k==='hojas'&&bor.has(v.id)&&!vivas.has(v.id))&&(!m.has(v.id)||k!=='clientes'&&(v.mod||0)>(m.get(v.id).mod||0))){await pon(k,v);m.set(v.id,v)}
    const mejor=new Map;for(const {foto,...g} of ds.flatMap(d=>d.gastos))if(!bor.has(g.id)&&(g.mod||0)>(mejor.get(g.id)?.mod??-1))mejor.set(g.id,g);
    for(const g of mejor.values()){const y=gastos.get(g.id);if(y&&(y.mod||0)>=(g.mod||0))continue;
      if(y){const n={...g,mini:y.mini};
        /* la otra copia sigue sin foto, pero aquí ya se le hizo */
        if(g.manual&&!y.manual){delete n.manual;delete n.sinTicket;for(const k of ['ancho','alto','esq'])n[k]=y[k]}
        await pon('gastos',n);gastos.set(g.id,n);const c=JSON.stringify(y.esq)!==JSON.stringify(n.esq)&&await trae('fotos',g.id);if(c)await ponRecorte(g.id,await lienzoDe(g.id),g.esq||TODO,true,true);continue}
      $('estCar').textContent=`Recuperando ticket ${++r.tickets}…`;await pon('gastos',g);gastos.set(g.id,g)}
    /* la hoja vacía que se crea al instalar sobra si ya venía otra con el mismo nombre */
    for(const h of [...hojas.values()])if(!deHoja(h.id).length&&[...hojas.values()].some(o=>o.id!==h.id&&o.nombre===h.nombre&&deHoja(o.id).length)){await quita('hojas',h.id);hojas.delete(h.id)}
    if(!hojas.has(aj.hoja)||vacio&&!deHoja().length)aj.hoja=[...gastos.values()].sort(orden).at(-1)?.hoja||null;await guardaAj()}
  /* las fotos van aparte de los datos: así también llegan a los tickets que se leyeron antes sin ellas, y una foto dañada no corta el resto */
  await miraFotos();const conFoto=[...noFoto].map(id=>{const g=gastos.get(id);return[id,g&&(l.find(x=>x.nombre===nomFoto(g))||l.find(x=>x.nombre.endsWith(marca(id))))]}).filter(([,x])=>x);let i=0;
  for(const [id,x] of conFoto){$('estCar').textContent=`Recuperando foto ${++i} de ${conFoto.length}…`;
    try{const orig=await(await x.abre()).arrayBuffer(),c=await aLienzo(new Blob([orig],{type:'image/jpeg'}),2200);if(!gastos.has(id))continue;await pon('fotos',{id,orig});noFoto.delete(id);r.fotos++;guardaMem(id,c);await ponRecorte(id,c,gastos.get(id)?.esq||TODO,true,true)}
    catch(e){if(e?.name==='QuotaExceededError'){av.push('No queda espacio en el móvil para más fotos.');break}console.error(e);av.push(`No he podido leer la foto ${x.nombre}.`)}}
  /* lo que ya está en la carpeta no se vuelve a guardar */
  for(const g of gastos.values()){const x=l.find(x=>x.nombre.endsWith(marca(g.id)));if(x){const p=x.ruta.split('/').slice(-2);hecho.fotos[g.id]=DIRECTA?p.join('/'):(/^\d{4}-\d{2}$/.test(p[0])&&p[1]?p[0]:mesDe(g))+'/'+x.nombre}}
  if(!DIRECTA)for(const d of ds){const h=hojas.get(d.hoja);if(!h||hecho.hojas[h.id]!==undefined)continue;
    const k=g=>g.id+'|'+g.mod,en=new Set(d.gastos.map(k)),aqui=deHoja(h.id).filter(g=>g.ok);if(en.size===aqui.length&&aqui.every(g=>en.has(k(g))))hecho.hojas[h.id]=firmaHoja(h)}
  await guardaHecho();
  const t=[];if(r.clientes)t.push(`${r.clientes} clientes`);if(r['clientes potenciales'])t.push(`${r['clientes potenciales']} clientes potenciales`);if(r.tickets)t.push(r.tickets===1?'1 ticket':`${r.tickets} tickets`);if(r.fotos)t.push(r.fotos===1?'1 foto':`${r.fotos} fotos`);
  const sf=sinFotos();if(sf)av.push(txtFaltan(sf)+'.');return (t.length?'Leído: '+t.join(', ')+'. ':'No hay nada nuevo en la carpeta. ')+av.join(' ')}
async function leeYa(l){$('estCar').textContent='Leyendo la carpeta…';let t;try{t=await importa(l)}catch(e){console.error(e);t='No he podido leer la carpeta. Inténtalo otra vez.'}$('estCar').textContent=t;pintaAj();pinta();preparaHoja();return t}
const enSerie=fn=>cadena=cadena.then(fn).catch(falla);
const leeDir=()=>enSerie(async()=>{await leeYa(await listaDir(dir));dirListo=true;dirError=''}).then(sinc);

$('carElige').onclick=async()=>{let d;try{d=await showDirectoryPicker({id:'mis-gastos',mode:'readwrite'})}catch(e){if(e.name!=='AbortError'){console.error(e);$('estCar').textContent='No se puede usar esa carpeta. Crea una llamada «Mis gastos» dentro de Documentos y elígela.'}return}
  dirListo=false;await cadena;if(!dir||!await dir.isSameEntry(d).catch(()=>false))hecho={id:'hecho',fotos:{},hojas:{},rutas:{},desde:{},listas:{},nuevas:hecho.nuevas};dir=d;await pon('ajustes',{id:'carpeta',h:d,nombre:d.name});await leeDir()};
$('carLee').onclick=()=>{if(!DIRECTA)$('fCarpeta').click();else if(dir)reconecta()};
$('carArch').onclick=()=>$('fSueltos').click();
$('fCarpeta').onchange=$('fSueltos').onchange=e=>{const l=[...e.target.files].map(a=>({nombre:a.name,ruta:a.webkitRelativePath||a.name,abre:async()=>a}));e.target.value='';if(l.length)enSerie(()=>leeYa(l))};
async function reconecta(){try{if(await dir.requestPermission({mode:'readwrite'})!=='granted'){$('estCar').textContent='Sin permiso no puedo guardar en la carpeta.';return}await leeDir()}catch(e){falla(e)}}
async function arrancaCarpeta(){hecho={...hecho,...(await trae('ajustes','hecho')||{})};await miraFotos();hechoListo=true;pinta();
  if(DIRECTA){const c=await trae('ajustes','carpeta');dir=c?.h||null;if(dir&&await dir.queryPermission({mode:'readwrite'}).catch(()=>'')==='granted')await leeDir()}pintaCarpeta()}

/* --- guardar una hoja, a mano (iPhone) --- */
const LOTE=30;
async function preparaHoja(pref){lote=null;$('carGuarda').disabled=true;if(DIRECTA||!hechoListo)return;const hs=ordenHojas().filter(h=>hojaPend(h)||deHoja(h.id).some(g=>g.ok)),pide=pref||(dentro?aj.hoja:$('carHoja').value);$('carHojas').hidden=!hs.length;if(!hs.length)return;
  $('carHoja').innerHTML=hs.map(h=>`<option value="${esc(h.id)}">${esc(h.nombre)}${hojaPend(h)?' (sin guardar)':''}</option>`).join('');const h=hs.find(h=>h.id===pide)||hs.find(hojaPend)||hs[0];$('carHoja').value=h.id;await montaLote(h.id)}
async function montaLote(id,desde=0){lote=null;$('carGuarda').disabled=true;const h=hojas.get(id);if(!h)return;const nuevo=hojaPend(h),p=nuevo?pendientes(id):deHoja(id).filter(g=>g.ok&&!g.manual&&!noFoto.has(g.id)).sort(orden),gs=p.slice(desde,desde+LOTE),t=firmaHoja(h),a=[{filename:nomArch(h)+'.json',data:new Blob([datosHoja(h)],{type:'application/json'})}],fotos={};
  for(const g of gs){const v=await trae('fotos',g.id);if(v){a.unshift({filename:nomFoto(g),data:new Blob([v.orig],{type:'image/jpeg'})});fotos[g.id]=ruta(g)}}
  if($('carHoja').value!==id)return;lote={h:id,a,t,fotos,resto:p.length>desde+gs.length,sigue:nuevo?0:desde+gs.length};const n=a.length-1;$('carGuarda').textContent=nuevo?`Guardar ${n===0?'cambios':n===1?'1 foto y datos':n+' fotos y datos'}`:`Volver a guardar${p.length>LOTE?` (${desde+1} a ${desde+gs.length} de ${p.length})`:''}`;$('carGuarda').disabled=false}
$('carHoja').onchange=()=>montaLote($('carHoja').value);
const guardaLote=async()=>{const l=lote,di=t=>{$('estCar').textContent=t;if(!$('dAj').open)avisar(t==='Hecho.'?'':t)};if(!l)return;try{await comparte(...l.a)}catch(e){di(e?.name==='AbortError'?'No se ha guardado.':'No se ha podido abrir el menú de guardar. Inténtalo otra vez.');return}
  Object.assign(hecho.fotos,l.fotos);for(const id in l.fotos)delete hecho.nuevas[id];if(!l.resto)hecho.hojas[l.h]=l.t;await guardaHecho();di(l.resto?'Quedan fotos de esta hoja. Pulsa Guardar otra vez.':'Hecho.');if(l.resto&&l.sigue)await montaLote(l.h,l.sigue);else await preparaHoja(l.h);pinta()};
$('carGuarda').onclick=()=>guardaLote();
/* el lote suele estar ya montado: el iPhone solo abre el menú justo después del toque */
const guardaEsta=async id=>{if(lote?.h!==id){clearTimeout(espera);await preparaHoja(id)}if(lote?.h===id)await guardaLote()};
$('guardaHoja').onclick=()=>guardaEsta(aj.hoja);

function pintaCarpeta(){const n=DIRECTA?pendientes().length:0,sf=sinFotos(),at=atrasadas();let t='',b='';
  $('carElige').hidden=!DIRECTA;$('carElige').textContent=dir?'Cambiar de carpeta':'Elegir carpeta';$('carElige').classList.toggle('pri',!dir);$('carLee').hidden=DIRECTA&&!dir;$('carLee').textContent=DIRECTA&&!dirListo?'Conectar la carpeta':'Leer la carpeta';$('carArch').hidden=DIRECTA;
  if(DIRECTA){if(!dir){t='Elige la carpeta donde se guarda todo.';b='Elegir carpeta'}else if(!dirListo){t=dirError||`Conecta la carpeta «${dir.name}» para guardar en ella.`;b='Conectar'}
    $('carEst').textContent=dirListo?`Carpeta «${dir.name}» conectada. ${n?`Guardando ${n} fotos…`:sf?'':'Todo guardado.'}`:t;
    if(dirListo&&sf){t=txtFaltan(sf)+' en este móvil. Copia las fotos en la carpeta y vuelve a leerla.';b='Leer';$('carEst').textContent+=t}}
  else{if(at.length){const dd=Math.floor((Date.now()-hecho.desde[at[0]])/864e5);t=`«${hojas.get(at[0]).nombre}» lleva ${dd} días con cambios sin guardar.${at.length===2?' Hay otra hoja igual.':at.length>2?` Hay otras ${at.length-1} hojas igual.`:''}`;b='Guardar'}
    if(sf){t=(t?t+' ':'')+txtFaltan(sf)+' en esta app. Guarda las fotos en la carpeta desde donde hiciste los tickets y pulsa «Leer la carpeta» en Ajustes.';b=b||'Ajustes'}
    const sg=Object.keys(hecho.desde).length;$('carEst').textContent=(t||(!gastos.size||!hechoListo?'':sg?sg===1?'Hay 1 hoja con cambios sin guardar.':`Hay ${sg} hojas con cambios sin guardar.`:'Todo guardado en tu carpeta.'))+' Se guarda cuando pulsas «Guardar» en cada hoja. Si pasan 7 días sin hacerlo, la app te avisa. En el menú, elige tu atajo «Guardar gastos», o «Guardar en Archivos» y la carpeta «Mis gastos».'}
  $('carAviso').hidden=!b;$('carTxt').textContent=t;$('carBoton').textContent=b}
$('carBoton').onclick=()=>{if(DIRECTA&&dir)reconecta();else if(DIRECTA)$('carElige').click();else{const [id]=atrasadas();if(id)guardaEsta(id);else $('abrirAjustes').click()}};

/* ================= arranque ================= */
async function cargaTodo(){const m=async n=>new Map((await todos(n)).map(x=>[x.id,x]));[gastos,hojas,clientes,dias]=await Promise.all(['gastos','hojas','clientes','dias'].map(m));aj={...aj,...(await trae('ajustes','general')||{})};
  delete aj.clave;delete aj.uso}
/* versión nueva: recién abierta y sin haber tocado nada se aplica sola; si ya se está usando, avisa para no cortar una foto o un ticket a medias */
let tocada=false;addEventListener('pointerdown',()=>{tocada=true},{capture:true,once:true});
async function actualizaciones(){
  const sw=navigator.serviceWorker,habia=!!sw.controller,r=await sw.register('sw.js');let recarga=false;
  const aplica=()=>{recarga=true;r.waiting?.postMessage('actualiza')};
  sw.addEventListener('controllerchange',()=>{if(recarga)location.reload()});
  const ver=()=>{if(!r.waiting||!habia)return;$('nueva').hidden=false;if(!tocada&&!document.querySelector('dialog[open]')&&!work.size)aplica()};
  const sigue=w=>w?.addEventListener('statechange',ver);
  ver();sigue(r.installing);r.addEventListener('updatefound',()=>sigue(r.installing));
  $('actualizar').onclick=aplica;
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)r.update().catch(()=>{})});
  $('buscaVer').onclick=async()=>{const di=t=>$('estVer').textContent=t;di('Buscando…');
    try{await r.update();const w=r.installing;if(w){di('Descargando la versión nueva…');await new Promise((ok,no)=>w.addEventListener('statechange',()=>{if(w.state==='installed')ok();else if(w.state==='redundant')no(new Error('sw'))}))}
      if(r.waiting){di('Actualizando…');aplica()}else di(`Tienes la última versión, la ${APP_VERSION}.`)}catch(e){console.error(e);di('No se ha podido comprobar. Mira si tienes conexión.')}}}

(async()=>{
  try{bd=await abreBD();await cargaTodo();history.replaceState(null,'')}catch(e){console.error(e);avisar('No se puede abrir la base de datos. Si estás en navegación privada, sal de ella y vuelve a abrir la app.');return}
  navigator.storage?.persist?.().catch(()=>{});const inst=matchMedia('(display-mode: standalone)').matches||navigator.standalone;$('instala').hidden=!!inst||gastos.size>0;if(hojas.has(aj.hoja))entraHoja(aj.hoja);else pinta();arrancaCarpeta().then(()=>preparaHoja());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)pintaCarpeta()});
  if('serviceWorker'in navigator)try{await actualizaciones()}catch(e){console.error(e)}
})();
