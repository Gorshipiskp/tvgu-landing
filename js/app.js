'use strict';
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const icon = key => '<svg class="icon" aria-hidden="true"><use href="#'+key+'"/></svg>';
const external = 'target="_blank" rel="noopener"';

function read(key) {
  try {
    const list = JSON.parse(localStorage.getItem('tvgu.2026.'+key));
    if (Array.isArray(list)) return list;
  } catch {}
  return [];
}
function save(key, list) {
  try {
    localStorage.setItem('tvgu.2026.'+key, JSON.stringify(list));
    return true;
  } catch { return false; }
}

const menu = $('.menu');
function toggleMenu(show) {
  menu.setAttribute('aria-expanded', show);
  $('#nav').classList.toggle('open', show);
}
menu.onclick = () => toggleMenu(menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', event => {
  if (!event.target.closest('.menu')) toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && $('#nav').classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
});
$('header').addEventListener('focusout', event => {
  if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) toggleMenu(false);
});
$$('[data-open]').forEach(button => button.onclick = () => {
  if (button.dataset.open === 'filters') initFilters(current);
  const el = $('#'+button.dataset.open);
  if ($('#nav').classList.contains('open')) menu.focus();
  el.showModal();
  el.scrollTop = 0;
});
$$('dialog').forEach(el => {
  el.addEventListener('click', event => {
    if (event.target === el || event.target.closest('[data-close]')) el.close();
  });
});

const blank = () => ({exams:[],form:'',degree:'',budget:false});
let current = blank();
let category = -1;
let limit = 6;
let onlySaved = false;
let selected = -1;
const favorites = new Set(read('favorites').filter(id => programs.some(item => item.id === id)));
const preferences = $('#preferences');
const formInput = preferences.elements;
const query = $('#query');
const cards = $('#cards');
const savedButton = $('#my-list');
const fieldButtons = $('#fields');
const isExtra = key => key === 'y' || key === 'w';
const normalize = str => str.toLowerCase().replaceAll('ё','е').replaceAll('айти','it').trim();
const terms = item => normalize([item.title, item.profile, item.tags, item.code, item.code.replaceAll('.',''), item.degree, fields[item.area]].join(' '));
const searchIndex = programs.map(terms);
const years = value => (value < 5 ? '4 года' : '5 лет') + (value % 1 ? ' 6 месяцев' : '');
function matchesExams(groups, selectedSubjects) {
  if (!selectedSubjects.length) return true;
  // Один дополнительный предмет — исследуем варианты, два и больше — полный подбор.
  if (selectedSubjects.length === 1) return groups.some(group => group.includes(selectedSubjects[0]));
  return groups.every(group => group.some(key => isExtra(key) || key === 'r' || selectedSubjects.includes(key)));
}
function results(filters) {
  const tokens = normalize(query.value).split(/\s+/);
  return programs.map((item, index) => index).filter(index => {
    const item = programs[index];
    return (!onlySaved || favorites.has(item.id))
      && (category < 0 || item.area === category)
      && (!filters.budget || item.state > 0)
      && (!filters.degree || filters.degree === item.degree)
      && (filters.form === '' || filters.form === String(item.form))
      && tokens.every(term => searchIndex[index].includes(term))
      && matchesExams(item.groups, filters.exams);
  });
}
function examLine(item) {
  const compact = {r:'Русский',m:'Математика',f:'Иностранный'};
  return [...item.groups].sort((a,b) => a.length - b.length)
    .map(group => group.map(key => compact[key] || subjects[key]).join(' / ')).join(' + ');
}
function places(n) {
  if (n % 100 >= 11 && n % 100 <= 14) return 'мест';
  return n % 10 === 1 ? 'место' : [2,3,4].includes(n%10) ? 'места' : 'мест';
}
function funding(item) {
  return item.state ? item.state + ' ' + places(item.state) + ' на бюджете' : 'Только платно';
}
function heart(index, wide = false) {
  const item = programs[index];
  const saved = favorites.has(item.id);
  const action = saved ? 'Убрать из избранного' : 'В избранное';
  return '<button class="favorite '+(wide?'btn secondary':'')+'" data-save="'+index+'" aria-pressed="'+saved+'" aria-label="'+action+' — '+item.profile+'">'+icon('heart')+(wide?action:'')+'</button>';
}
const drawings = [
  '<path d="M7 6 1 12l6 6M17 6l6 6-6 6M14 3 10 21"/>',
  '<path d="M9 2h6m-5 0v7l-7 11q0 2 2 2h14q2 0 2-2L14 9V2M7 14q2-2 5 0t5 0m-6 4h.3"/>',
  '<circle cx="10" cy="7" r="4"/><path d="M2 21v-2a7 6 0 0 1 14 0v2m1-18a4 4 0 0 1 0 8m1 3q4 1 4 7"/>',
  '<path d="M3 3v18h19M8 16v-6m6 6V5m6 11V8"/>',
  '<path d="M4 3h12l5 5v10a3 3 0 1 1-6 0V3M4 3v15q0 3 3 3h11M8 8h3m-3 5h3m-3 4h3"/>',
  '<path d="M2 5q6-3 10 1 4-4 10-1v15q-6-3-10 1-4-4-10-1zM12 6v15"/>'
];
function card(index) {
  const item = programs[index];
  return `<article class="card tint-${item.area}">
    <div class="card-meta"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${drawings[item.area]}</svg>${item.code} · ${item.degree}</div>
    ${heart(index)}
    <h3><button data-show="${index}">${item.title}</button></h3>
    <p>${item.profile}</p>
    <div class="card-end"><span>${forms[item.form]}</span> · ${funding(item)}</div>
    <div class="card-exams">${examLine(item)}</div>
  </article>`;
}
function refreshSaved() {
  $('#count').textContent = favorites.size;
  savedButton.setAttribute('aria-pressed', onlySaved);
}
function render(resetLimit = true) {
  if (resetLimit) limit = 6;
  const ids = results(current);
  const annotations = [...current.exams.map(id => subjects[id]),forms[current.form],current.degree,current.budget && 'Бюджет'].filter(Boolean);
  $('#badge').hidden = !annotations.length;
  $('#badge').textContent = annotations.length;
  refreshSaved();
  $$('#fields button').forEach(button => button.setAttribute('aria-pressed', category === Number(button.dataset.area)));
  $('.meta .reset').hidden = !(annotations.length || onlySaved || query.value || category >= 0);
  $('#found').textContent = 'Найдено вариантов: '+ids.length + (annotations.length ? '  ·  '+annotations.join(', ') : '');
  const first = resetLimit ? 0 : cards.children.length;
  cards.innerHTML = ids.slice(0,limit).map(card).join('');
  if (!query.matches(':focus')) Array.from(cards.children).slice(first,first+6).forEach((el,i)=>{
    el.style.setProperty('--stagger',(i*43)+'ms');
    el.classList.add('fresh');
  });
  $('#more').hidden = ids.length <= limit;
  $('#more').textContent = 'Показать ещё ' + Math.max(0,Math.min(6,ids.length-limit));
  $('#empty').hidden = !!ids.length;
  if (!ids.length) {
    const isBlank = onlySaved && favorites.size === 0;
    $('#empty h3').textContent = isBlank ? 'Здесь будут твои программы' : 'Подходящих программ не нашлось';
    $('#empty p').textContent = isBlank ? 'Нажимай на сердечко, чтобы вернуться к программе позже.' : 'Попробуй изменить предметы ЕГЭ, категорию или запрос.';
  }
}
fieldButtons.innerHTML = ['Все', ...fields].map((name,i) => '<button data-area="'+(i-1)+'">'+name+'</button>').join('');
fieldButtons.onclick = event => {
  const button = event.target.closest('button');
  if (button) { category = Number(button.dataset.area); render(); }
};
query.addEventListener('input', () => render());
savedButton.onclick = () => { onlySaved = !onlySaved; render(); };
$$('.reset').forEach(button => button.onclick = () => {
  category = -1; onlySaved = false; query.value = ''; current = blank(); render();
  query.focus({preventScroll:true});
  if (button.closest('#empty')) $('#programs').scrollIntoView();
});
$('#more').onclick = () => {
  const first = limit;
  limit += 6;
  render(false);
  const next = $$('#cards h3 button')[first];
  if (next) next.focus({preventScroll:true});
};

$('.choices').innerHTML = Object.entries(subjects).filter(([key]) => !isExtra(key)).map(([key, title]) =>
  '<label><input type="checkbox" name="exam" value="'+key+'" '+(key==='r'?'checked disabled':'')+'><span>'+title+'</span></label>').join('');
function initFilters(data) {
  $$('.choices input:not(:disabled)').forEach(input => input.checked = data.exams.includes(input.value));
  formInput.form.value = data.form;
  formInput.degree.value = data.degree;
  formInput.budget.checked = data.budget;
  previewCount();
}
function getPreferences() {
  return {
    exams:$$('.choices input:checked:not(:disabled)').map(input => input.value),
    form:formInput.form.value, degree:formInput.degree.value, budget:formInput.budget.checked
  };
}
function previewCount() {
  const data = getPreferences();
  const amount = results(data).length;
  $('#apply').textContent = amount ? 'Показать варианты ('+amount+')' : 'Применить фильтры';
  const info = ['Русский обязателен. Выбери ещё два предмета, чтобы проверить сочетание.',
    'Показываем программы с этим предметом. Добавь ещё один, чтобы проверить сочетание.'];
  $('#advice').textContent = (info[data.exams.length] || 'Показываем программы, для которых хватает выбранных предметов ЕГЭ. Дополнительные испытания — в карточке.') +
    ((onlySaved || query.value || category>=0) ? ' Учитываем также поиск и выбор в каталоге.' : '');
}
preferences.addEventListener('change',previewCount);
$('#clear').onclick = () => initFilters(blank());
preferences.onsubmit = event => {
  event.preventDefault();
  current = getPreferences();
  $('#filters').close();
  render();
};

function describe(index) {
  const item = programs[index];
  const ordered = [...item.groups].sort((a,b) => a.length - b.length);
  const rows = ordered.map(group => {
    const rows = group.map(key => {
      const min = item.minimum[key];
      const [budget, paid] = Array.isArray(min) ? min : [min,min];
      return '<tr><td>'+subjects[key]+(isExtra(key)?' (в ТвГУ)':'')+'</td><td>'+(item.state ? budget : '—')+'</td><td>'+(item.paid ? paid : '—')+'</td></tr>';
    }).join('');
    return (group.length > 1 ? '<tr class="choice"><td colspan="3">Один предмет на выбор</td></tr>' : '')+rows;
  }).join('');
  $('#description').innerHTML = `<div class="overline">${item.code} · ${item.degree}</div>
    <h2 id="program-title">${item.title}</h2><p class="profile">${item.profile}</p>
    <p class="program-type">${forms[item.form]} · ${years(item.years)}</p>
    <dl class="offer">
      <div><dt>Бюджет</dt><dd>${item.state ? item.state+' '+places(item.state) : '—'}</dd></div>
      <div><dt>Платно</dt><dd>${item.paid ? item.paid+' '+places(item.paid) : '—'}</dd></div>
      ${item.price ? '<div><dt>За год</dt><dd>'+item.price.toLocaleString('ru-RU')+'&nbsp;₽</dd></div>' : ''}
    </dl>
    <table><caption>Минимальные баллы · 2026</caption>
    <thead><tr><th>Обязательные</th><th>Бюджет</th><th>Платно</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="hint">Минимум по каждому предмету нужен для участия в конкурсе. Проходной балл зависит от результатов других абитуриентов.${item.groups.length === 4 ? ' Помимо ЕГЭ по биологии и русскому нужны два профессиональных испытания в вузе.' : ''}</p>
    <div class="sources"><a class="link" href="https://tversu.ru/programs/${item.site}" ${external}>Программа на сайте ТвГУ</a><a class="link" href="https://priem.tversu.ru/pages/3713" ${external}>Правила приёма</a></div>
    <div class="dialog-actions">${heart(index,true)}<a class="btn primary" href="#admission" data-close>Как поступить</a></div>`;
  selected = index;
  $('#detail').showModal();
  $('#detail').scrollTop = 0;
}
document.addEventListener('click',event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.hasAttribute('data-show')) return describe(Number(button.dataset.show));
  if (!button.hasAttribute('data-save')) return;
  const index = Number(button.dataset.save);
  const id = programs[index].id;
  if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
  save('favorites', [...favorites]);
  refreshSaved();
  const inDialog = $('#detail').open;
  $$('[data-save="'+index+'"]').forEach(el => el.outerHTML = heart(index, !!el.closest('dialog')));
  if (onlySaved && !inDialog) { render(false); savedButton.focus({preventScroll:true}); }
  else {
    const control=$((inDialog?'#detail ':'#cards ')+'[data-save="'+index+'"]');
    control.focus({preventScroll:true});
    if (favorites.has(id)) {
      control.classList.add('just-saved');
      sprinkle(control.querySelector('svg'));
      if (!calm.matches && $('#count').animate) $('#count').animate([{scale:'1'},{scale:'1.38'},{scale:'1'}],320);
    }
  }
});
$('#detail').addEventListener('close', () => {
  if (onlySaved && selected >= 0 && !favorites.has(programs[selected].id)) {
    render(false);
    savedButton.focus({preventScroll:true});
  }
});
render();

const tasks = $$('#steps input');
const done = read('steps');
function showProgress() {
  const checked = tasks.flatMap((input,i) => input.checked ? [i] : []);
  $('progress').value = checked.length;
  $('.snaps').classList.toggle('finished',checked.length===tasks.length);
  $('.progress-label').textContent = checked.length === tasks.length ? 'Все этапы отмечены!' : 'Готово '+checked.length+' из '+tasks.length;
  if (!save('steps',checked)) $('#admission p').textContent = 'Отмечай пройденные этапы. Хранение данных в этом браузере отключено.';
}
tasks.forEach((input,i) => { input.checked = done.includes(i); input.onchange = showProgress; });
showProgress();

// Use the filmstrip as the shared photo index.
const album = $('#album');
const reel = $('.reel');
const slides = $$('.reel button');
slides.forEach((item,i)=>item.setAttribute('aria-label',(i+1)+' из '+slides.length+'. '+item.dataset.title));
const frame = $('.frame');
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
let currentPhoto = 0;
function printPhoto(index) {
  const img = slides[index].querySelector('img').cloneNode();
  img.loading = 'eager';
  return img;
}
$('.about-photo').prepend(printPhoto(2));
$$('.snaps button, .sov button').forEach(button=>button.append(printPhoto(Number(button.dataset.album))));

function slideTo(index) {
  frame.style.setProperty('--shift',index<currentPhoto?'-14px':'14px');
  currentPhoto = (index + slides.length) % slides.length;
  const item = slides[currentPhoto];
  const info = item.dataset;
  const photo=printPhoto(currentPhoto);
  const backdrop=photo.cloneNode();
  backdrop.alt='';
  backdrop.className='matte';
  frame.replaceChildren(backdrop,photo);
  $('.caption h3').textContent = info.title;
  $('.credit').href = info.source;
  $('.credit').textContent = info.credit + ' · Источник';
  $('.album-index').textContent = (currentPhoto+1) + ' / ' + slides.length;
  slides.forEach((slide,i)=>slide.setAttribute('aria-pressed', i === currentPhoto));
  centerThumbnail(!calm.matches);
}
function centerThumbnail(smooth=false) {
  const item=slides[currentPhoto];
  const center=item.offsetLeft + item.clientWidth / 2 - reel.clientWidth / 2;
  reel.scrollTo({left:center,behavior:smooth ? 'smooth' : 'instant'});
}
if ('ResizeObserver' in window) {
  new ResizeObserver(()=>{ if (album.open) centerThumbnail(); }).observe(reel);
}
$$('[data-album]').forEach(button=>button.onclick=()=>{
  album.showModal();
  slideTo(Number(button.dataset.album));
  centerThumbnail();
  album.scrollTop=0;
});
slides.forEach((item,i)=>item.onclick=()=>slideTo(i));
$$('.switch button').forEach(button=>button.onclick=()=>slideTo(currentPhoto+Number(button.dataset.dir)));
album.addEventListener('keydown',e=>{
  if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
  e.preventDefault();
  if (e.key==='Home') slideTo(0);
  else if (e.key==='End') slideTo(slides.length-1);
  else slideTo(currentPhoto+(e.key==='ArrowRight' ? 1 : -1));
  if (reel.contains(document.activeElement)) slides[currentPhoto].focus({preventScroll:true});
});
let swipe;
frame.addEventListener('touchstart',e=>{
  swipe = e.touches.length===1 ? e.touches[0] : null;
},{passive:true});
frame.addEventListener('touchend',e=>{
  if (!swipe || e.touches.length) return;
  const dx = swipe.clientX-e.changedTouches[0].clientX;
  const dy = swipe.clientY-e.changedTouches[0].clientY;
  if (Math.abs(dx) > Math.max(38,Math.abs(dy)*1.5)) slideTo(currentPhoto+Math.sign(dx));
  swipe = null;
},{passive:true});
frame.addEventListener('touchcancel',()=>{swipe=null;});

const stories = $$('#stories button');
const lifePhotos = [7,8,5,6];
function setStory(index) {
  const id = lifePhotos[index];
  stories.forEach((other,i) => {
    other.setAttribute('aria-expanded', index === i);
    $('#'+other.getAttribute('aria-controls')).hidden = index !== i;
  });
  const button = $('.open-photo');
  button.dataset.album = id;
  button.setAttribute('aria-label','Открыть альбом. '+slides[id].dataset.title);
  $('.photo').dataset.scene = index;
  $('.photo').replaceChildren(printPhoto(id));
}
stories.forEach((button,index)=>button.onclick=()=>setStory(index));
setStory(0);
const nav = $$('#nav a');
const bar=$('header');
function track() {
  const y = window.scrollY + bar.offsetHeight + 70;
  const length = Math.max(1,document.documentElement.scrollHeight-innerHeight);
  bar.style.setProperty('--read',Math.min(1,Math.max(0,scrollY/length)));
  const active = nav.findLast(a => $(a.hash).offsetTop <= y);
  const atEnd = window.scrollY + innerHeight >= document.documentElement.scrollHeight-4;
  nav.forEach(a => a.classList.toggle('active',!atEnd && a === active && y < $('#contacts').offsetTop));
}
window.addEventListener('scroll',track,{passive:true});
window.addEventListener('resize',track);
if ('ResizeObserver' in window) new ResizeObserver(track).observe(document.body);
track();

// Subtle motion around the paper cutouts. Content stays visible without animation.
function sprinkle(target, large=false) {
  if (calm.matches || !target || !target.animate) return;
  const box=target.getBoundingClientRect();
  const holder = target.closest('dialog') || document.body;
  const inside = holder===document.body ? null : holder.getBoundingClientRect();
  const x = box.x+box.width/2-(inside ? inside.left : 0);
  const y = box.y+box.height/2-(inside ? inside.top-holder.scrollTop : 0);
  const count = large ? 26 : 9;
  for (let i=0;i<count;i++) {
    const bit=document.createElement('i');
    bit.className='confetti';
    bit.setAttribute('aria-hidden','true');
    bit.style.cssText='left:'+x+'px;top:'+y+'px;background:'+['#ffce17','#905aff','#fc629e','#5ab9ff','#fd9934'][i%5];
    holder.append(bit);
    const angle=Math.PI*2*i/count;
    const dist=(large ? 95 : 34)*(1+Math.random()*.65);
    const dX=Math.cos(angle)*dist;
    const dY=Math.sin(angle)*dist-(large ? 48 : 5);
    const effect=bit.animate([
      {transform:'scale(.4)',opacity:0},
      {offset:.15,opacity:1},
      {offset:.68,transform:'translate('+dX+'px,'+dY+'px) rotate(175deg)',opacity:1},
      {transform:'translate('+(dX*1.1)+'px,'+(dY+(large?68:9))+'px) scale(.3) rotate(300deg)',opacity:0}
    ],{duration:large?980:570,easing:'cubic-bezier(.15,.55,.35,1)'});
    effect.onfinish=effect.oncancel=()=>bit.remove();
  }
}
tasks.forEach(input=>input.addEventListener('change',()=>{
  if (!input.checked) return;
  sprinkle(input.nextElementSibling,tasks.every(task=>task.checked));
}));
if ('IntersectionObserver' in window) {
  const seen=new IntersectionObserver(entries=>{
    for (const {target,isIntersecting} of entries) if(isIntersecting) {
      seen.unobserve(target);
      target.classList.add('in-view');
    }
  },{threshold:.08});
  $$('.facts, .block h2, #steps li, .polaroid, .snaps, .school-shots, .questions details').forEach(el=>seen.observe(el));
}
const artwork=$('.art');
const finePointer=matchMedia('(hover:hover) and (pointer:fine)');
artwork.addEventListener('pointermove',e=>{
  if(calm.matches || !finePointer.matches) return;
  const rect=artwork.getBoundingClientRect();
  artwork.style.setProperty('--x',((e.clientX-rect.x)/rect.width-.5)*18+'px');
  artwork.style.setProperty('--y',((e.clientY-rect.y)/rect.height-.5)*18+'px');
});
artwork.addEventListener('pointerleave',()=>{
  artwork.style.removeProperty('--x');
  artwork.style.removeProperty('--y');
});


const eventButtons=$$('.kinds button');
function pickEvent(n){
  const pictures=[[12,13,14],[2],[10,8,9]][n];
  $('.events .school-shots').classList.toggle('single',pictures.length===1);
  eventButtons.forEach((el,i)=>el.setAttribute('aria-pressed',i===n));
  $$('.event').forEach((el,i)=>el.hidden=i!==n);
  $$('.events .school-shots button').forEach((el,i)=>{
    el.hidden=i>=pictures.length;
    if(el.hidden)return;
    const id=pictures[i];
    el.dataset.album=id;
    el.setAttribute('aria-label','Открыть фото. '+slides[id].dataset.title);
    el.replaceChildren(printPhoto(id));
  });
}
eventButtons.forEach((el,n)=>el.onclick=()=>pickEvent(n));
pickEvent(0);
