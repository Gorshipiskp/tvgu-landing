'use strict';

// Общие элементы карточек и справочников. Данные берём из локальных каталогов.
function resource(url, label) {
  const away = url.startsWith('https:');
  return `<a class="link" href="${url}" ${away ? external : ''}>${label}</a>`;
}

function facultyUnit(faculty) {
  return faculty.name.startsWith('Институт') ? 'института' : 'факультета';
}

function facultyContacts(faculty) {
  const {domain, address, email, url} = faculty;
  const unit = facultyUnit(faculty);
  const vk = facultyGroups[domain];
  const channel = domain === 'math' ? 'Матфак в ВК' : 'Группа в ВК';
  return `<div class="campus-contacts">
    <div>${icon('pin')}${mapLink(address)}</div>
    <div>${icon('mail')}${resource('mailto:' + email, email)}</div>
    <div>${icon('external')}<span>${resource(url,'Сайт ' + unit)}
      ${vk ? resource('https://vk.ru/' + vk, channel) : ''}
    </span></div>
  </div>`;
}

function studentResources(faculty, exclude = '') {
  const links = (studentLinks[faculty.domain] || []).filter(([,url]) => url !== exclude);
  if (!links.length) return '';
  const label = 'Жизнь ' + facultyUnit(faculty);
  return `<div class="student-links"><strong>${label}</strong>
    <div class="mini-links">${links.map(([title,url]) => resource(url,title)).join('')}</div>
  </div>`;
}

function clubContact(contact) {
  if (contact === 'mailto:uvr@tversu.ru') return 'Написать в Центр студенческих инициатив';
  if (contact.startsWith('mailto:')) return contact.slice(7);
  if (contact.startsWith('tel:')) return 'Позвонить';
  if (contact.includes('vk.ru/')) return 'Группа ВКонтакте';
  if (contact.includes('t.me/')) return 'Telegram';
  if (contact.includes('garden.tversu.ru')) return 'Афиша сада';
  return 'Как связаться';
}

function clubLinks(item) {
  return `<div class="mini-links">${resource(item.contact, clubContact(item.contact))}
    ${resource(item.source, 'На сайте ТвГУ')}</div>`;
}

function campusPanel(faculty, club) {
  const {domain, name, tryName, tryUrl, ids} = faculty;
  const visit = upcoming('visit', domain)[0];
  const unit = facultyUnit(faculty);
  return `<section class="campus-panel" id="program-campus" aria-labelledby="school-name">
    <div class="panel-label">${icon('campus')}Программу ведёт</div>
    <h3 id="school-name">${name}${domain === 'math' ? ' (ИМИТ)' : ''}</h3>
    ${domain === 'math' ? '<p class="campus-note">Здесь изучают математику, программирование, анализ данных и компьютерную безопасность.</p>' : ''}
    ${facultyContacts(faculty)}
    ${studentResources(faculty,club.source)}
    <div class="student-links"><strong>Для абитуриентов</strong>
      <div class="mini-links">
        ${visit ? `<button class="link" data-visits="${domain}">День открытых дверей · ${shortDate(visit)}${domain === 'law' ? ' (предварительно)' : ''}</button>` : ''}
        ${resource(tryUrl,tryName)}
      </div>
    </div>
    ${ids.length > 1 ? `<button class="link other-programs" data-faculty="${domain}">Все программы ${unit} (${ids.length})${icon('arrow')}</button>` : ''}
  </section>`;
}

function interestPanel(faculty, club) {
  const belongs = clubDepartments[club.title] === faculty.domain;
  const context = belongs ? 'После пар на факультете' : 'Советуем после пар';
  return `<section class="interest-panel" id="program-club" aria-labelledby="suggestion-name">
    <div class="panel-label">${icon('people')}${context}</div>
    <h3 id="suggestion-name">${club.title}</h3>
    <p>${club.about}</p>
    ${clubLinks(club)}
    <a class="link other-programs" href="#life" data-close>Все клубы и секции${icon('arrow')}</a>
  </section>`;
}

function minimumTable(item, ordered) {
  const rows = ordered.map(group => {
    const choices = group.map(key => `<tr>
      <th scope="row">${subjects[key]}${isExtra(key) ? ' (в ТвГУ)' : ''}</th>
      <td>${item.state ? subjectMinimum(item,key,false) : '—'}</td>
      <td>${item.paid ? subjectMinimum(item,key,true) : '—'}</td>
    </tr>`).join('');
    return (group.length > 1 ? '<tr class="choice"><td colspan="3">Один предмет на выбор</td></tr>' : '') + choices;
  }).join('');
  return `<table><caption>Минимальные баллы · 2026</caption>
    <thead><tr><th scope="col">Экзамен</th><th scope="col">Бюджет</th><th scope="col">Платно</th></tr></thead>
    <tbody>${rows}</tbody></table>
    <p class="hint">Минимум по каждому предмету даёт право участвовать в конкурсе. Проходной балл зависит от результатов других абитуриентов.${item.groups.length === 4 ? ' Гимнастику и плавание сдают в ТвГУ.' : ''}</p>`;
}

function programView(index) {
  const item = programs[index];
  const faculty = facultyByProgram.get(item.id);
  const club = clubFor(item);
  const ordered = [...item.groups].sort((a,b) => a.length - b.length);
  return `<div class="program-bar tint-${item.area}">
      ${programMeta(item)}
      <button class="x" aria-label="Закрыть" data-close autofocus>${icon('close')}</button>
    </div>
    <div class="program-scroll" tabindex="0" role="region" aria-labelledby="program-title">
      <div class="program-columns">
        <div class="course">
          <h2 id="program-title">${item.title}</h2>
          <div class="profile"><strong>Профиль</strong><p>${item.profile}</p></div>
          <p class="program-type">${forms[item.form]} форма · ${years(item.years)}</p>
          <div class="program-jumps">
            <button data-jump="program-campus">${icon('campus')}Где учиться</button>
            <button data-jump="program-club">${icon('people')}После пар</button>
          </div>
          <div class="career-question"><strong>Пример задачи</strong>${projectIdeas[item.id]}</div>
          <dl class="offer" aria-label="Места и стоимость за 2026 год">
            <div><dt>Бюджет</dt><dd>${item.state ? item.state+' '+places(item.state) : 'Нет мест'}</dd></div>
            <div><dt>Платно</dt><dd>${item.paid ? item.paid+' '+places(item.paid) : 'Нет мест'}</dd></div>
            ${item.price ? '<div><dt>За год · 2026</dt><dd>'+money(item)+'</dd></div>' : ''}
          </dl>
          ${minimumTable(item,ordered)}
          ${scoreForm(ordered)}
          <div class="mini-links course-sources">
            ${resource('https://tversu.ru/programs/'+item.site, 'Программа на сайте ТвГУ')}
            ${resource('https://priem.tversu.ru/pages/3713','Правила приёма 2026')}
          </div>
        </div>
        <div class="program-context">
          ${campusPanel(faculty,club)}
          ${interestPanel(faculty,club)}
        </div>
      </div>
    </div>
    <div class="dialog-actions">
      ${heart(index,true)}
      <span class="campaign">Места и цены за 2026 год</span>
      <button type="button" class="link quick-compare" hidden>Сравнить</button>
      <a class="btn primary" href="#admission" data-close>Как поступить${icon('arrow')}</a>
    </div>`;
}
