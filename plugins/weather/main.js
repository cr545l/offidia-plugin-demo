// Weather — network access and settings.
// A plugin frame cannot reach the network unless manifest.json lists the origins ("net:https://host"); offidia
// shows them to the user before install. settings.define adds a Settings… button to the plugin's row in
// Settings › Plugins; the values are stored in the document (type "secret" values stay in this browser only).
const { blocks, slash, settings, on } = offidia

settings.define([
  { key: 'units', type: 'select', label: 'Temperature', options: [{ value: 'celsius', label: '°C' }, { value: 'fahrenheit', label: '°F' }], default: 'celsius' },
  { key: 'city', type: 'text', label: 'Default city', description: 'Used by weather blocks that have no city of their own.', default: 'Seoul', placeholder: 'Seoul' },
])

const WMO = { 0: ['☀️', 'Clear'], 1: ['🌤️', 'Mainly clear'], 2: ['⛅', 'Partly cloudy'], 3: ['☁️', 'Overcast'], 45: ['🌫️', 'Fog'], 48: ['🌫️', 'Rime fog'],
  51: ['🌦️', 'Light drizzle'], 53: ['🌦️', 'Drizzle'], 55: ['🌧️', 'Heavy drizzle'], 61: ['🌦️', 'Light rain'], 63: ['🌧️', 'Rain'], 65: ['🌧️', 'Heavy rain'],
  66: ['🌧️', 'Freezing rain'], 67: ['🌧️', 'Freezing rain'], 71: ['🌨️', 'Light snow'], 73: ['🌨️', 'Snow'], 75: ['❄️', 'Heavy snow'], 77: ['🌨️', 'Snow grains'],
  80: ['🌦️', 'Showers'], 81: ['🌧️', 'Showers'], 82: ['⛈️', 'Violent showers'], 85: ['🌨️', 'Snow showers'], 86: ['❄️', 'Snow showers'], 95: ['⛈️', 'Thunderstorm'], 96: ['⛈️', 'Thunderstorm'], 99: ['⛈️', 'Thunderstorm'] }
const wmo = (c) => WMO[c] || ['🌡️', 'Unknown']

document.head.append(Object.assign(document.createElement('style'), { textContent: `
  .wx{border:1px solid var(--line);border-radius:10px;padding:12px 16px;display:flex;flex-direction:column;gap:10px}
  .wx-top{display:flex;align-items:center;gap:14px}
  .wx-icon{font-size:40px;line-height:1}
  .wx-temp{font-size:30px;font-weight:600}
  .wx-sub{color:var(--muted);font-size:13px}
  .wx-days{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
  .wx-day{background:var(--hover);border-radius:8px;padding:6px 8px;font-size:13px;text-align:center}
  .wx-day b{display:block;font-weight:500;color:var(--muted)}
  .wx-form{display:flex;gap:6px}
  .wx input{flex:1;font:inherit;font-size:13px;color:var(--fg);background:transparent;border:1px solid var(--line);border-radius:5px;padding:3px 8px}
  .wx button{font:inherit;font-size:13px;color:var(--fg);background:var(--bg);border:1px solid var(--line);border-radius:5px;padding:3px 10px;cursor:pointer}
  .wx .err{color:var(--danger);font-size:13px}
`}))

let cfg = null, ctxNow = null, root = null
const getJson = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() }

async function geocode(name) {
  const j = await getJson('https://geocoding-api.open-meteo.com/v1/search?count=1&format=json&language=' + encodeURIComponent(offidia.lang) + '&name=' + encodeURIComponent(name))
  const g = j.results && j.results[0]
  if (!g) throw new Error(`No place called “${name}”.`)
  return { city: g.name, label: [g.name, g.admin1, g.country].filter(Boolean).join(', '), lat: g.latitude, lon: g.longitude }
}
async function forecast(p, units) {
  const q = `latitude=${p.lat}&longitude=${p.lon}&timezone=auto&forecast_days=4&temperature_unit=${units}`
    + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min'
  return getJson('https://api.open-meteo.com/v1/forecast?' + q)
}

async function draw() {
  if (!root || !ctxNow) return
  const ctx = ctxNow, d = ctx.data || {}
  cfg = cfg || (await settings.get())
  const box = document.createElement('div'); box.className = 'wx'
  const status = (t, cls = 'wx-sub') => { const e = document.createElement('div'); e.className = cls; e.textContent = t; return e }
  root.replaceChildren(box)
  try {
    const place = d.lat != null ? d : await geocode(cfg.city || 'Seoul')
    box.append(status('Loading weather for ' + place.label + '…'))
    const w = await forecast(place, cfg.units === 'fahrenheit' ? 'fahrenheit' : 'celsius')
    const u = w.current_units.temperature_2m, [icon, text] = wmo(w.current.weather_code)
    box.innerHTML = `<div class="wx-top"><div class="wx-icon">${icon}</div><div><div class="wx-temp">${Math.round(w.current.temperature_2m)}${u}</div>
      <div class="wx-sub"></div></div></div><div class="wx-days"></div>`
    box.querySelector('.wx-sub').textContent = `${place.label} · ${text} · feels ${Math.round(w.current.apparent_temperature)}${u} · humidity ${w.current.relative_humidity_2m}% · wind ${Math.round(w.current.wind_speed_10m)} km/h`
    const days = box.querySelector('.wx-days')
    for (let i = 1; i < 4; i++) {
      const day = document.createElement('div'); day.className = 'wx-day'
      const name = new Date(w.daily.time[i] + 'T12:00').toLocaleDateString(offidia.lang, { weekday: 'short' })
      day.innerHTML = `<b></b>${wmo(w.daily.weather_code[i])[0]} ${Math.round(w.daily.temperature_2m_max[i])}° / ${Math.round(w.daily.temperature_2m_min[i])}°`
      day.querySelector('b').textContent = name
      days.append(day)
    }
  } catch (e) { box.replaceChildren(status('Could not load the weather: ' + e.message, 'err')) }
  if (!ctx.edit) return
  const form = document.createElement('form'); form.className = 'wx-form'
  const input = Object.assign(document.createElement('input'), { placeholder: d.city ? 'Change city' : `City (default: ${cfg.city || 'Seoul'})`, value: '' })
  const ok = Object.assign(document.createElement('button'), { textContent: 'Set city', type: 'submit' })
  form.append(input, ok)
  form.onsubmit = async (e) => {
    e.preventDefault()
    if (!input.value.trim()) return
    ok.disabled = true
    try {
      const p = await geocode(input.value.trim())
      await ctx.update(p, { text: 'Weather · ' + p.label })
      ctxNow = { ...ctx, data: p }
      draw()
    } catch (err) { ok.disabled = false; form.append(status(err.message, 'err')) }
  }
  box.append(form)
}

blocks.define('now', {
  name: 'Weather',
  icon: 'cloud-sun',
  data: {},
  render(el, ctx) { root = el; ctxNow = ctx; draw() },
  update(el, ctx) { root = el; ctxNow = ctx; draw() },
})
slash.add({ id: 'weather', label: 'Weather', hint: 'Live weather from Open-Meteo', icon: 'cloud-sun', keywords: 'forecast temperature', block: 'now' })
on('settings', (v) => { cfg = v; draw() })
