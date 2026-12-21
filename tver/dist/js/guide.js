'use strict';

// Все строки шаблонов берутся из локальных справочников. Ввод участвует только в поиске.
function resource(url, label) {
  return `<a class="link" href="${url}" ${external}>${label}</a>`;
}

function campusDirectory() {
  $('#campus-list').innerHTML = faculties.map(f => `
    <article>
      <h3>${f.name}</h3>
      <div class="mini-links">${mapLink(f.address)} <a class="link" href="mailto:${f.email}">${f.email}</a></div>
      <div class="mini-links">
        ${f.ids.length ? `<button type="button" class="link" data-faculty="${f.domain}">Программы (${f.ids.length})</button>` : resource(f.tryUrl, f.tryName)}
        ${resource(f.url, 'Сайт')}
        ${facultyGroups[f.domain] ? resource('https://vk.ru/' + facultyGroups[f.domain], 'Группа ВК') : ''}
        ${upcoming('visit', f.domain).length ? `<button type="button" class="link" data-visits="${f.domain}">Дни открытых дверей</button>` : ''}
      </div>
    </article>`).join('');
}
campusDirectory();

function jumpTo(section) {
  const title = $(section + ' h2');
  title.tabIndex = -1;
  title.focus({preventScroll:true});
  if (location.hash === section) $(section).scrollIntoView();
  else location.hash = section;
}

document.addEventListener('click', event => {
  const button = event.target.closest('[data-faculty], [data-visits]');
  if (!button) return;
  button.closest('dialog')?.close();
  if (button.dataset.faculty) {
    current = {...blank(), faculty:button.dataset.faculty};
    category = -1;
    onlySaved = false;
    query.value = '';
    render();
    jumpTo('#programs');
  } else {
    showAgenda('visit', button.dataset.visits);
    jumpTo('#events');
    if (matchMedia('(max-width: 800px)').matches) $('.agenda-modes').scrollIntoView();
  }
});

const dateFormat = new Intl.DateTimeFormat('ru-RU', {day:'numeric', month:'long', timeZone:'Europe/Moscow'});
const shortDate = item => dateFormat.format(new Date(item.day + 'T12:00:00+03:00'));
const visitSelect = $('#visit-filter');
const agendaList = $('#agenda-list');
const agendaMore = $('#agenda-more');
const agendaNotes = {
  visit: 'Время московское. У юрфака предварительный график. Проверь анонс факультета перед поездкой.',
  lecture: 'Открой встречу, чтобы узнать, для кого она. Время московское. Для проектов указана дата окончания.',
  school: 'Здесь собраны варианты знакомства с вузом и примеры прошлых занятий. О новой группе спроси организаторов.',
  contest: 'Материалы олимпиад разных лет. Условия участия и учёт дипломов зависят от года и программы.',
  story: 'Истории с прошедших событий. Новые даты ищи в анонсах ТвГУ.'
};
for (const faculty of faculties) {
  if (meetings.some(m => m.kind === 'visit' && m.campus === faculty.domain)) {
    visitSelect.add(new Option(faculty.name, faculty.domain));
  }
}
let kind = 'visit';
let shown = 4;
let agendaItems = [];
function meetingRow(item, index) {
  const date = `<time datetime="${item.day}">${item.time ? '' : 'до '}${shortDate(item)}<small>${item.day.slice(0,4)}${item.time ? ' · ' + item.time : ''}</small></time>`;
  const place = item.time && item.venue !== 'Онлайн' ? mapLink(item.venue) : '';
  return `<details class="meeting">
    <summary>${date}<span>${item.title}<small>${item.venue}</small></span></summary>
    <div class="meeting-body"><p>${item.text}</p>
      <div class="mini-links">${resource(item.url, 'Анонс организатора')}
        ${place}
        ${item.time ? `<button type="button" class="link" data-ics="${index}">В календарь (.ics)</button>` : ''}
      </div>
    </div>
  </details>`;
}
function guideRow(item) {
  return `<details class="guide-row">
    <summary>${item.title}</summary>
    <p>${item.text}</p>
    <div class="mini-links">${resource(item.url, 'Подробнее на сайте вуза')}</div>
  </details>`;
}
function appendAgenda() {
  const start = agendaList.childElementCount;
  const chunk = agendaItems.slice(start, shown);
  agendaList.insertAdjacentHTML('beforeend', chunk.map((item, offset) =>
    item.day ? meetingRow(item, start + offset) : guideRow(item)).join(''));
  const remaining = agendaItems.length - shown;
  agendaMore.hidden = remaining <= 0;
  if (remaining > 0) agendaMore.textContent = 'Показать ещё ' + Math.min(6,remaining);
}
function showAgenda(next, campus = '') {
  kind = next;
  const dates = kind === 'visit' || kind === 'lecture';
  visitSelect.closest('label').hidden = kind !== 'visit';
  visitSelect.value = campus;
  $$('.agenda-modes button').forEach(button => button.setAttribute('aria-pressed', button.dataset.kind === kind));
  agendaItems = dates ? upcoming(kind,campus) : activities.filter(item => item.kind === kind);
  $('#agenda-info').textContent = campus && campus !== 'law'
    ? 'Время московское. Перед поездкой проверь анонс факультета.' : agendaNotes[kind];
  agendaList.replaceChildren();
  shown = dates ? 4 : 6;
  appendAgenda();
  if (!agendaItems.length) {
    agendaList.innerHTML = '<p class="no-results">Будущих встреч в подборке пока нет. Проверь свежие анонсы по ссылкам ниже.</p>';
  }
}
$('#show-visits').onclick = () => showAgenda('visit');
visitSelect.onchange = () => showAgenda('visit', visitSelect.value);
$$('.agenda-modes button').forEach(button => button.onclick = () => showAgenda(button.dataset.kind));
agendaMore.onclick = () => {
  const first = shown;
  shown += 6;
  appendAgenda();
  agendaList.children[first]?.querySelector('summary').focus({preventScroll:true});
};
agendaList.onclick = event => {
  const button = event.target.closest('[data-ics]');
  if (!button) return;
  const meeting = agendaItems[Number(button.dataset.ics)];
  const file = new Blob([calendarEntry(meeting)], {type:'text/calendar;charset=utf-8'});
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = 'TvGU-' + meeting.campus + '-' + meeting.day + '.ics';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};
function showNotice() {
  const first = upcoming('visit')[0];
  $('#next-when').textContent = first
    ? shortDate(first) + ' ' + first.day.slice(0,4) + ' · ' + first.time + ' мск'
    : 'Встречи на факультетах и онлайн';
  $('#next-event').textContent = first
    ? first.title + (first.venue === 'Онлайн' ? ' онлайн' : '') + (first.campus === 'law' ? ' · предварительно' : '')
    : 'Свежие даты публикуют факультеты ТвГУ.';
}
showNotice();
showAgenda('visit');

// Снимки и подписи остаются связанными с источниками в альбоме.
const scenes = {
  all: [12,'Школа актива', 'На Школе актива три студенческих проекта получили гранты. Один из них — мастерская, где можно будет шить костюмы для сцены.', 'https://tversu.ru/news/42852'],
  art: [8,'Посвящение в студенты', 'Для постановки на инъязе нужны были и актёры, и те, кто готовит выход за кулисами.', 'https://rgf.tversu.ru/news/43180'],
  media: [7,'По ту сторону объектива', 'За один учебный год команда Visual побывала на 110 событиях. Репортаж можно начать с первого дня на своём факультете.', 'https://tversu.ru/news/42303'],
  sport: [5,'Спортивный клуб «Атлант»', 'У матча есть вторая команда. Кто-то ведёт счёт, снимает игру, объявляет состав и пишет отчёт.', 'https://tversu.ru/news/42374'],
  science: [6,'Ботанический сад', 'За материалом для курсовой по ботанике можно прийти в сад ТвГУ. Школьникам здесь тоже рады.', 'https://garden.tversu.ru/pages/3383'],
  volunteer: [22,'«Ученик года»', 'Знакомство со студсоветом можно начать с одного дела. Например, встретить участников школьного конкурса.', 'https://vk.ru/studsovettsu'],
  meet: [2,'День первокурсника', 'В первый учебный день во дворе университета проходит ярмарка объединений. Здесь удобно узнать, когда и где собираются ребята.', 'https://tversu.ru/news/42525'],
  team: [15,'Встреча студсовета', 'В студсовете обсуждают и жизнь в общежитиях, и идеи новых событий. Прийти можно с предложением своей группы.', 'https://vk.ru/studsovettsu'],
  career: [13,'Работа над проектом', 'На Дне карьеры можно попробовать пройти собеседование и задать вопросы будущему работодателю.', 'https://tversu.ru/news/43520']
};
const clubInput = $('#club-search');
const clubList = $('#club-list');
const clubMore = $('#club-more');
const resetClubs = $('#club-reset');
let topic = '';
let clubResults = [];
$('#club-groups').innerHTML = Object.entries({'':'Все',...communityGroups}).map(([id,label]) =>
  `<button type="button" data-group="${id}">${label}</button>`).join('');

function showScene() {
  const [id, label, story, url] = scenes[topic || 'all'];
  const button = $('.open-photo');
  button.dataset.album = id;
  button.setAttribute('aria-label', 'Открыть альбом. ' + label);
  $('.photo').dataset.scene = topic === 'sport' ? '2' : topic === 'media' ? '0' : '1';
  $('.photo').replaceChildren(printPhoto(id));
  $('#photo-name').textContent = label;
  $('#photo-story').innerHTML = story + ' ' + resource(url, 'Подробнее');
}
function clubRow(item, inProgram = false) {
  const {contact, source, title, about, group} = item;
  let action = 'Как связаться';
  if (contact.startsWith('mailto:')) action = contact.slice(7);
  if (contact.startsWith('tel:')) action = 'Позвонить';
  if (contact.includes('vk.ru/')) action = 'Группа ВКонтакте';
  if (contact.includes('t.me/')) action = 'Telegram';
  const label = inProgram ? 'После пар · ' + communityGroups[group] : topic ? '' : communityGroups[group];
  return `<details class="guide-row">
    <summary><span>${title}${label ? `<small>${label}</small>` : ''}</span></summary>
    <p>${about}</p>
    <div class="mini-links">${contact ? resource(contact, action) : ''}${resource(source, 'На сайте ТвГУ')}
      ${inProgram ? '<a href="#life" class="link" data-close>Чем ещё заняться</a>' : ''}
    </div>
  </details>`;
}
function appendClubs() {
  const start = clubList.childElementCount;
  clubList.insertAdjacentHTML('beforeend', clubResults.slice(start,start+6).map(item => clubRow(item)).join(''));
  clubMore.hidden = clubResults.length <= start + 6;
  if (!clubMore.hidden) clubMore.textContent = 'Показать ещё ' + Math.min(6,clubResults.length-start-6);
}
function filterClubs() {
  clubResults = searchClubs(topic, clubInput.value);
  $$('#club-groups button').forEach(el => el.setAttribute('aria-pressed', topic === el.dataset.group));
  $('#club-count').textContent = 'Найдено: ' + clubResults.length + ' из ' + communities.length;
  resetClubs.hidden = !topic && !clubInput.value;
  clubList.replaceChildren();
  appendClubs();
  if (!clubResults.length) {
    clubList.innerHTML = '<p class="no-results">Попробуй другое слово или сбрось фильтры. О новых клубах можно спросить в Центре студенческих инициатив.</p>';
  }
}
$('#club-groups').onclick = event => {
  const button = event.target.closest('button');
  if (!button) return;
  topic = button.dataset.group;
  showScene();
  filterClubs();
};
clubInput.oninput = filterClubs;
resetClubs.onclick = () => {
  topic = '';
  clubInput.value = '';
  showScene();
  filterClubs();
  clubInput.focus({preventScroll:true});
};
clubMore.onclick = () => {
  const start = clubList.childElementCount;
  appendClubs();
  clubList.children[start]?.querySelector('summary').focus({preventScroll:true});
};
showScene();
filterClubs();
