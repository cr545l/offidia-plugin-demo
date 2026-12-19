// Focus timer — a sidebar panel. panels.add puts a button in the sidebar; the panel opens on the right.
// The panel frame lives while the panel is open; the "page" and "mode" events keep it in step with offidia.
const { panels, commands, doc, ui, on, settings } = offidia

const t = offidia.i18n({
  en: { name: 'Focus timer', open: 'Open focus timer', focusMin: 'Focus minutes', restMin: 'Break minutes', sound: 'Play a sound when time is up', focus: 'Focus', rest: 'Break',
    start: 'Start', pause: 'Pause', resume: 'Resume', reset: 'Reset', skip: 'Skip', on: 'On: {title}', untitled: 'Untitled', doneFocus: 'Focus session done. Take a break.', doneRest: 'Break is over.',
    entry: '✓ {min} min · {time} · {page}', log: 'Log to page', logLine: '- [x] Focus session · {min} min · {at}', logged: 'Logged to “{page}”' },
  ko: { name: '집중 타이머', open: '집중 타이머 열기', focusMin: '집중 시간(분)', restMin: '쉬는 시간(분)', sound: '시간이 다 되면 소리 내기', focus: '집중', rest: '휴식',
    start: '시작', pause: '일시 정지', resume: '계속', reset: '처음으로', skip: '건너뛰기', on: '지금: {title}', untitled: '제목 없음', doneFocus: '집중 시간이 끝났습니다. 잠시 쉬세요.', doneRest: '쉬는 시간이 끝났습니다.',
    entry: '✓ {min}분 · {time} · {page}', log: '페이지에 기록', logLine: '- [x] 집중 · {min}분 · {at}', logged: '“{page}”에 기록했습니다' },
  ja: { name: '集中タイマー', open: '集中タイマーを開く', focusMin: '集中時間（分）', restMin: '休憩時間（分）', sound: '時間になったら音を鳴らす', focus: '集中', rest: '休憩',
    start: 'スタート', pause: '一時停止', resume: '再開', reset: 'リセット', skip: 'スキップ', on: '表示中: {title}', untitled: '無題', doneFocus: '集中セッションが終わりました。休憩しましょう。', doneRest: '休憩が終わりました。',
    entry: '✓ {min}分 · {time} · {page}', log: 'ページに記録', logLine: '- [x] 集中セッション · {min}分 · {at}', logged: '「{page}」に記録しました' },
  zh: { name: '专注计时器', open: '打开专注计时器', focusMin: '专注时长（分钟）', restMin: '休息时长（分钟）', sound: '时间到时播放提示音', focus: '专注', rest: '休息',
    start: '开始', pause: '暂停', resume: '继续', reset: '重置', skip: '跳过', on: '当前：{title}', untitled: '无标题', doneFocus: '专注时段结束，休息一下吧。', doneRest: '休息结束。',
    entry: '✓ {min} 分钟 · {time} · {page}', log: '记录到页面', logLine: '- [x] 专注时段 · {min} 分钟 · {at}', logged: '已记录到“{page}”' },
  es: { name: 'Temporizador de concentración', open: 'Abrir temporizador de concentración', focusMin: 'Minutos de concentración', restMin: 'Minutos de descanso', sound: 'Sonar al terminar el tiempo', focus: 'Concentración', rest: 'Descanso',
    start: 'Empezar', pause: 'Pausar', resume: 'Reanudar', reset: 'Reiniciar', skip: 'Saltar', on: 'En: {title}', untitled: 'Sin título', doneFocus: 'Sesión de concentración terminada. Toma un descanso.', doneRest: 'Se acabó el descanso.',
    entry: '✓ {min} min · {time} · {page}', log: 'Anotar en la página', logLine: '- [x] Sesión de concentración · {min} min · {at}', logged: 'Anotado en «{page}»' },
  fr: { name: 'Minuteur de concentration', open: 'Ouvrir le minuteur de concentration', focusMin: 'Minutes de concentration', restMin: 'Minutes de pause', sound: 'Jouer un son à la fin', focus: 'Concentration', rest: 'Pause',
    start: 'Démarrer', pause: 'Mettre en pause', resume: 'Reprendre', reset: 'Réinitialiser', skip: 'Passer', on: 'Sur : {title}', untitled: 'Sans titre', doneFocus: 'Session de concentration terminée. Faites une pause.', doneRest: 'La pause est terminée.',
    entry: '✓ {min} min · {time} · {page}', log: 'Noter dans la page', logLine: '- [x] Session de concentration · {min} min · {at}', logged: 'Noté dans « {page} »' },
})

settings.define([
  { key: 'focus', type: 'number', label: t('focusMin'), default: 25 },
  { key: 'rest', type: 'number', label: t('restMin'), default: 5 },
  { key: 'sound', type: 'toggle', label: t('sound'), default: true },
])

commands.add({ id: 'open', name: t('open'), hotkey: 'Alt+Shift+F', toolbar: { icon: 'timer', title: t('name') }, run: () => ui.openPanel('timer') })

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
  if (phase === 'focus') { done.push({ at: new Date(), min: Math.round(total / 60), page: pageTitle, pageId }); ui.toast(t('doneFocus')) }
  else ui.toast(t('doneRest'))
  reset(phase === 'focus' ? 'rest' : 'focus')
}
async function follow(id) {
  pageId = id
  const p = id ? await doc.page(id) : null
  pageTitle = (p && p.title) || t('untitled')
  paint()
}

panels.add({
  id: 'timer',
  name: t('name'),
  icon: 'timer',
  async render(root, ctx) {
    edit = ctx.mode === 'edit'
    const R = 90, C = 2 * Math.PI * R
    root.innerHTML = `<div class="ft">
      <div class="ft-page"></div>
      <div class="ft-ring"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="${R}" fill="none" stroke="var(--line)" stroke-width="10"/>
        <circle class="arc" cx="100" cy="100" r="${R}" fill="none" stroke="var(--accent)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${C}"/></svg>
        <div class="ft-time"></div><div class="ft-phase"></div></div>
      <div class="ft-btns"><button class="go"></button><button class="rs"></button><button class="sk"></button></div>
      <ul class="ft-log"></ul></div>`
    const $ = (q) => root.querySelector(q)
    $('.rs').textContent = t('reset'); $('.sk').textContent = t('skip')
    paint = () => {
      $('.ft-time').textContent = fmt(left)
      $('.ft-phase').textContent = phase === 'focus' ? t('focus') : t('rest')
      $('.arc').style.strokeDashoffset = String(C * (1 - left / total))
      $('.arc').style.stroke = phase === 'focus' ? 'var(--accent)' : 'var(--ok)'
      $('.go').textContent = timer ? t('pause') : left < total ? t('resume') : t('start')
      $('.ft-page').textContent = pageTitle ? t('on', { title: pageTitle }) : ''
      const log = $('.ft-log'); log.textContent = ''
      for (const d of done.slice().reverse()) {
        const li = document.createElement('li')
        li.textContent = t('entry', { min: d.min, time: d.at.toLocaleTimeString(offidia.locale, { hour: '2-digit', minute: '2-digit' }), page: d.page }) + ' '
        if (edit && d.pageId && !d.logged) {
          const b = document.createElement('button'); b.textContent = t('log'); b.style.cssText = 'padding:0 8px;margin-left:4px;font-size:12px'
          b.onclick = async () => {
            await doc.appendMarkdown(d.pageId, t('logLine', { min: d.min, at: d.at.toLocaleString(offidia.locale) }))
            d.logged = true; paint(); ui.toast(t('logged', { page: d.page }))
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
