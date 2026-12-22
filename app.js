const DB_NAME='PerfumeArchiveDB', STORE='perfumes';
let db, page='home', editing=null, formVersion=0;
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function openDB(){return new Promise((resolve,reject)=>{let r=indexedDB.open(DB_NAME,1);r.onupgradeneeded=()=>{let d=r.result;if(!d.objectStoreNames.contains(STORE)){let st=d.createObjectStore(STORE,{keyPath:'id',autoIncrement:true});st.createIndex('name','name')}};r.onsuccess=()=>{db=r.result;resolve()};r.onerror=()=>reject(r.error)})}
function all(){return new Promise((res,rej)=>{let r=db.transaction(STORE).objectStore(STORE).getAll();r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function save(item){return new Promise((res,rej)=>{
  let record={...item},tx=db.transaction(STORE,'readwrite'),st=tx.objectStore(STORE);
  tx.oncomplete=()=>res();tx.onabort=()=>rej(tx.error||new Error('Сохранение отменено'));tx.onerror=()=>rej(tx.error||new Error('Ошибка базы данных'));
  // An auto-increment store requires the key property to be ABSENT on creation.
  if(record.id==null){delete record.id;st.add(record)}else{st.put(record)}
})}
function remove(id){return new Promise((res,rej)=>{let tx=db.transaction(STORE,'readwrite');tx.oncomplete=()=>res();tx.onabort=()=>rej(tx.error);tx.onerror=()=>rej(tx.error);tx.objectStore(STORE).delete(Number(id))})}
const val=id=>document.getElementById(id)?.value.trim()||'';
function message(e){return e?.name==='QuotaExceededError'?'Недостаточно места для сохранения. Освободи место в памяти телефона, не удаляя данные приложения.':'Не удалось выполнить действие. Попробуй ещё раз. '+(e?.message||'')}
function setPage(p){page=p;document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===p));render().catch(e=>alert(message(e)))}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>setPage(b.dataset.page));
async function render(){let items=await all(),owned=items.filter(x=>x.status==='Есть в коллекции').length,brands=new Set(items.map(x=>x.brand).filter(Boolean));
let title={home:'Твоя коллекция',collection:'Моя коллекция',wishlist:'Хочу купить',favorites:'Избранное',stats:'Статистика'}[page],html='';
if(page==='home'){html=`<section class="hero"><h1>Твоя парфюмерная коллекция</h1><p class="muted" style="font-size:11px">Версия 3.7</p><div class="stats"><div class="stat"><b>${items.length}</b><span>АРОМАТОВ</span></div><div class="stat"><b>${owned}</b><span>В КОЛЛЕКЦИИ</span></div><div class="stat"><b>${brands.size}</b><span>БРЕНДОВ</span></div></div></section><div class="actions"><button class="btn primary" onclick="formOpen()">＋ Добавить аромат</button><button class="btn" onclick="setPage('collection')">Открыть коллекцию</button></div><h2>Недавно добавленные</h2>${cards(items.slice().sort((a,b)=>b.created-a.created).slice(0,4))}`}
else if(page==='stats'){html=`<h1>${title}</h1><div class="stats">${[['Всего ароматов',items.length],['Брендов',brands.size],['Избранное',items.filter(x=>x.favorite).length],['Хочу купить',items.filter(x=>x.status==='Хочу купить').length]].map(x=>`<div class="stat"><b>${x[1]}</b><span>${x[0].toUpperCase()}</span></div>`).join('')}</div><h2>Распределение по полу</h2>${['Женский','Мужской','Унисекс'].map(g=>`<div class="detailrow">${g}<b style="float:right;display:inline">${items.filter(x=>x.gender===g).length}</b></div>`).join('')}`}
else{let filtered=items.filter(x=>page==='wishlist'?x.status==='Хочу купить':page==='favorites'?x.favorite:true);html=`<h1>${title}</h1><div class="actions"><button class="btn primary" onclick="formOpen()">＋ Добавить аромат</button></div><div class="toolbar"><input id="search" placeholder="Поиск по бренду, названию или нотам"><select id="sort"><option value="new">Сначала новые</option><option value="brand">По бренду</option><option value="name">По названию</option><option value="rating">По оценке</option></select></div><div id="results">${cards(filtered.slice().sort((a,b)=>b.created-a.created))}</div>`}
$('#app').innerHTML=html;if($('#search')){$('#search').oninput=()=>filterCards();$('#sort').onchange=()=>filterCards()}
}
async function filterCards(){let items=await all(),search=$('#search'),result=$('#results');if(!search||!result)return;let q=search.value.toLowerCase(),sort=$('#sort').value;items=items.filter(x=>(page==='wishlist'?x.status==='Хочу купить':page==='favorites'?x.favorite:true)&&([displayName(x),x.brand,x.name,x.original,x.top,x.middle,x.base,x.notes].join(' ').toLowerCase().includes(q)));if(sort==='brand')items.sort((a,b)=>(a.brand||'').localeCompare(b.brand||'')||(a.name||'').localeCompare(b.name||''));if(sort==='name')items.sort((a,b)=>(a.name||'').localeCompare(b.name||''));if(sort==='rating')items.sort((a,b)=>(b.rating||0)-(a.rating||0));if(sort==='new')items.sort((a,b)=>b.created-a.created);result.innerHTML=cards(items)}
function displayName(x){return [x.brand,x.name].map(v=>String(v??'').trim()).filter(Boolean).join(' - ')}
function parsePerfumeName(value,existing){
 const full=String(value??'').trim();
 if(existing&&full===displayName(existing))return {brand:existing.brand||'',name:existing.name||''};
 const sep=/\s+[-–—]\s+/.exec(full);
 if(sep){
   const brand=full.slice(0,sep.index).trim(),name=full.slice(sep.index+sep[0].length).trim();
   if(brand&&name)return {brand,name};
 }
 return {brand:'',name:full};
}
// Disable the browser's native coloured tap overlay, preserving accessible keyboard focus.
if(document.head&&document.createElement){
  const tapStyle=document.createElement('style');
  tapStyle.textContent=`
    .card,.card *{-webkit-tap-highlight-color:transparent}
    .card:active,.card.is-pressed{
      outline:2px solid #fff;outline-offset:1px;
      border-radius:0;
    }
    .card:has(:focus-visible){outline:2px solid #fff;outline-offset:1px}
  `;
  document.head.appendChild(tapStyle);
}
function openCard(event,id){
  const card=event.currentTarget?.closest('.card');
  if(!card)return detail(id);
  if(card.classList.contains('is-pressed'))return;
  card.classList.add('is-pressed');
  setTimeout(()=>{card.classList.remove('is-pressed');detail(id).catch(e=>alert(message(e)))},110);
}
function cards(items){if(!items.length)return '<div class="empty">Пока здесь пусто.<br>Добавь первый аромат в свой архив.</div>';return `<div class="cards">${items.map(x=>`<article class="card" style="cursor:pointer" onclick="openCard(event,${Number(x.id)})">${cardPhotos(x)}<div class="cardbody"><h3 style="overflow-wrap:anywhere">${esc(displayName(x))}</h3>${x.gender?`<span class="tag">${esc(x.gender)}</span>`:''}<div class="cardfoot"><span>★ ${esc(x.rating||'—')}</span><button class="btn small" onclick="event.stopPropagation();openCard(event,${Number(x.id)})">Подробнее</button></div></div></article>`).join('')}</div>`}
function bottleImage(data,label,style=''){return data?`<img src="${esc(data)}" alt="${esc(label)}" style="width:100%;height:100%;object-fit:contain;display:block;${style}">`:`<div style="font-size:11px;color:var(--muted);text-align:center;padding:8px">${esc(label)}<br>Нет фото</div>`}
function cardPhotos(x){
 return `<div class="photo">${x.photo?bottleImage(x.photo,'Фото моего аромата'):'ФОТО АРОМАТА'}</div>`;
}
function detailPhotos(x){
 if(!x.originalPhoto&&!x.original)return x.photo?`<img class="detailphoto" src="${esc(x.photo)}" alt="Фото аромата">`:'';
 return `<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:12px">${[[x.photo,'Мой аромат',displayName(x)],[x.originalPhoto,'Похож на',x.original||'']].map(([data,label,name])=>`<div style="min-width:0;text-align:center"><div style="height:180px;background:#fff;border-radius:12px;overflow:hidden;display:flex;align-items:center;justify-content:center">${bottleImage(data,label)}</div><b style="font-size:12px;display:block;margin-top:6px">${label}</b><span class="muted" style="font-size:12px;overflow-wrap:anywhere">${esc(name)}</span></div>`).join('')}</div>`;
}
function photoField(id,label,data){return `<div class="full"><label for="${id}">${label}</label><input id="${id}" type="file" accept="image/*"><img id="${id}Preview" class="preview" style="${data?'':'display:none'}" src="${esc(data)}" alt="${esc(label)}"><button id="${id}Clear" type="button" class="btn small" style="margin-top:5px;${data?'':'display:none'}">Убрать фотографию</button><p id="${id}Message" class="notice" role="status" aria-live="polite"></p></div>`}
function opts(arr,selected){return arr.map(x=>`<option ${x===selected?'selected':''}>${esc(x)}</option>`).join('')}
function field(id,label,value='',attrs='',full=true){return `<div${full?' class="full"':''}><label for="${id}">${label}</label><input id="${id}" value="${esc(value)}" ${attrs}></div>`}
function selectField(id,label,arr,selected){return `<div><label for="${id}">${label}</label><select id="${id}">${opts(arr,selected)}</select></div>`}
async function formOpen(id=null){
  let version=++formVersion;editing=id;$('#modal').classList.add('show');$('#sheet').innerHTML='<p>Загрузка…</p>';
  try{
  let existing=(await all()).find(x=>x.id===id);if(version!==formVersion)return;
  $('#sheet').innerHTML=`<div class="sheethead"><h2>${existing?'Редактировать аромат':'Новый аромат'}</h2><button class="close" onclick="closeModal()">×</button></div><form id="perfForm"><div class="gridform">
  ${field('name','Аромат',existing?displayName(existing):'','required placeholder="Например, Afnan - 9 PM"')}
  ${photoField('photo','Фото моего аромата',existing?.photo||'')}
  ${selectField('gender','Пол',['Женский','Мужской','Унисекс'],existing?.gender||'Унисекс')}
  ${selectField('type','Тип аромата',['Оригинал','Клон','Вдохновлённый аромат','Самостоятельная композиция'],existing?.type||'Оригинал')}
  ${selectField('status','Статус',['Есть в коллекции','Хочу купить','Закончился'],existing?.status||'Есть в коллекции')}
  ${selectField('concentration','Концентрация',['Не указана','Parfum','Extrait de Parfum','Eau de Parfum','Eau de Toilette','Eau de Cologne'],existing?.concentration||'Не указана')}
  ${field('original','Похож на',existing?.original||'','placeholder="Бренд и название похожего аромата"')}
  ${photoField('originalPhoto','Фото похожего аромата (необязательно)',existing?.originalPhoto||'')}
  ${field('top','Верхние ноты',existing?.top||'','placeholder="Вишня, миндаль..."')}
  ${field('middle','Средние ноты',existing?.middle||'')}
  ${field('base','Базовые ноты',existing?.base||'')}
  ${field('notes','Аккорды и семейство',existing?.notes||'','placeholder="Ваниль, гурманский, древесный..."')}
  ${field('rating','Оценка (1–10)',existing?.rating||'','type="number" min="1" max="10" step="0.1"',false)}
  ${field('longevity','Стойкость (1–10)',existing?.longevity||'','type="number" min="1" max="10" step="0.1"',false)}
  ${field('sillage','Шлейф (1–10)',existing?.sillage||'','type="number" min="1" max="10" step="0.1"',false)}
  <div class="full"><label for="review">Личный отзыв</label><textarea id="review" placeholder="Твои впечатления от аромата...">${esc(existing?.review||'')}</textarea></div>
  <div class="full"><label><input id="favorite" type="checkbox" style="width:auto" ${existing?.favorite?'checked':''}> Добавить в избранное</label></div>
  </div><p id="formMessage" class="notice" role="status" aria-live="polite"></p><div class="actions"><button class="btn primary" id="saveButton" type="submit">Сохранить аромат</button><button class="btn" type="button" onclick="closeModal()">Отмена</button></div><p class="notice">Фотографии и записи сохраняются в памяти браузера. Не очищай данные сайта.</p></form>`;
  function bindPhoto(id,initial){
    let state={data:initial||'',pending:Promise.resolve(),failed:false,request:0};
    let input=$('#'+id),preview=$('#'+id+'Preview'),clear=$('#'+id+'Clear'),info=$('#'+id+'Message');
    input.onchange=e=>{let file=e.target.files[0];if(!file)return;let request=++state.request;state.failed=false;info.textContent='Подготовка фотографии…';clear.style.display='';state.pending=compress(file).then(data=>{if(version!==formVersion||request!==state.request)return;state.data=data;preview.src=data;preview.style.display='block';info.textContent=''}).catch(()=>{if(version!==formVersion||request!==state.request)return;state.failed=true;info.textContent='Не удалось открыть фотографию. Выбери другое изображение или убери его.'})};
    clear.onclick=()=>{state.request++;state.data='';state.failed=false;state.pending=Promise.resolve();input.value='';preview.removeAttribute('src');preview.style.display='none';clear.style.display='none';info.textContent=''};
    return state;
  }
  let ownPhoto=bindPhoto('photo',existing?.photo),originalPhoto=bindPhoto('originalPhoto',existing?.originalPhoto);
  $('#perfForm').onsubmit=async e=>{e.preventDefault();let button=$('#saveButton'),info=$('#formMessage');if(button.disabled)return;if(!val('name')){info.textContent='Укажи название аромата.';return}button.disabled=true;button.textContent='Сохраняю…';info.textContent='';let photoControls=['photo','photoClear','originalPhoto','originalPhotoClear'].map(id=>$('#'+id));photoControls.forEach(el=>el.disabled=true);
    try{await Promise.all([ownPhoto.pending,originalPhoto.pending]);if(version!==formVersion)return;if(ownPhoto.failed||originalPhoto.failed)throw new Error('Выбери другую фотографию или убери её.');
    let item={...existing,...parsePerfumeName(val('name'),existing),gender:val('gender'),type:val('type'),status:val('status'),original:val('original'),concentration:val('concentration'),top:val('top'),middle:val('middle'),base:val('base'),notes:val('notes'),rating:val('rating'),longevity:val('longevity'),sillage:val('sillage'),review:val('review'),photo:ownPhoto.data,originalPhoto:originalPhoto.data,favorite:$('#favorite').checked,created:existing?.created||Date.now()};
    await save(item);if(version!==formVersion)return;closeModal();setPage(item.status==='Хочу купить'?'wishlist':'collection');
    }catch(error){if(version===formVersion){info.textContent=message(error);button.disabled=false;photoControls.forEach(el=>el.disabled=false);button.textContent='Сохранить аромат'}}
  };
  }catch(e){if(version===formVersion)$('#sheet').innerHTML=`<p>${esc(message(e))}</p><button class="btn" onclick="closeModal()">Закрыть</button>`}
}
function compress(file){return new Promise((resolve,reject)=>{let img=new Image(),url=URL.createObjectURL(file);img.onload=()=>{try{let c=document.createElement('canvas'),scale=Math.min(1,1000/Math.max(img.width,img.height));c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));let ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);resolve(c.toDataURL('image/jpeg',.78))}catch(e){reject(e)}finally{URL.revokeObjectURL(url)}};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Ошибка чтения фотографии'))};img.src=url})}
function closeModal(){formVersion++;$('#modal').classList.remove('show')}
async function detail(id){let x=(await all()).find(x=>x.id===id);if(!x)return;$('#modal').classList.add('show');$('#sheet').innerHTML=`<div class="sheethead"><div style="min-width:0"><h2 style="overflow-wrap:anywhere">${esc(displayName(x))}</h2></div><button class="close" onclick="closeModal()">×</button></div><div class="detail">${detailPhotos(x)}<p class="muted">${esc(x.gender||'')}</p>${[['Тип',x.type],['Концентрация',x.concentration],['Верхние ноты',x.top],['Средние ноты',x.middle],['Базовые ноты',x.base],['Аккорды',x.notes],['Стойкость',x.longevity],['Шлейф',x.sillage],['Оценка',x.rating],['Статус',x.status],['Личный отзыв',x.review]].filter(a=>a[1]).map(a=>`<div class="detailrow"><b>${esc(a[0])}</b>${esc(a[1])}</div>`).join('')}</div><div class="actions"><button class="btn primary" onclick="closeModal();formOpen(${Number(x.id)})">Редактировать</button><button class="btn" onclick="toggleFav(${Number(x.id)})">${x.favorite?'Убрать из избранного':'В избранное'}</button><button class="btn" onclick="deleteItem(${Number(x.id)})">Удалить</button></div>`}
async function toggleFav(id){try{let x=(await all()).find(x=>x.id===id);if(!x)return;x.favorite=!x.favorite;await save(x);closeModal();await render()}catch(e){alert(message(e))}}
async function deleteItem(id){if(confirm('Удалить этот аромат?')){try{await remove(id);closeModal();await render()}catch(e){alert(message(e))}}}
async function init(){try{await openDB();await render()}catch(e){$('#app').innerHTML='<div class="empty">Не удалось открыть хранилище. Проверь, что браузер разрешает хранение данных сайта.</div>'}}
init();
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>reg.update()).catch(()=>{}));
