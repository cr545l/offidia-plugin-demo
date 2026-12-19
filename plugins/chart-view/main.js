// Chart view — a database view. Pick it in a database's view settings › Layout.
// offidia gives the view the rows the view shows (after its filters and sorts) as ctx.rows:
//   [{ id, title, values: { "<property name>": value } }]  and the properties as ctx.properties: [{ id, name, type, options? }].
// A view reads the rows of its own database without "doc:read". ctx.openRow(id) opens a row.
const { views } = offidia

const t = offidia.i18n({
  en: { name: 'Chart', empty: 'Add a select, status, multi-select or checkbox property to chart this database.', group: 'Group by', show: 'Show', count: 'Count', sum: 'Sum of {name}', row: '1 row', rows: '{n} rows', open: 'Show rows', none: 'No {name}', untitled: 'Untitled' },
  ko: { name: '차트', empty: '이 데이터베이스를 차트로 그리려면 선택 · 상태 · 다중 선택 · 체크박스 속성을 더하세요.', group: '그룹', show: '값', count: '개수', sum: '{name} 합계', row: '행 1개', rows: '행 {n}개', open: '행 보기', none: '{name} 없음', untitled: '제목 없음' },
  ja: { name: 'チャート', empty: 'このデータベースをチャートにするには、セレクト・ステータス・マルチセレクト・チェックボックスのプロパティを追加してください。', group: 'グループ', show: '表示', count: '件数', sum: '{name}の合計', row: '1行', rows: '{n}行', open: '行を表示', none: '{name}なし', untitled: '無題' },
  zh: { name: '图表', empty: '要把这个数据库画成图表，请添加单选、状态、多选或复选框属性。', group: '分组', show: '显示', count: '计数', sum: '{name} 总和', row: '1 行', rows: '{n} 行', open: '显示行', none: '无{name}', untitled: '无标题' },
  es: { name: 'Gráfico', empty: 'Añade una propiedad de selección, estado, selección múltiple o casilla para hacer un gráfico de esta base de datos.', group: 'Agrupar por', show: 'Mostrar', count: 'Recuento', sum: 'Suma de {name}', row: '1 fila', rows: '{n} filas', open: 'Ver filas', none: 'Sin {name}', untitled: 'Sin título' },
  fr: { name: 'Graphique', empty: 'Ajoutez une propriété sélection, statut, sélection multiple ou case à cocher pour représenter cette base de données.', group: 'Grouper par', show: 'Afficher', count: 'Nombre', sum: 'Somme de {name}', row: '1 ligne', rows: '{n} lignes', open: 'Voir les lignes', none: 'Sans {name}', untitled: 'Sans titre' },
})

const COLORS = { default: '#9b9a97', gray: '#9b9a97', brown: '#a27763', orange: '#f47230', yellow: '#f2a600', green: '#2ea36c', blue: '#2383e2', purple: '#9065b0', pink: '#e255a1', red: '#ec4647' }
const GROUPABLE = new Set(['select', 'status', 'multi_select', 'checkbox'])

document.head.append(Object.assign(document.createElement('style'), { textContent: `
  .cv{padding:8px 2px 12px;font-size:14px}
  .cv-bar{display:flex;gap:12px;align-items:center;margin-bottom:12px;color:var(--muted);font-size:13px;flex-wrap:wrap}
  .cv-bar label{display:flex;gap:6px;align-items:center}
  .cv select{font:inherit;color:var(--fg);background:var(--bg);border:1px solid var(--line);border-radius:5px;padding:2px 6px}
  .cv-row{display:grid;grid-template-columns:minmax(80px,180px) 1fr 70px;gap:10px;align-items:center;padding:3px 4px;border-radius:5px;cursor:pointer}
  .cv-row:hover{background:var(--hover)}
  .cv-name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .cv-track{height:18px;border-radius:4px;background:var(--hover);overflow:hidden}
  .cv-fill{height:100%;border-radius:4px;transition:width .25s}
  .cv-num{text-align:right;color:var(--muted);font-variant-numeric:tabular-nums}
  .cv-list{margin:2px 0 8px 24px;padding:0;list-style:none}
  .cv-list a{color:var(--fg);text-decoration:none;display:block;padding:2px 6px;border-radius:4px;cursor:pointer}
  .cv-list a:hover{background:var(--hover)}
  .cv-empty{color:var(--muted);padding:16px 4px}
`}))

// The frame lives as long as the view is on screen, so these choices survive redraws.
let groupBy = null, measure = 'count', open = null

const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v != null && v !== false) e.setAttribute(k, v)
  e.append(...kids.flat().filter((x) => x != null))
  return e
}
const fmt = (n) => n.toLocaleString(offidia.locale, { maximumFractionDigits: 2 })

function groupsOf(ctx, prop) {
  const map = new Map()
  for (const o of prop.options || []) map.set(o.name, { name: o.name, color: COLORS[o.color] || COLORS.default, rows: [] })
  if (prop.type === 'checkbox') { map.set('true', { name: '✓ ' + prop.name, color: COLORS.green, rows: [] }); map.set('false', { name: '✗ ' + prop.name, color: COLORS.gray, rows: [] }) }
  const none = { name: t('none', { name: prop.name }), color: COLORS.gray, rows: [] }
  for (const r of ctx.rows) {
    const v = r.values[prop.name]
    const keys = prop.type === 'checkbox' ? [String(!!v)] : Array.isArray(v) ? v : v == null || v === '' ? [] : [String(v)]
    if (!keys.length) none.rows.push(r)
    for (const k of keys) { if (!map.has(k)) map.set(k, { name: k, color: COLORS.default, rows: [] }); map.get(k).rows.push(r) }
  }
  return [...map.values(), ...(none.rows.length ? [none] : [])]
}

function render(root, ctx) {
  root.textContent = ''
  const props = ctx.properties.filter((p) => GROUPABLE.has(p.type)), numbers = ctx.properties.filter((p) => p.type === 'number')
  if (!props.length) { root.append(h('div', { class: 'cv cv-empty' }, t('empty'))); return }
  if (!props.some((p) => p.name === groupBy)) groupBy = props[0].name
  if (measure !== 'count' && !numbers.some((p) => p.name === measure)) measure = 'count'
  const prop = props.find((p) => p.name === groupBy)
  const value = (rows) => (measure === 'count' ? rows.length : rows.reduce((a, r) => a + (Number(r.values[measure]) || 0), 0))
  const groups = groupsOf(ctx, prop), max = Math.max(1, ...groups.map((g) => value(g.rows)))
  const pick = (opts, cur, set) => h('select', { onchange: (e) => { set(e.target.value); render(root, ctx) } }, opts.map(([v, label]) => h('option', { value: v, selected: v === cur ? '' : null }, label)))
  const wrap = h('div', { class: 'cv' },
    h('div', { class: 'cv-bar' },
      h('label', {}, t('group'), pick(props.map((p) => [p.name, p.name]), groupBy, (v) => { groupBy = v; open = null })),
      h('label', {}, t('show'), pick([['count', t('count')], ...numbers.map((p) => [p.name, t('sum', { name: p.name })])], measure, (v) => { measure = v })),
      h('span', {}, ctx.rows.length === 1 ? t('row') : t('rows', { n: fmt(ctx.rows.length) }))))
  for (const g of groups) {
    const v = value(g.rows)
    wrap.append(h('div', { class: 'cv-row', title: t('open'), onclick: () => { open = open === g.name ? null : g.name; render(root, ctx) } },
      h('span', { class: 'cv-name' }, g.name),
      h('div', { class: 'cv-track' }, h('div', { class: 'cv-fill', style: `width:${(Math.max(0, v) / max) * 100}%;background:${g.color}` })),
      h('span', { class: 'cv-num' }, fmt(v))))
    if (open === g.name) wrap.append(h('ul', { class: 'cv-list' }, g.rows.slice(0, 200).map((r) => h('li', {}, h('a', { onclick: () => ctx.openRow(r.id) }, r.title || t('untitled'))))))
  }
  root.append(wrap)
}

views.define('bars', { name: t('name'), icon: 'chart-bar', render, update: render })
