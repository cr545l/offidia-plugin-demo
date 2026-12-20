// Heatmap view — a database view. Pick it in a database's view settings › Layout.
// One square per day, colored by how many rows fall on that day (by a date, created-time or edited-time property),
// like a contribution graph. Click a day to list its rows, then click a row to open it.
// offidia gives the view the rows it shows (after its filters) as ctx.rows: [{ id, title, values: { "<property name>": value } }]
// and the properties as ctx.properties: [{ id, name, type, options? }]. A view reads its own database without "doc:read".
// ctx.openRow(id) opens a row.
const { views } = offidia

const t = offidia.i18n({
  en: { name: 'Heatmap', empty: 'Add a date property (or a Created time property) to get a square for every day.', by: 'Date', range: 'Period', last: 'Past year', show: 'Show', count: 'Count', sum: 'Sum of {name}', rows: '{n} rows', rows1: '1 row', days: '{n} active days', days1: '1 active day', streak: 'longest streak {n} days', streak1: 'longest streak 1 day', less: 'Less', more: 'More', none: 'No rows in this period.', untitled: 'Untitled' },
  ko: { name: '히트맵', empty: '날짜 속성(또는 생성 일시 속성)을 더하면 날마다 한 칸씩 칠합니다.', by: '날짜', range: '기간', last: '최근 1년', show: '값', count: '개수', sum: '{name} 합계', rows: '행 {n}개', rows1: '행 1개', days: '활동한 날 {n}일', days1: '활동한 날 1일', streak: '최장 연속 {n}일', streak1: '최장 연속 1일', less: '적음', more: '많음', none: '이 기간에는 행이 없습니다.', untitled: '제목 없음' },
  ja: { name: 'ヒートマップ', empty: '日付プロパティ（または作成日時プロパティ）を追加すると、1日ごとにマスを塗ります。', by: '日付', range: '期間', last: '過去1年', show: '値', count: '件数', sum: '{name}の合計', rows: '{n}件', rows1: '1件', days: '活動日 {n}日', days1: '活動日 1日', streak: '最長連続 {n}日', streak1: '最長連続 1日', less: '少', more: '多', none: 'この期間には行がありません。', untitled: '無題' },
  zh: { name: '热力图', empty: '添加日期属性（或创建时间属性）后，每天会显示一个方格。', by: '日期', range: '时间段', last: '过去一年', show: '显示', count: '计数', sum: '{name} 总和', rows: '{n} 行', rows1: '1 行', days: '活跃 {n} 天', days1: '活跃 1 天', streak: '最长连续 {n} 天', streak1: '最长连续 1 天', less: '少', more: '多', none: '这个时间段内没有行。', untitled: '无标题' },
  es: { name: 'Mapa de calor', empty: 'Añade una propiedad de fecha (o de fecha de creación) para ver un cuadro por cada día.', by: 'Fecha', range: 'Periodo', last: 'Último año', show: 'Mostrar', count: 'Recuento', sum: 'Suma de {name}', rows: '{n} filas', rows1: '1 fila', days: '{n} días con actividad', days1: '1 día con actividad', streak: 'racha más larga: {n} días', streak1: 'racha más larga: 1 día', less: 'Menos', more: 'Más', none: 'No hay filas en este periodo.', untitled: 'Sin título' },
  fr: { name: 'Carte de chaleur', empty: 'Ajoutez une propriété date (ou date de création) pour obtenir une case par jour.', by: 'Date', range: 'Période', last: 'Dernière année', show: 'Afficher', count: 'Nombre', sum: 'Somme de {name}', rows: '{n} lignes', rows1: '1 ligne', days: '{n} jours actifs', days1: '1 jour actif', streak: 'plus longue série : {n} jours', streak1: 'plus longue série : 1 jour', less: 'Moins', more: 'Plus', none: 'Aucune ligne sur cette période.', untitled: 'Sans titre' },
})

const DATED = new Set(['date', 'created_time', 'last_edited_time'])
const L = offidia.locale
const fmt = (n) => n.toLocaleString(L, { maximumFractionDigits: 2 })
const plural = (key, n) => t(n === 1 ? key + '1' : key, { n: fmt(n) })
const longDate = new Intl.DateTimeFormat(L, { dateStyle: 'full' })
const monthName = new Intl.DateTimeFormat(L, { month: 'short' })
const dayName = new Intl.DateTimeFormat(L, { weekday: 'short' })
// The first day of the week where the app's language is spoken (Sunday in ko, en, ja; Monday in zh, es, fr).
const FIRST = (() => { try { const l = new Intl.Locale(L), w = l.getWeekInfo ? l.getWeekInfo() : l.weekInfo; return (w && w.firstDay ? w.firstDay : 7) % 7 } catch { return 0 } })()

document.head.append(Object.assign(document.createElement('style'), { textContent: `
  .hm{padding:8px 2px 12px;font-size:13px}
  .hm-bar{display:flex;gap:12px;align-items:center;margin-bottom:12px;color:var(--muted);flex-wrap:wrap}
  .hm-bar label{display:flex;gap:6px;align-items:center}
  .hm select{font:inherit;color:var(--fg);background:var(--bg);border:1px solid var(--line);border-radius:5px;padding:2px 6px}
  .hm-scroll{overflow-x:auto;padding-bottom:2px}
  .hm-grid{display:grid;gap:3px;align-items:center}
  .hm-mon,.hm-wd{font-size:11px;color:var(--muted);white-space:nowrap;line-height:1}
  .hm-wd{padding-right:4px}
  .hm-c{aspect-ratio:1;border-radius:2px;background:var(--hover);border:0;padding:0;margin:0;min-width:0;display:block}
  button.hm-c{cursor:pointer}
  .hm-c.l1{background:color-mix(in srgb,var(--ok) 30%,var(--hover))}
  .hm-c.l2{background:color-mix(in srgb,var(--ok) 55%,var(--hover))}
  .hm-c.l3{background:color-mix(in srgb,var(--ok) 78%,var(--hover))}
  .hm-c.l4{background:var(--ok)}
  .hm-c.on{outline:2px solid var(--fg);outline-offset:1px}
  button.hm-c:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
  .hm-foot{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:8px;color:var(--muted);flex-wrap:wrap}
  .hm-legend{display:flex;align-items:center;gap:3px}
  .hm-legend .hm-c{width:10px}
  .hm-legend span:not(.hm-c){margin:0 4px}
  .hm-day{margin-top:12px;border-top:1px solid var(--line);padding-top:8px}
  .hm-day b{font-weight:600}
  .hm-list{margin:6px 0 0;padding:0;list-style:none}
  .hm-list a{color:var(--fg);text-decoration:none;display:block;padding:2px 6px;border-radius:4px;cursor:pointer}
  .hm-list a:hover{background:var(--hover)}
  .hm-empty{color:var(--muted);padding:16px 4px}
`}))

// The frame lives as long as the view is on screen, so these choices survive redraws.
let by = null, range = 'last', measure = 'count', picked = null

const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v != null && v !== false) e.setAttribute(k, v)
  e.append(...kids.flat().filter((x) => x != null && x !== false))
  return e
}
const pad = (n) => String(n).padStart(2, '0')
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const parse = (s) => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10))

/** The day a row falls on, "YYYY-MM-DD" in local time. A date range counts on its first day. */
function dayOf(v, type) {
  const s = String(v ?? '')
  if (!s) return ''
  if (type === 'date') return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : '' // "2026-12-20", "2026-12-20T09:00", "2026-12-20/2026-12-24"
  const d = /^\d+$/.test(s) ? new Date(+s) : new Date(s) // created and edited times are moments: show them on the local day
  return Number.isNaN(+d) ? '' : ymd(d)
}

function render(root, ctx) {
  root.textContent = ''
  const dated = ctx.properties.filter((p) => DATED.has(p.type)), numbers = ctx.properties.filter((p) => p.type === 'number')
  if (!dated.length) { root.append(h('div', { class: 'hm hm-empty' }, t('empty'))); return }
  if (!dated.some((p) => p.name === by)) by = (dated.find((p) => p.type === 'date') || dated[0]).name
  if (measure !== 'count' && !numbers.some((p) => p.name === measure)) measure = 'count'
  const prop = dated.find((p) => p.name === by)

  const byDay = new Map()
  for (const r of ctx.rows) {
    const day = dayOf(r.values[prop.name], prop.type)
    if (!day) continue
    if (!byDay.has(day)) byDay.set(day, [])
    byDay.get(day).push(r)
  }
  const years = [...new Set([...byDay.keys()].map((d) => d.slice(0, 4)))].sort().reverse().slice(0, 10)
  if (range !== 'last' && !years.includes(range)) range = 'last'

  // The period, from the first day of its first week: the past 53 weeks, or one calendar year.
  const today = new Date(), last = range === 'last'
  const end = last ? new Date(today.getFullYear(), today.getMonth(), today.getDate()) : new Date(+range, 11, 31)
  const from = last ? addDays(end, -364) : new Date(+range, 0, 1)
  const start = addDays(from, -((from.getDay() - FIRST + 7) % 7))
  const weeks = Math.floor((end - start) / 864e5 / 7) + 1
  const value = (rows) => (measure === 'count' ? rows.length : rows.reduce((a, r) => a + (Number(r.values[measure]) || 0), 0))

  const cells = []
  for (let i = 0; i < weeks * 7; i++) {
    const d = addDays(start, i), key = ymd(d), inRange = d >= from && d <= end
    cells.push({ d, key, inRange, rows: inRange ? byDay.get(key) || [] : [] })
  }
  const active = cells.filter((c) => c.rows.length)
  const max = Math.max(0, ...active.map((c) => value(c.rows)))
  const level = (v) => (v <= 0 || max <= 0 ? 0 : Math.min(4, Math.max(1, Math.ceil((v / max) * 4))))
  let streak = 0, run = 0
  for (const c of cells) { if (!c.inRange) continue; run = c.rows.length ? run + 1 : 0; streak = Math.max(streak, run) }
  const tip = (c) => longDate.format(c.d) + ' · ' + (measure === 'count' ? plural('rows', c.rows.length) : t('sum', { name: measure }) + ' ' + fmt(value(c.rows)))
  if (picked && !active.some((c) => c.key === picked)) picked = null

  const pick = (opts, cur, set) => h('select', { onchange: (e) => { set(e.target.value); render(root, ctx) } }, opts.map(([v, label]) => h('option', { value: v, selected: v === cur ? '' : null }, label)))
  const grid = h('div', { class: 'hm-grid', style: `grid-template-columns:auto repeat(${weeks},minmax(9px,1fr));min-width:${weeks * 12 + 32}px` })
  // Month names above the week that holds the 1st; the first column gets its month too when there is room.
  const firsts = []
  for (let w = 0; w < weeks; w++) for (let k = 0; k < 7; k++) { const c = cells[w * 7 + k]; if (c.inRange && c.d.getDate() === 1) firsts.push([w, c.d]) }
  if (!firsts.length || firsts[0][0] >= 3) firsts.unshift([0, cells.find((c) => c.inRange).d])
  for (const [w, d] of firsts) grid.append(h('span', { class: 'hm-mon', style: `grid-row:1;grid-column:${w + 2}` }, monthName.format(d)))
  for (let k = 0; k < 7; k++) {
    const d = cells[k].d, show = [1, 3, 5].includes(d.getDay()) // label Mon, Wed and Fri like a contribution graph
    grid.append(h('span', { class: 'hm-wd', style: `grid-row:${k + 2};grid-column:1` }, show ? dayName.format(d) : ''))
  }
  cells.forEach((c, i) => {
    const pos = `grid-row:${(i % 7) + 2};grid-column:${Math.floor(i / 7) + 2}`
    if (!c.inRange) { grid.append(h('span', { style: pos })); return }
    const lv = level(value(c.rows)), cls = `hm-c l${lv}` + (picked === c.key ? ' on' : '')
    grid.append(c.rows.length
      ? h('button', { class: cls, style: pos, type: 'button', title: tip(c), 'aria-label': tip(c), onclick: () => { picked = picked === c.key ? null : c.key; render(root, ctx) } })
      : h('span', { class: cls, style: pos, title: tip(c) }))
  })

  const rowsIn = active.reduce((a, c) => a + c.rows.length, 0)
  const wrap = h('div', { class: 'hm' },
    h('div', { class: 'hm-bar' },
      dated.length > 1 && h('label', {}, t('by'), pick(dated.map((p) => [p.name, p.name]), by, (v) => { by = v; picked = null })),
      h('label', {}, t('range'), pick([['last', t('last')], ...years.map((y) => [y, y])], range, (v) => { range = v; picked = null })),
      h('label', {}, t('show'), pick([['count', t('count')], ...numbers.map((p) => [p.name, t('sum', { name: p.name })])], measure, (v) => { measure = v }))),
    h('div', { class: 'hm-scroll' }, grid),
    h('div', { class: 'hm-foot' },
      h('span', {}, rowsIn ? [plural('rows', rowsIn), plural('days', active.length), plural('streak', streak)].join(' · ') : t('none')),
      h('span', { class: 'hm-legend' }, h('span', {}, t('less')), [0, 1, 2, 3, 4].map((n) => h('span', { class: 'hm-c l' + n })), h('span', {}, t('more')))))
  const day = picked && active.find((c) => c.key === picked)
  if (day) {
    wrap.append(h('div', { class: 'hm-day' }, h('b', {}, tip(day)),
      h('ul', { class: 'hm-list' }, day.rows.slice(0, 200).map((r) => h('li', {}, h('a', { onclick: () => ctx.openRow(r.id) }, r.title || t('untitled')))))))
  }
  root.append(wrap)
  if (last) { const sc = wrap.querySelector('.hm-scroll'); sc.scrollLeft = sc.scrollWidth } // on a narrow screen, show the latest weeks first
}

views.define('heatmap', { name: t('name'), icon: 'grid-3x3', render, update: render })
