// Hello world — the smallest useful offidia plugin. Copy this folder to start your own.
//
// offidia runs this file in a sandboxed iframe with no access to the page, your files or the network.
// It talks to offidia only through `window.offidia`. Define everything at the top level: the same file
// also runs in every block, view and panel frame of the plugin, and each frame needs the definitions.
const { commands, slash, doc, ui } = offidia

// Translations. offidia.i18n picks the table for the app language (offidia.lang: en, ko, ja, zh, es, fr),
// falls back to English for a missing key, and fills in {name} placeholders. The manifest's "locales"
// translates the plugin's name and description the same way.
const t = offidia.i18n({
  en: { cmd: 'Say hello', toast: 'Hello! You are on “{title}”.', untitled: 'Untitled', line: 'Hello line', hint: 'Insert a greeting with the time', kw: 'greeting hi', html: '👋 Hello from a plugin, written at <b>{time}</b>.' },
  ko: { cmd: '인사하기', toast: '안녕하세요! 지금 “{title}” 페이지에 있습니다.', untitled: '제목 없음', line: '인사 한 줄', hint: '시각과 함께 인사말을 넣습니다', kw: '인사 안녕', html: '👋 플러그인이 <b>{time}</b>에 쓴 인사입니다.' },
  ja: { cmd: 'あいさつする', toast: 'こんにちは！今は「{title}」にいます。', untitled: '無題', line: 'あいさつの行', hint: '時刻付きのあいさつを挿入します', kw: 'あいさつ こんにちは', html: '👋 プラグインからこんにちは。<b>{time}</b>に書きました。' },
  zh: { cmd: '打个招呼', toast: '你好！你现在在“{title}”。', untitled: '无标题', line: '问候语', hint: '插入带时间的问候语', kw: '问候 你好', html: '👋 来自插件的问候，写于 <b>{time}</b>。' },
  es: { cmd: 'Saludar', toast: '¡Hola! Estás en «{title}».', untitled: 'Sin título', line: 'Línea de saludo', hint: 'Inserta un saludo con la hora', kw: 'saludo hola', html: '👋 Hola desde un plugin, escrito a las <b>{time}</b>.' },
  fr: { cmd: 'Dire bonjour', toast: 'Bonjour ! Vous êtes sur « {title} ».', untitled: 'Sans titre', line: 'Ligne de salutation', hint: 'Insère une salutation avec l’heure', kw: 'salutation bonjour', html: '👋 Bonjour depuis un plugin, écrit à <b>{time}</b>.' },
})

// A command shows up in the ⋯ menu under "Plugins". It runs in the plugin's hidden main frame.
commands.add({
  id: 'say-hello',
  name: t('cmd'),
  run: async ({ pageId }) => {
    const page = await doc.page(pageId) // needs "doc:read"
    ui.toast(t('toast', { title: (page && page.title) || t('untitled') }))
  },
})

// A slash item that runs code. Type "/hello" in a page (edit mode).
slash.add({
  id: 'hello-line',
  label: t('line'),
  hint: t('hint'),
  icon: 'hand',
  keywords: 'hello greeting hi ' + t('kw'), // English words too, so "/hello" works in every language
  run: async ({ pageId, blockId }) => {
    const time = new Date().toLocaleTimeString(offidia.locale) // offidia.locale is the app's locale, e.g. "ko-KR"
    // Blocks are plain objects: text blocks take inline HTML (b, i, u, s, code, a, mark).
    await doc.appendBlocks(pageId, [{ type: 'p', html: t('html', { time }) }], { after: blockId }) // needs "doc:write"
  },
})
