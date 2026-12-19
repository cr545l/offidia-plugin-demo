// Sketch page — a page type. pages.define(kind, …) is blocks.define with page: true: offidia adds
// "New Sketch page" to the sidebar's + menu and "Sketch page" to the slash menu, and the new page holds
// one full-page block of this kind. The strokes are the block's data (256 KB at most), saved with ctx.update.
const { pages } = offidia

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
  .sk-bar .sp{flex:1}
  .sk canvas{width:100%;height:640px;border:1px solid var(--line);border-radius:8px;background:var(--bg);touch-action:none;cursor:crosshair}
  .sk.ro canvas{cursor:default}
`}))

let strokes = [], color = COLORS[0], size = SIZES[1], ctxNow = null, canvas = null, info = null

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
  if (info) info.textContent = strokes.length ? `${strokes.length} stroke${strokes.length === 1 ? '' : 's'}` : ctxNow?.edit ? 'Draw here' : 'Empty sketch'
}
function save() {
  const data = { strokes }
  if (JSON.stringify(data).length > LIMIT) { strokes.pop(); paint(); offidia.ui.toast('This sketch is full. Start a new sketch page.'); return }
  ctxNow.update(data, { text: `Sketch · ${strokes.length} stroke${strokes.length === 1 ? '' : 's'}` })
}

function render(root, ctx) {
  ctxNow = ctx
  strokes = Array.isArray(ctx.data?.strokes) ? ctx.data.strokes : []
  root.textContent = ''
  const wrap = document.createElement('div'); wrap.className = 'sk' + (ctx.edit ? '' : ' ro')
  const bar = document.createElement('div'); bar.className = 'sk-bar'
  canvas = document.createElement('canvas')
  info = document.createElement('span')
  if (ctx.edit) {
    for (const c of COLORS) {
      const b = document.createElement('button'); b.className = 'sw' + (c === color ? ' on' : ''); b.style.background = ink(c); b.title = 'Color'
      b.onclick = () => { color = c; for (const x of bar.querySelectorAll('.sw')) x.classList.toggle('on', x === b) }
      bar.append(b)
    }
    for (const w of SIZES) {
      const b = document.createElement('button'); b.className = 'sz' + (w === size ? ' on' : ''); b.textContent = ['Fine', 'Medium', 'Bold'][SIZES.indexOf(w)]
      b.onclick = () => { size = w; for (const x of bar.querySelectorAll('.sz')) x.classList.toggle('on', x === b) }
      bar.append(b)
    }
    const undo = document.createElement('button'); undo.textContent = 'Undo stroke'; undo.onclick = () => { if (strokes.length) { strokes = strokes.slice(0, -1); paint(); save() } }
    const clear = document.createElement('button'); clear.textContent = 'Clear'; clear.onclick = () => { if (strokes.length) { strokes = []; paint(); save() } }
    const sp = document.createElement('span'); sp.className = 'sp'
    bar.append(sp, info, undo, clear)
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
  wrap.append(bar, canvas)
  root.append(wrap)
  paint()
}

new ResizeObserver(() => paint()).observe(document.body)
offidia.on('theme', () => paint())

pages.define('sketch', {
  name: 'Sketch',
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
