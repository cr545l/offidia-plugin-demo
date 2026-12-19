// Weather — network access and settings.
// A plugin frame cannot reach the network unless manifest.json lists the origins ("net:https://host"); offidia
// shows them to the user before install. settings.define adds a Settings… button to the plugin's row in
// Settings › Plugins; the values are stored in the document (type "secret" values stay in this browser only).
const { blocks, slash, settings, on } = offidia

// Weather words in the order of WX below.
const WORDS = {
  en: ['Clear', 'Mainly clear', 'Partly cloudy', 'Overcast', 'Fog', 'Rime fog', 'Light drizzle', 'Drizzle', 'Heavy drizzle', 'Light rain', 'Rain', 'Heavy rain', 'Freezing rain', 'Light snow', 'Snow', 'Heavy snow', 'Snow grains', 'Showers', 'Violent showers', 'Snow showers', 'Thunderstorm', 'Unknown'],
  ko: ['맑음', '대체로 맑음', '구름 조금', '흐림', '안개', '서리 안개', '약한 이슬비', '이슬비', '강한 이슬비', '약한 비', '비', '강한 비', '어는 비', '약한 눈', '눈', '많은 눈', '싸락눈', '소나기', '강한 소나기', '소낙눈', '뇌우', '알 수 없음'],
  ja: ['快晴', '晴れ', '一部曇り', '曇り', '霧', '着氷性の霧', '弱い霧雨', '霧雨', '強い霧雨', '弱い雨', '雨', '強い雨', '着氷性の雨', '弱い雪', '雪', '大雪', '霧雪', 'にわか雨', '激しいにわか雨', 'にわか雪', '雷雨', '不明'],
  zh: ['晴', '大致晴朗', '局部多云', '阴', '雾', '雾凇', '小毛毛雨', '毛毛雨', '大毛毛雨', '小雨', '中雨', '大雨', '冻雨', '小雪', '中雪', '大雪', '米雪', '阵雨', '强阵雨', '阵雪', '雷暴', '未知'],
  es: ['Despejado', 'Mayormente despejado', 'Parcialmente nublado', 'Cubierto', 'Niebla', 'Niebla helada', 'Llovizna ligera', 'Llovizna', 'Llovizna intensa', 'Lluvia ligera', 'Lluvia', 'Lluvia intensa', 'Lluvia helada', 'Nieve ligera', 'Nieve', 'Nevada intensa', 'Granos de nieve', 'Chubascos', 'Chubascos violentos', 'Chubascos de nieve', 'Tormenta', 'Desconocido'],
  fr: ['Ciel dégagé', 'Plutôt dégagé', 'Partiellement nuageux', 'Couvert', 'Brouillard', 'Brouillard givrant', 'Bruine légère', 'Bruine', 'Bruine forte', 'Pluie faible', 'Pluie', 'Pluie forte', 'Pluie verglaçante', 'Neige faible', 'Neige', 'Neige forte', 'Neige en grains', 'Averses', 'Averses violentes', 'Averses de neige', 'Orage', 'Inconnu'],
}
const t = offidia.i18n({
  en: { name: 'Weather', hint: 'Live weather from Open-Meteo', kw: 'forecast temperature', units: 'Temperature', city: 'Default city', cityDesc: 'Used by weather blocks that have no city of their own.',
    noPlace: 'No place called “{name}”.', loading: 'Loading weather for {place}…', now: '{place} · {text} · feels {feels} · humidity {hum}% · wind {wind} km/h', failed: 'Could not load the weather: {msg}',
    change: 'Change city', cityHint: 'City (default: {city})', set: 'Set city', snap: 'Weather · {place}' },
  ko: { name: '날씨', hint: 'Open-Meteo의 실시간 날씨', kw: '날씨 예보 기온', units: '온도 단위', city: '기본 도시', cityDesc: '도시를 따로 정하지 않은 날씨 블록이 씁니다.',
    noPlace: '“{name}”(이)라는 곳을 찾지 못했습니다.', loading: '{place} 날씨를 불러오는 중…', now: '{place} · {text} · 체감 {feels} · 습도 {hum}% · 바람 {wind}km/h', failed: '날씨를 불러오지 못했습니다: {msg}',
    change: '도시 바꾸기', cityHint: '도시 (기본: {city})', set: '도시 정하기', snap: '날씨 · {place}' },
  ja: { name: '天気', hint: 'Open-Meteoのリアルタイムの天気', kw: '天気 予報 気温', units: '気温の単位', city: '既定の都市', cityDesc: '都市を指定していない天気ブロックで使います。',
    noPlace: '「{name}」という場所は見つかりません。', loading: '{place}の天気を読み込み中…', now: '{place} · {text} · 体感 {feels} · 湿度 {hum}% · 風 {wind}km/h', failed: '天気を読み込めませんでした: {msg}',
    change: '都市を変更', cityHint: '都市（既定: {city}）', set: '都市を設定', snap: '天気 · {place}' },
  zh: { name: '天气', hint: '来自 Open-Meteo 的实时天气', kw: '天气 预报 气温', units: '温度单位', city: '默认城市', cityDesc: '用于未单独设置城市的天气块。',
    noPlace: '找不到名为“{name}”的地点。', loading: '正在加载{place}的天气…', now: '{place} · {text} · 体感 {feels} · 湿度 {hum}% · 风速 {wind} km/h', failed: '无法加载天气：{msg}',
    change: '更改城市', cityHint: '城市（默认：{city}）', set: '设置城市', snap: '天气 · {place}' },
  es: { name: 'Tiempo', hint: 'El tiempo en directo de Open-Meteo', kw: 'tiempo pronóstico temperatura', units: 'Temperatura', city: 'Ciudad predeterminada', cityDesc: 'La usan los bloques del tiempo que no tienen ciudad propia.',
    noPlace: 'No hay ningún lugar llamado «{name}».', loading: 'Cargando el tiempo de {place}…', now: '{place} · {text} · sensación {feels} · humedad {hum}% · viento {wind} km/h', failed: 'No se pudo cargar el tiempo: {msg}',
    change: 'Cambiar ciudad', cityHint: 'Ciudad (predeterminada: {city})', set: 'Fijar ciudad', snap: 'Tiempo · {place}' },
  fr: { name: 'Météo', hint: 'Météo en direct d’Open-Meteo', kw: 'météo prévisions température', units: 'Température', city: 'Ville par défaut', cityDesc: 'Utilisée par les blocs météo qui n’ont pas leur propre ville.',
    noPlace: 'Aucun lieu nommé « {name} ».', loading: 'Chargement de la météo pour {place}…', now: '{place} · {text} · ressenti {feels} · humidité {hum} % · vent {wind} km/h', failed: 'Impossible de charger la météo : {msg}',
    change: 'Changer de ville', cityHint: 'Ville (par défaut : {city})', set: 'Définir la ville', snap: 'Météo · {place}' },
})

settings.define([
  { key: 'units', type: 'select', label: t('units'), options: [{ value: 'celsius', label: '°C' }, { value: 'fahrenheit', label: '°F' }], default: 'celsius' },
  { key: 'city', type: 'text', label: t('city'), description: t('cityDesc'), default: 'Seoul', placeholder: 'Seoul' },
])

// WMO weather code → [icon, index in WORDS]
const WX = { 0: ['☀️', 0], 1: ['🌤️', 1], 2: ['⛅', 2], 3: ['☁️', 3], 45: ['🌫️', 4], 48: ['🌫️', 5],
  51: ['🌦️', 6], 53: ['🌦️', 7], 55: ['🌧️', 8], 61: ['🌦️', 9], 63: ['🌧️', 10], 65: ['🌧️', 11],
  66: ['🌧️', 12], 67: ['🌧️', 12], 71: ['🌨️', 13], 73: ['🌨️', 14], 75: ['❄️', 15], 77: ['🌨️', 16],
  80: ['🌦️', 17], 81: ['🌧️', 17], 82: ['⛈️', 18], 85: ['🌨️', 19], 86: ['❄️', 19], 95: ['⛈️', 20], 96: ['⛈️', 20], 99: ['⛈️', 20] }
const words = WORDS[offidia.lang] || WORDS.en
const wmo = (c) => { const [icon, i] = WX[c] || ['🌡️', 21]; return [icon, words[i]] }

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
  if (!g) throw new Error(t('noPlace', { name }))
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
    box.append(status(t('loading', { place: place.label })))
    const w = await forecast(place, cfg.units === 'fahrenheit' ? 'fahrenheit' : 'celsius')
    const u = w.current_units.temperature_2m, [icon, text] = wmo(w.current.weather_code)
    box.innerHTML = `<div class="wx-top"><div class="wx-icon">${icon}</div><div><div class="wx-temp">${Math.round(w.current.temperature_2m)}${u}</div>
      <div class="wx-sub"></div></div></div><div class="wx-days"></div>`
    box.querySelector('.wx-sub').textContent = t('now', { place: place.label, text, feels: Math.round(w.current.apparent_temperature) + u, hum: w.current.relative_humidity_2m, wind: Math.round(w.current.wind_speed_10m) })
    const days = box.querySelector('.wx-days')
    for (let i = 1; i < 4; i++) {
      const day = document.createElement('div'); day.className = 'wx-day'
      const name = new Date(w.daily.time[i] + 'T12:00').toLocaleDateString(offidia.locale, { weekday: 'short' })
      day.innerHTML = `<b></b>${wmo(w.daily.weather_code[i])[0]} ${Math.round(w.daily.temperature_2m_max[i])}° / ${Math.round(w.daily.temperature_2m_min[i])}°`
      day.querySelector('b').textContent = name
      days.append(day)
    }
  } catch (e) { box.replaceChildren(status(t('failed', { msg: e.message }), 'err')) }
  if (!ctx.edit) return
  const form = document.createElement('form'); form.className = 'wx-form'
  const input = Object.assign(document.createElement('input'), { placeholder: d.city ? t('change') : t('cityHint', { city: cfg.city || 'Seoul' }), value: '' })
  const ok = Object.assign(document.createElement('button'), { textContent: t('set'), type: 'submit' })
  form.append(input, ok)
  form.onsubmit = async (e) => {
    e.preventDefault()
    if (!input.value.trim()) return
    ok.disabled = true
    try {
      const p = await geocode(input.value.trim())
      await ctx.update(p, { text: t('snap', { place: p.label }) })
      ctxNow = { ...ctx, data: p }
      draw()
    } catch (err) { ok.disabled = false; form.append(status(err.message, 'err')) }
  }
  box.append(form)
}

blocks.define('now', {
  name: t('name'),
  icon: 'cloud-sun',
  data: {},
  render(el, ctx) { root = el; ctxNow = ctx; draw() },
  update(el, ctx) { root = el; ctxNow = ctx; draw() },
})
slash.add({ id: 'weather', label: t('name'), hint: t('hint'), icon: 'cloud-sun', keywords: 'weather forecast temperature ' + t('kw'), block: 'now' })
on('settings', (v) => { cfg = v; draw() })
