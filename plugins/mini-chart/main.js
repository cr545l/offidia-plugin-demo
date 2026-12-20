// Mini chart — a block type. The block's data (title, kind, rows) is stored in the page; this frame draws it
// and, in edit mode, shows a small editor. ctx.update(data, snapshot) saves the data in one undo step and
// leaves a text snapshot that offidia shows where the plugin is not running (another browser, an export).
const { blocks, slash } = offidia

const t = offidia.i18n({
  en: { name: 'Mini chart', hint: 'Type the numbers in, no database', kw: 'graph plot', sample: 'Visitors', bar: 'Bar', line: 'Line', donut: 'Donut', empty: 'No data yet', label: 'Label', title: 'Title', remove: 'Remove row', add: '+ Add row' },
  ko: { name: '미니 차트', hint: '값을 직접 적는 차트 · 데이터베이스 없이', kw: '차트 그래프', sample: '방문자', bar: '막대', line: '꺾은선', donut: '도넛', empty: '아직 데이터가 없습니다', label: '이름', title: '제목', remove: '줄 지우기', add: '+ 줄 추가' },
  ja: { name: 'ミニチャート', hint: '値を直接入力するグラフ・データベース不要', kw: 'チャート グラフ', sample: '訪問者', bar: '棒', line: '折れ線', donut: 'ドーナツ', empty: 'まだデータがありません', label: 'ラベル', title: 'タイトル', remove: '行を削除', add: '+ 行を追加' },
  zh: { name: '迷你图表', hint: '直接填写数值的图表，无需数据库', kw: '图表 图形', sample: '访客', bar: '柱状', line: '折线', donut: '环形', empty: '还没有数据', label: '标签', title: '标题', remove: '删除行', add: '+ 添加行' },
  es: { name: 'Minigráfico', hint: 'Escribe tú los valores, sin base de datos', kw: 'gráfico gráfica', sample: 'Visitantes', bar: 'Barras', line: 'Líneas', donut: 'Anillo', empty: 'Aún no hay datos', label: 'Etiqueta', title: 'Título', remove: 'Quitar fila', add: '+ Añadir fila' },
  fr: { name: 'Mini graphique', hint: 'Saisissez vos valeurs, sans base de données', kw: 'graphique diagramme', sample: 'Visiteurs', bar: 'Barres', line: 'Courbe', donut: 'Anneau', empty: 'Pas encore de données', label: 'Libellé', title: 'Titre', remove: 'Supprimer la ligne', add: '+ Ajouter une ligne' },
})

const PALETTE = ['#2383e2', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#6a4ce2', '#ec4647', '#008a17']
// The sample a new block starts with, in the app language: month names come from Intl, so they need no table.
const month = (m) => new Date(2026, m, 1).toLocaleDateString(offidia.locale, { month: 'short' })
const SAMPLE = { title: t('sample'), type: 'bar', items: [120, 180, 150, 240].map((value, i) => ({ label: month(i), value })) }
const KINDS = [['bar', t('bar')], ['line', t('line')], ['donut', t('donut')]]

document.head.append(Object.assign(document.createElement('style'), { textContent: `
  .mc{padding:4px 0}
  .mc-title{font-weight:600;margin:0 0 6px;font-size:15px}
  .mc-chart svg{display:block;width:100%;overflow:visible}
  .mc-chart text{font:12px var(--font);fill:var(--muted)}
  .mc-legend{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12.5px;color:var(--muted);margin-top:6px}
  .mc-legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}
  .mc-edit{margin-top:10px;border-top:1px solid var(--line);padding-top:8px;display:flex;flex-direction:column;gap:6px;font-size:13px}
  .mc-row{display:flex;gap:6px;align-items:center}
  .mc input{font:inherit;color:var(--fg);background:transparent;border:1px solid var(--line);border-radius:5px;padding:3px 7px;min-width:0}
  .mc input:focus{outline:none;border-color:var(--accent)}
  .mc-row .lb{flex:1}.mc-row .vl{width:90px;text-align:right}
  .mc button{font:inherit;color:var(--muted);background:none;border:1px solid transparent;border-radius:5px;padding:2px 8px;cursor:pointer}
  .mc button:hover{background:var(--hover);color:var(--fg)}
  .mc button.on{border-color:var(--line);color:var(--fg);background:var(--hover)}
  .mc-kinds{display:flex;gap:4px;align-items:center}
  .mc-kinds .t{flex:1}
`}))

let state = null, saveTimer = 0, ctxNow = null

const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v != null && v !== false) e.setAttribute(k, v)
  e.append(...kids.flat().filter((x) => x != null))
  return e
}
const s = (tag, attrs = {}) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e }
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0)
const clean = (d) => ({
  title: typeof d?.title === 'string' ? d.title : SAMPLE.title,
  type: KINDS.some(([k]) => k === d?.type) ? d.type : 'bar',
  items: Array.isArray(d?.items) ? d.items.slice(0, 40).map((x) => ({ label: String(x?.label ?? ''), value: num(x?.value) })) : SAMPLE.items,
})
const snapshot = (d) => ({ text: `${d.title ? d.title + ': ' : ''}${d.items.map((x) => `${x.label} ${x.value.toLocaleString(offidia.locale)}`).join(', ')}` })

function drawChart(box, d) {
  box.textContent = ''
  const W = Math.max(240, box.clientWidth || 600), H = 200, items = d.items.filter((x) => x.label || x.value)
  if (!items.length) { box.append(h('div', { style: 'color:var(--muted);font-size:13px' }, t('empty'))); return }
  const svg = s('svg', { viewBox: `0 0 ${W} ${H + 24}`, role: 'img', 'aria-label': snapshot(d).text })
  if (d.type === 'donut') {
    const total = items.reduce((a, x) => a + Math.max(0, x.value), 0) || 1, r = 80, cx = W / 2, cy = H / 2 + 8, C = 2 * Math.PI * r
    let off = 0
    items.forEach((x, i) => {
      const len = (Math.max(0, x.value) / total) * C
      svg.append(s('circle', { cx, cy, r, fill: 'none', stroke: PALETTE[i % PALETTE.length], 'stroke-width': 34, 'stroke-dasharray': `${len} ${C - len}`, 'stroke-dashoffset': -off, transform: `rotate(-90 ${cx} ${cy})` }))
      off += len
    })
    const label = s('text', { x: cx, y: cy + 5, 'text-anchor': 'middle', style: 'font-size:15px;font-weight:600;fill:var(--fg)' }); label.textContent = total.toLocaleString(offidia.locale)
    svg.append(label)
    box.append(svg, h('div', { class: 'mc-legend' }, items.map((x, i) => h('span', {}, h('i', { style: `background:${PALETTE[i % PALETTE.length]}` }), `${x.label} · ${Math.round((Math.max(0, x.value) / total) * 100)}%`))))
    return
  }
  const max = Math.max(...items.map((x) => x.value), 0) || 1, min = Math.min(0, ...items.map((x) => x.value))
  const y = (v) => 8 + (H - 16) * (1 - (v - min) / (max - min || 1)), step = W / items.length
  svg.append(s('line', { x1: 0, x2: W, y1: y(0), y2: y(0), style: 'stroke:var(--line)' }))
  const pts = []
  items.forEach((x, i) => {
    const cx = step * i + step / 2
    if (d.type === 'bar') {
      const bw = Math.min(56, step * 0.6)
      svg.append(s('rect', { x: cx - bw / 2, y: Math.min(y(x.value), y(0)), width: bw, height: Math.max(1, Math.abs(y(x.value) - y(0))), rx: 3, fill: PALETTE[0] }))
    } else pts.push([cx, y(x.value)])
    const lab = s('text', { x: cx, y: H + 18, 'text-anchor': 'middle' }); lab.textContent = x.label
    const val = s('text', { x: cx, y: Math.min(y(x.value), y(0)) - 5, 'text-anchor': 'middle', style: 'fill:var(--fg)' }); val.textContent = x.value.toLocaleString(offidia.locale)
    svg.append(lab, val)
  })
  if (pts.length) {
    svg.append(s('polyline', { points: pts.map((p) => p.join(',')).join(' '), fill: 'none', stroke: PALETTE[0], 'stroke-width': 2.5, 'stroke-linejoin': 'round' }))
    for (const [px, py] of pts) svg.append(s('circle', { cx: px, cy: py, r: 3.5, fill: PALETTE[0] }))
  }
  box.append(svg)
}

function save() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => { ctxNow.update(state, snapshot(state)).catch((e) => console.warn(e)) }, 350)
}

function render(root, ctx) {
  ctxNow = ctx
  state = clean(ctx.data)
  root.textContent = ''
  const chart = h('div', { class: 'mc-chart' })
  const title = h('div', { class: 'mc-title' }, state.title)
  const wrap = h('div', { class: 'mc' }, title, chart)
  root.append(wrap)
  const redraw = () => { title.textContent = state.title; title.hidden = !state.title; drawChart(chart, state) }
  redraw()
  let lastW = chart.clientWidth
  new ResizeObserver(() => { if (chart.clientWidth !== lastW) { lastW = chart.clientWidth; drawChart(chart, state) } }).observe(chart) // the frame can change width
  if (!ctx.edit) return
  const rows = h('div', { class: 'mc-rows' })
  const paintRows = () => {
    rows.textContent = ''
    state.items.forEach((x, i) => rows.append(h('div', { class: 'mc-row' },
      h('input', { class: 'lb', value: x.label, placeholder: t('label'), oninput: (e) => { x.label = e.target.value; redraw(); save() } }),
      h('input', { class: 'vl', value: String(x.value), inputmode: 'decimal', oninput: (e) => { x.value = num(e.target.value); redraw(); save() } }),
      h('button', { title: t('remove'), onclick: () => { state.items.splice(i, 1); paintRows(); redraw(); save() } }, '×'))))
  }
  paintRows()
  const kinds = h('div', { class: 'mc-kinds' },
    h('input', { class: 't', value: state.title, placeholder: t('title'), oninput: (e) => { state.title = e.target.value; redraw(); save() } }),
    KINDS.map(([k, label]) => h('button', { class: state.type === k ? 'on' : null, onclick: (e) => {
      state.type = k
      for (const b of kinds.querySelectorAll('button')) b.classList.toggle('on', b === e.currentTarget)
      redraw(); save()
    } }, label)))
  wrap.append(h('div', { class: 'mc-edit' }, kinds, rows,
    h('div', {}, h('button', { onclick: () => { state.items.push({ label: '', value: 0 }); paintRows(); redraw(); save(); rows.lastChild.querySelector('input').focus() } }, t('add')))))
}

blocks.define('chart', {
  name: t('name'),
  icon: 'chart-column',
  data: SAMPLE,
  render,
  // Called when the block's data changes from outside (undo, another tab). Skip our own echo.
  update(root, ctx) {
    ctxNow = ctx
    const same = JSON.stringify(clean(ctx.data)) === JSON.stringify(state), hasEditor = !!root.querySelector('.mc-edit')
    if (same && hasEditor === ctx.edit) return
    render(root, ctx)
  },
})

slash.add({ id: 'chart', label: t('name'), hint: t('hint'), icon: 'chart-column', keywords: 'chart graph plot ' + t('kw'), block: 'chart' })
