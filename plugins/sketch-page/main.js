// Sketch page — a page type. pages.define(kind, …) is blocks.define with page: true: offidia adds
// "New Sketch page" to the sidebar's + menu and "Sketch page" to the slash menu, and the new page holds
// one full-page block of this kind. The strokes are the block's data (256 KB at most), saved with ctx.update.
const { pages } = offidia

const t = offidia.i18n({
  en: { name: 'Sketch', stroke: '1 stroke', strokes: '{n} strokes', draw: 'Draw here', empty: 'Empty sketch', full: 'This sketch is full. Start a new sketch page.', snap: 'Sketch · {strokes}', color: 'Color', fine: 'Fine', medium: 'Medium', bold: 'Bold', undo: 'Undo stroke', clear: 'Clear' },
  ko: { name: '스케치', stroke: '획 1개', strokes: '획 {n}개', draw: '여기에 그리세요', empty: '빈 스케치', full: '이 스케치는 가득 찼습니다. 새 스케치 페이지를 만드세요.', snap: '스케치 · {strokes}', color: '색', fine: '가늘게', medium: '보통', bold: '굵게', undo: '획 되돌리기', clear: '모두 지우기' },
  ja: { name: 'スケッチ', stroke: '1ストローク', strokes: '{n}ストローク', draw: 'ここに描いてください', empty: '空のスケッチ', full: 'このスケッチはいっぱいです。新しいスケッチページを作ってください。', snap: 'スケッチ · {strokes}', color: '色', fine: '細', medium: '中', bold: '太', undo: '1画戻す', clear: 'すべて消去' },
  zh: { name: '草图', stroke: '1 笔', strokes: '{n} 笔', draw: '在这里画', empty: '空白草图', full: '此草图已满，请新建一个草图页面。', snap: '草图 · {strokes}', color: '颜色', fine: '细', medium: '中', bold: '粗', undo: '撤销一笔', clear: '清空' },
  es: { name: 'Boceto', stroke: '1 trazo', strokes: '{n} trazos', draw: 'Dibuja aquí', empty: 'Boceto vacío', full: 'Este boceto está lleno. Crea una nueva página de boceto.', snap: 'Boceto · {strokes}', color: 'Color', fine: 'Fino', medium: 'Medio', bold: 'Grueso', undo: 'Deshacer trazo', clear: 'Borrar todo' },
  fr: { name: 'Croquis', stroke: '1 trait', strokes: '{n} traits', draw: 'Dessinez ici', empty: 'Croquis vide', full: 'Ce croquis est plein. Créez une nouvelle page de croquis.', snap: 'Croquis · {strokes}', color: 'Couleur', fine: 'Fin', medium: 'Moyen', bold: 'Épais', undo: 'Annuler le trait', clear: 'Tout effacer' },
})
const count = (n) => (n === 1 ? t('stroke') : t('strokes', { n }))

const COLORS = ['#37352f', '#e03e3e', '#2383e2', '#0f9d58', '#f2a600', '#9065b0']
const SIZES = [2, 5, 12]
const LIMIT = 240000 // stay under the 256 KB data limit

document.head.append(Object.assign(document.createElement('style'), { textContent: `
  .sk{display:flex;flex-direction:column;gap:8px;padding:4px 0}
  .sk-bar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:13px;color:var(--muted)}
  .sk-bar button{font:inherit;color:var(--fg);background:var(--bg);border:1px solid var(--line);border-radius:6px;padding:3px 10px;cursor:pointer}
  .sk-bar button:hover{background:var(--hover)}
  .sk-bar .sw{width:22px;height:22px;padding:0;border-radius:50%;border:2px solid transparent}
  .sk-bar .sw.on,.sk-bar .sz.on{outline:2px solid var(--accent);outline-offset:1px}
  .sk-bar .inf{flex:1 1 0;min-width:0;text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis} /* zero basis: its text never decides where the bar wraps */
  .sk-pad{position:relative}
  .sk-hint{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:15px;pointer-events:none;user-select:none}
  .sk canvas{display:block;width:100%;height:640px;border:1px solid var(--line);border-radius:8px;background:var(--bg);touch-action:none;cursor:crosshair}
  .sk.ro canvas{cursor:default}
`}))

let strokes = [], color = COLORS[0], size = SIZES[1], ctxNow = null, canvas = null, info = null, hint = null

const dark = () => offidia.theme.mode === 'dark'
const ink = (c) => (c === COLORS[0] && dark() ? '#e3e2e0' : c) // the default ink follows the theme

function paint() {
  if (!canvas) return
  const r = canvas.getBoundingClientRect(), dpr = devicePixelRatio || 1
  canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr)
  const g = canvas.getContext('2d')
  g.setTransform(dpr * r.width / 1000, 0, 0, dpr * r.width / 1000, 0, 0) // strokes use a 1000-wide coordinate space
  g.lineCap = 'round'; g.lineJoin = 'round'
  for (const s of strokes) {
    g.strokeStyle = ink(s.c); g.lineWidth = s.w; g.beginPath()
    for (let i = 0; i < s.p.length; i += 2) (i ? g.lineTo : g.moveTo).call(g, s.p[i], s.p[i + 1])
    if (s.p.length === 2) g.lineTo(s.p[0] + 0.1, s.p[1])
    g.stroke()
  }
  // Changing this text must not move the canvas mid-stroke: the bar's layout ignores it (.inf) and the empty hint floats over the canvas.
  if (info) info.textContent = strokes.length ? count(strokes.length) : ''
  if (hint) hint.style.display = strokes.length ? 'none' : ''
}
function save() {
  const data = { strokes }
  if (JSON.stringify(data).length > LIMIT) { strokes.pop(); paint(); offidia.ui.toast(t('full')); return }
  ctxNow.update(data, { text: t('snap', { strokes: count(strokes.length) }) })
}

function render(root, ctx) {
  ctxNow = ctx
  strokes = Array.isArray(ctx.data?.strokes) ? ctx.data.strokes : []
  root.textContent = ''
  const wrap = document.createElement('div'); wrap.className = 'sk' + (ctx.edit ? '' : ' ro')
  const bar = document.createElement('div'); bar.className = 'sk-bar'
  canvas = document.createElement('canvas')
  info = document.createElement('span'); info.className = 'inf'
  const pad = document.createElement('div'); pad.className = 'sk-pad'
  hint = document.createElement('div'); hint.className = 'sk-hint'; hint.textContent = ctx.edit ? t('draw') : t('empty')
  pad.append(canvas, hint)
  if (ctx.edit) {
    for (const c of COLORS) {
      const b = document.createElement('button'); b.className = 'sw' + (c === color ? ' on' : ''); b.style.background = ink(c); b.title = t('color')
      b.onclick = () => { color = c; for (const x of bar.querySelectorAll('.sw')) x.classList.toggle('on', x === b) }
      bar.append(b)
    }
    for (const w of SIZES) {
      const b = document.createElement('button'); b.className = 'sz' + (w === size ? ' on' : ''); b.textContent = [t('fine'), t('medium'), t('bold')][SIZES.indexOf(w)]
      b.onclick = () => { size = w; for (const x of bar.querySelectorAll('.sz')) x.classList.toggle('on', x === b) }
      bar.append(b)
    }
    const undo = document.createElement('button'); undo.textContent = t('undo'); undo.onclick = () => { if (strokes.length) { strokes = strokes.slice(0, -1); paint(); save() } }
    const clear = document.createElement('button'); clear.textContent = t('clear'); clear.onclick = () => { if (strokes.length) { strokes = []; paint(); save() } }
    bar.append(info, undo, clear)
    let cur = null
    const at = (e) => { const r = canvas.getBoundingClientRect(), k = 1000 / r.width; return [Math.round((e.clientX - r.left) * k), Math.round((e.clientY - r.top) * k)] }
    canvas.onpointerdown = (e) => { canvas.setPointerCapture(e.pointerId); cur = { c: color, w: size, p: at(e) }; strokes = [...strokes, cur]; paint() }
    canvas.onpointermove = (e) => {
      if (!cur) return
      const [x, y] = at(e), n = cur.p.length
      if (Math.hypot(x - cur.p[n - 2], y - cur.p[n - 1]) < 3) return // fewer points, smaller data
      cur.p.push(x, y); paint()
    }
    canvas.onpointerup = canvas.onpointercancel = () => { if (cur) { cur = null; save() } }
  } else bar.append(info)
  wrap.append(bar, pad)
  root.append(wrap)
  paint()
}

new ResizeObserver(() => paint()).observe(document.body)
offidia.on('theme', () => paint())

pages.define('sketch', {
  name: t('name'),
  icon: 'pencil',
  data: { strokes: [] },
  render,
  update(root, ctx) {
    ctxNow = ctx
    const same = JSON.stringify(ctx.data?.strokes || []) === JSON.stringify(strokes)
    const editable = !root.querySelector('.sk.ro')
    if (same && editable === ctx.edit) return
    render(root, ctx)
  },
})
