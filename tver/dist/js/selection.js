'use strict';

const blank = () => ({ exams: [], form: '', degree: '', budget: false, faculty: '' });
const isExtra = key => key === 'y' || key === 'w';
const normalize = str => str.toLowerCase().replaceAll('ё', 'е').replaceAll('айти', 'it')
  .replace(/\b(\d{2})\.(\d{2})\.(\d{2})\b/g, '$1$2$3')
  .replace(/[\s–—\-.,«»()]+/g, ' ').trim();

function matchesText(text, query) {
  return normalize(query).split(' ').every(term => text.includes(term));
}

function facultyText(faculty) {
  return [faculty.name, facultyAliases[faculty.domain], faculty.address].join(' ');
}

const searchIndex = programs.map(item => normalize([
  item.title, item.profile, item.tags, item.code, item.degree,
  fields[item.area], facultyText(facultyByProgram.get(item.id)), item.groups.flat().map(id => subjects[id]).join(' ')
].join(' ')));

function matchesExams(groups, selectedSubjects) {
  // Один дополнительный ЕГЭ показывает, где этот предмет принимают.
  if (!selectedSubjects.length) return true;
  if (selectedSubjects.length === 1) return groups.some(group => group.includes(selectedSubjects[0]));
  return groups.every(group => group.some(key => isExtra(key) || key === 'r' || selectedSubjects.includes(key)));
}

function selectPrograms(filters, query = '', area = -1, saved = null) {
  return programs.flatMap((item, index) => {
    const matches = (!saved || saved.has(item.id))
      && (area < 0 || item.area === area)
      && (!filters.budget || item.state > 0)
      && (!filters.degree || filters.degree === item.degree)
      && (filters.form === '' || filters.form === String(item.form))
      && (!filters.faculty || facultyByProgram.get(item.id).domain === filters.faculty)
      && matchesText(searchIndex[index], query)
      && matchesExams(item.groups, filters.exams);
    return matches ? [index] : [];
  });
}

function upcoming(kind, campus = '', now = new Date()) {
  // Встречи без времени (выставки, конкурсы) остаются до конца указанного дня.
  return meetings.filter(item => item.kind === kind && (!campus || item.campus === campus)
    && Date.parse(item.day + 'T' + (item.time || '23:59') + ':59+03:00') >= now.getTime());
}

function searchClubs(group, query) {
  return communities.filter(item => {
    if (group && item.group !== group) return false;
    const owner = faculties.find(f => f.domain === clubDepartments[item.title]);
    const fields = [item.title, item.about, item.keywords, communityGroups[item.group], owner && facultyText(owner)];
    return matchesText(normalize(fields.join(' ')), query);
  });
}

function subjectMinimum(item, key, paid) {
  const minimum = item.minimum[key];
  return Array.isArray(minimum) ? minimum[Number(paid)] : minimum;
}

// В каждой группе достаточно одного результата. У бюджета и договора могут быть разные пороги.
function checkMinimum(item, scores, paid) {
  const missing = [];
  const below = [];
  for (const group of item.groups) {
    const entered = group.filter(key => Number.isInteger(scores[key]));
    if (!entered.length) missing.push(group);
    else if (!entered.some(key => scores[key] >= subjectMinimum(item, key, paid))) below.push(entered);
  }
  return { missing, below };
}

function calendarEntry(item, stamp = new Date()) {
  const format = d => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const escape = s => s.replace(/[\\,;]/g, '\\$&').replace(/\r?\n/g, '\\n');
  const start = format(new Date(item.day + 'T' + item.time + ':00+03:00'));
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TvGU Student Guide//RU', 'BEGIN:VEVENT',
    'UID:' + start + '-' + item.campus + '-' + item.kind + '@tvgu-guide.local',
    'DTSTAMP:' + format(stamp), 'DTSTART:' + start,
    'SUMMARY:' + escape('ТвГУ. ' + item.title),
    'LOCATION:' + escape(item.venue === 'Онлайн' ? item.venue : 'Тверь, ' + item.venue),
    'DESCRIPTION:' + escape(item.text + '\n' + item.url), 'URL:' + item.url,
    'END:VEVENT', 'END:VCALENDAR', ''
  ];
  // Ограничение формата iCalendar — 75 октетов на строку, включая пробел продолжения.
  const encoder = new TextEncoder();
  return lines.map(line => {
    let count = 0;
    let result = '';
    for (const char of line) {
      const bytes = encoder.encode(char).length;
      if (count + bytes > 75) {
        result += '\r\n ';
        count = 1;
      }
      result += char;
      count += bytes;
    }
    return result;
  }).join('\r\n');
}
