'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..', 'dist');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const html = read('index.html');
const context = vm.createContext({ TextEncoder });
const scripts = Array.from(html.matchAll(/<script defer src="([^"]+)"/g), m => m[1]);

// Те же классические скрипты в том же порядке, что и у страницы, включая локальный запуск.
for (const file of scripts) {
  const script = new vm.Script(read(file), { filename: file });
  if (!['js/app.js', 'js/guide.js'].includes(file)) script.runInContext(context);
}
const {
  programs, subjects, fields, forms, faculties, facultyByProgram, projectIdeas,
  communities, communityGroups, activities, meetings, selectPrograms, blank,
  upcoming, searchClubs, calendarEntry, checkMinimum
} = vm.runInContext('({programs, subjects, fields, forms, faculties, facultyByProgram, projectIdeas, communities, communityGroups, activities, meetings, selectPrograms, blank, upcoming, searchClubs, calendarEntry, checkMinimum})', context);
const program = id => programs.find(item => item.id === id);
const atRelease = new Date('2026-12-21T12:00:00+03:00');
const clubFor = vm.runInContext('clubFor', context);

test('в карточках программ есть связанное сообщество с контактом и источником', () => {
  for (const item of programs) {
    const club = clubFor(item);
    assert.ok(club?.contact && club.source, item.profile);
  }
  assert.equal(clubFor(program(143)).title, 'Редакция Visual');
  assert.equal(clubFor(program(167)).title, 'Археологическая школа «ПОЛЕ»');
  assert.equal(clubFor(program(208)).title, '«Таможня и ВЭД»');
});

test('60 вариантов по 44 кодам, каждому соответствует один факультет и пример задачи', () => {
  assert.equal(programs.length, 60);
  assert.equal(new Set(programs.map(item => item.id)).size, programs.length);
  assert.equal(new Set(programs.map(item => item.code)).size, 44);
  assert.equal(faculties.flatMap(f => f.ids).length, programs.length);
  for (const item of programs) {
    assert.ok(facultyByProgram.get(item.id)?.email.endsWith('@tversu.ru'), item.profile);
    assert.ok(projectIdeas[item.id]?.endsWith('?'), item.profile);
    assert.ok(fields[item.area] && forms[item.form]);
    assert.ok(item.state > 0 || item.paid > 0);
    assert.equal(item.paid > 0, item.price > 0);
    assert.ok(item.groups.some(group => group.length === 1 && group[0] === 'r'));
    for (const key of item.groups.flat()) {
      assert.ok(subjects[key]);
      const points = [item.minimum[key]].flat();
      assert.ok(points.length <= 2 && points.every(n => Number.isInteger(n) && n > 0 && n <= 100));
    }
  }
});

test('выбор ЕГЭ, поиск, область, факультет и избранное сочетаются', () => {
  const filters = {...blank(), exams: ['m','i'], budget: true};
  assert.equal(selectPrograms(filters).length, 14);
  assert.equal(selectPrograms(filters, '010302').length, 1);
  assert.deepEqual(Array.from(selectPrograms(blank(), '01.03.02'), index => programs[index].id), [187]);
  assert.equal(selectPrograms(filters, '01.03.02', 0, new Set([187])).length, 1);
  assert.equal(selectPrograms(filters, '', 0, new Set([174])).length, 0);
  assert.equal(selectPrograms({...blank(),faculty:'bio'}).length, 4);
  assert.equal(selectPrograms({...blank(),form:'1'}).length, 3);
  assert.equal(selectPrograms({...blank(),degree:'Специалитет'}).length, 6);
  assert.equal(selectPrograms(blank(),'09.03.03').length, 2);
  assert.equal(selectPrograms(blank(),'айти').length, selectPrograms(blank(),'IT').length);
  assert.equal(selectPrograms(blank(),'несуществующий запрос').length, 0);
  assert.ok(selectPrograms({...blank(),exams:['b']}).some(index => programs[index].id === 135));
});

test('порог для каждого вида мест и альтернативные предметы', () => {
  const law = program(139);
  const scores = { r:55, s:60, h:45 };
  assert.equal(checkMinimum(law,scores,false).below.length, 2);
  assert.equal(checkMinimum(law,scores,true).below.length, 0);
  assert.equal(checkMinimum(law,{ ...scores, r:60, f:60 },false).below.length, 0);
  const it = program(187);
  assert.equal(checkMinimum(it, {r:40, m:40, i:45, p:41},false).below.length, 0);
  assert.equal(checkMinimum(it, {r:0, m:40},false).below.length, 1);
  assert.equal(checkMinimum(it, {r:0, m:40},false).missing.length, 1);
  assert.equal(checkMinimum(program(135), {r:40,b:40},false).missing.length, 2);
});

test('афиша учитывает московское время, истёкшие даты и одновременные встречи', () => {
  const visits = upcoming('visit','',atRelease);
  assert.equal(visits.length, 18);
  assert.equal(new Set(visits.map(v => v.campus)).size, 6);
  assert.equal(visits.filter(v => v.day === '2027-03-27' && v.time === '12:00').length,3);
  assert.ok(visits.every(v => faculties.some(f => f.domain === v.campus)));
  assert.equal(upcoming('visit','bio',new Date('2027-03-27T08:59Z')).length,1);
  assert.equal(upcoming('visit','bio',new Date('2027-03-27T09:01Z')).length,0);
  assert.equal(upcoming('visit','',new Date('2028-01-01')).length,0);
  assert.equal(upcoming('lecture','',new Date('2027-01-11T21:00Z')).some(v => v.day === '2027-01-11'),false);
});

test('iCalendar сохраняет время, источник, уникальный UID и переносы UTF-8', () => {
  const ids = new Set();
  for (const item of meetings.filter(m => m.time)) {
    const event = calendarEntry(item, atRelease);
    assert.ok(event.endsWith('END:VCALENDAR\r\n'));
    assert.ok(event.split('\r\n').every(l => Buffer.byteLength(l) <= 75));
    const unfolded = event.replaceAll('\r\n ', '');
    assert.ok(unfolded.includes('URL:' + item.url));
    const summary = unfolded.match(/SUMMARY:(.*)\r\n/)[1];
    if (item.title.includes(',')) assert.ok(summary.includes('\\,'));
    assert.equal(summary.replace(/\\([\\,;])/g, '$1'), 'ТвГУ. ' + item.title);
    if (item.campus === 'bio') assert.match(event, /DTSTART:20270327T090000Z/);
    const id = unfolded.match(/UID:(.*)\r\n/)[1];
    assert.ok(!ids.has(id));
    ids.add(id);
  }
});

test('справочник содержит источники и ищет темы без учёта регистра и ё', () => {
  assert.equal(new Set(communities.map(item => item.title)).size, communities.length);
  assert.ok(communities.every(item => communityGroups[item.group] && item.about && item.contact));
  for (const url of [...meetings,...activities,...communities].map(item => item.url || item.source)) {
    assert.match(url, /^https:\/\/([\w-]+\.)*tversu\.ru\//);
  }
  assert.equal(searchClubs('sport','ВОЛЕЙБОЛ').length,1);
  assert.ok(searchClubs('', 'волонтеры').length > 1);
  assert.ok(searchClubs('media', 'фото').length > 1);
  assert.equal(searchClubs('science','zzzzzz').length,0);
});

test('локальные ресурсы, навигация, фото и диалоги', () => {
  const ids = Array.from(html.matchAll(/\sid="([^"]+)"/g), m => m[1]);
  assert.equal(ids.length, new Set(ids).size);
  for (const [,id] of html.matchAll(/(?:href="#|data-open="|aria-controls=")([^"]+)"/g)) {
    assert.ok(ids.includes(id), id);
  }
  for (const [,file] of html.matchAll(/\s(?:src|href)="(?!https?:|#|tel:|mailto:)([^"]+)"/g)) {
    assert.ok(fs.existsSync(path.join(root,file)), file);
  }
  for (const name of fs.readdirSync(path.join(root,'css'))) {
    for (const [,file] of read('css/' + name).matchAll(/url\(([^"')]+)\)/g)) {
      assert.ok(fs.existsSync(path.join(root,'css',file)),file);
    }
  }
  const reel = html.split('<div class="reel"')[1];
  assert.equal((reel.match(/data-title=/g) || []).length,27);
  assert.equal((reel.match(/loading="lazy"/g) || []).length,27);
  assert.ok(!/<img(?![^>]*alt=)/.test(html));
  assert.equal((html.match(/<h1\b/g) || []).length,1);
});

test('сокращения и адреса в поиске программ и справочнике', () => {
  const facultyIds = q => Array.from(selectPrograms(blank(), q), i => facultyByProgram.get(programs[i].id).domain);
  assert.deepEqual(facultyIds('ИМИТ'), Array(8).fill('math'));
  assert.deepEqual(facultyIds('биофак'), Array(4).fill('bio'));
  assert.deepEqual(facultyIds('юрфак'), Array(2).fill('law'));
  assert.ok(facultyIds('Садовый 35').includes('physt'));
  assert.equal(searchClubs('', 'психфак')[0].title, 'Научное общество психологов');
});

test('программы отделяют сведения о факультете от рекомендаций по интересам', () => {
  const { campusPanel, interestPanel, studentLinks, clubDepartments, minimumTable } = vm.runInContext(
    '({campusPanel, interestPanel, studentLinks, clubDepartments, minimumTable})', context
  );
  Object.assign(context, {
    icon: () => '', external: '', mapLink: address => address, shortDate: event => event.day
  });
  for (const [title, domain] of Object.entries(clubDepartments)) {
    assert.ok(communities.some(c => c.title === title && c.source.startsWith('https://' + domain + '.tversu.ru/')), title);
  }
  for (const item of programs) {
    const faculty = facultyByProgram.get(item.id);
    const club = clubFor(item);
    const panel = campusPanel(faculty, club);
    const interest = interestPanel(faculty, club);
    assert.ok(panel.includes(faculty.name) && panel.includes(faculty.email) && panel.includes(faculty.url));
    assert.ok(studentLinks[faculty.domain].every(([title,url]) => title && url.startsWith('https://')));
    assert.ok(interest.includes(club.title) && interest.includes(club.source) && interest.includes(club.contact));
    assert.equal(interest.includes('После пар на факультете'), clubDepartments[club.title] === faculty.domain);
    assert.ok(!panel.includes('undefined') && !interest.includes('undefined'));
    const table = minimumTable(item, item.groups);
    for (const key of item.groups.flat()) assert.ok(table.includes(subjects[key]));
    if (item.id === 187) {
      assert.match(panel, /ИМИТ/);
      assert.match(panel, /Студенческий актив/);
      assert.doesNotMatch(panel, /Клуб мышления/);
      assert.match(interest, /Клуб мышления/);
      assert.match(interest, /DIXI/);
    }
  }
});
