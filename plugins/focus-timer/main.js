// Focus timer — a sidebar panel. panels.add puts a button in the sidebar; the panel opens on the right.
// The panel frame lives while the panel is open; the "page" and "mode" events keep it in step with offidia.
const { panels, commands, doc, ui, on, settings } = offidia

settings.define([
  { key: 'focus', type: 'number', label: 'Focus minutes', default: 25 },
  { key: 'rest', type: 'number', label: 'Break minutes', default: 5 },
  { key: 'sound', type: 'toggle', label: 'Play a sound when time is up', default: true },
])

commands.add({ id: 'open', name: 'Open focus timer', hotkey: 'Alt+Shift+F', toolbar: { icon: 'timer', title: 'Focus timer' }, run: () => ui.openPanel('timer') })

document.head.append(Object.assign(document.createElement('style'), { textContent: `
  .ft{padding:18px 16px;display:flex;flex-direction:column;align-items:center;gap:14px;font-size:14px}
  .ft-page{color:var(--muted);font-size:13px;text-align:center;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .ft-ring{position:relative;width:200px;height:200px}
  .ft-ring svg{width:100%;height:100%;transform:rotate(-90deg)}
  .ft-time{position:absolute;inset:0;display:grid;place-items:center;font-size:40px;font-weight:600;font-variant-numeric:tabular-nums}
  .ft-phase{position:absolute;left:0;right:0;top:132px;text-align:center;color:var(--muted);font-size:12.5px;text-transform:uppercase;letter-spacing:.06em}
  .ft-btns{display:flex;gap:8px}
  .ft button{font:inherit;color:var(--fg);background:var(--bg);border:1px solid var(--line);border-radius:6px;padding:5px 14px;cursor:pointer}
  .ft button:hover{background:var(--hover)}
  .ft button.go{background:var(--accent);border-color:var(--accent);color:#fff}
  .ft-log{list-style:none;margin:0;padding:0;width:100%;font-size:13px;color:var(--muted)}
  .ft-log li{padding:3px 0;border-top:1px solid var(--line)}
`}))

let cfg = { focus: 25, rest: 5, sound: true }, phase = 'focus', left = 25 * 60, total = 25 * 60, timer = 0, pageId = null, pageTitle = '', edit = false
const done = [] // finished sessions while the panel is open
let paint = () => {}

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
const minutes = (v, d) => Math.min(180, Math.max(1, Number(v) || d))
function reset(p = phase) { clearInterval(timer); timer = 0; phase = p; total = left = minutes(p === 'focus' ? cfg.focus : cfg.rest, 25) * 60; paint() }
function beep() {
  if (!cfg.sound) return
  try {
    const ac = new AudioContext(), o = ac.createOscillator(), g = ac.createGain()
    o.frequency.value = 880; g.gain.setValueAtTime(0.15, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 1.2)
    o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 1.2)
  } catch { /* no sound */ }
}
function tick() {
  left -= 1
  if (left > 0) { paint(); return }
  beep()
  if (phase === 'focus') { done.push({ at: new Date(), min: Math.round(total / 60), page: pageTitle, pageId }); ui.toast('Focus session done. Take a break.') }
  else ui.toast('Break is over.')
  reset(phase === 'focus' ? 'rest' : 'focus')
}
async function follow(id) {
  pageId = id
  const p = id ? await doc.page(id) : null
  pageTitle = (p && p.title) || 'Untitled'
  paint()
}

panels.add({
  id: 'timer',
  name: 'Focus timer',
  icon: 'timer',
  async render(root, ctx) {
    edit = ctx.mode === 'edit'
    const R = 90, C = 2 * Math.PI * R
    root.innerHTML = `<div class="ft">
      <div class="ft-page"></div>
      <div class="ft-ring"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="${R}" fill="none" stroke="var(--line)" stroke-width="10"/>
        <circle class="arc" cx="100" cy="100" r="${R}" fill="none" stroke="var(--accent)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${C}"/></svg>
        <div class="ft-time"></div><div class="ft-phase"></div></div>
      <div class="ft-btns"><button class="go"></button><button class="rs">Reset</button><button class="sk">Skip</button></div>
      <ul class="ft-log"></ul></div>`
    const $ = (q) => root.querySelector(q)
    paint = () => {
      $('.ft-time').textContent = fmt(left)
      $('.ft-phase').textContent = phase === 'focus' ? 'Focus' : 'Break'
      $('.arc').style.strokeDashoffset = String(C * (1 - left / total))
      $('.arc').style.stroke = phase === 'focus' ? 'var(--accent)' : 'var(--ok)'
      $('.go').textContent = timer ? 'Pause' : left < total ? 'Resume' : 'Start'
      $('.ft-page').textContent = pageTitle ? 'On: ' + pageTitle : ''
      const log = $('.ft-log'); log.textContent = ''
      for (const d of done.slice().reverse()) {
        const li = document.createElement('li')
        li.textContent = `✓ ${d.min} min · ${d.at.toLocaleTimeString(offidia.lang, { hour: '2-digit', minute: '2-digit' })} · ${d.page} `
        if (edit && d.pageId && !d.logged) {
          const b = document.createElement('button'); b.textContent = 'Log to page'; b.style.cssText = 'padding:0 8px;margin-left:4px;font-size:12px'
          b.onclick = async () => {
            await doc.appendMarkdown(d.pageId, `- [x] Focus session · ${d.min} min · ${d.at.toLocaleString(offidia.lang)}`)
            d.logged = true; paint(); ui.toast('Logged to ' + d.page)
          }
          li.append(b)
        }
        log.append(li)
      }
    }
    $('.go').onclick = () => { if (timer) { clearInterval(timer); timer = 0 } else timer = setInterval(tick, 1000); paint() }
    $('.rs').onclick = () => reset()
    $('.sk').onclick = () => reset(phase === 'focus' ? 'rest' : 'focus')
    cfg = await settings.get()
    reset('focus')
    await follow(ctx.pageId)
  },
})

// Only the panel frame needs to follow along (the hidden main frame runs the command).
if (offidia.context === 'panel') {
  on('page', (e) => follow(e.pageId))
  on('mode', (e) => { edit = e.mode === 'edit'; paint() })
  on('settings', (v) => { cfg = v; if (!timer) reset() })
}
