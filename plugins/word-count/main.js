// Word count — a command with a keyboard shortcut and a toolbar button, plus the "selection" event.
const { commands, doc, ui, on } = offidia

const t = offidia.i18n({
  en: { cmd: 'Count words', button: 'Word count', sel: 'Selection · {words} words · {chars} characters · {min} min read', page: 'This page · {words} words · {chars} characters · {min} min read' },
  ko: { cmd: '단어 세기', button: '단어 수', sel: '선택한 글 · 단어 {words}개 · 글자 {chars}자 · 읽는 데 {min}분', page: '이 페이지 · 단어 {words}개 · 글자 {chars}자 · 읽는 데 {min}분' },
  ja: { cmd: '単語を数える', button: '単語数', sel: '選択範囲 · {words}語 · {chars}文字 · 読了 {min}分', page: 'このページ · {words}語 · {chars}文字 · 読了 {min}分' },
  zh: { cmd: '统计字数', button: '字数统计', sel: '所选文字 · {words} 个词 · {chars} 个字符 · 阅读约 {min} 分钟', page: '本页 · {words} 个词 · {chars} 个字符 · 阅读约 {min} 分钟' },
  es: { cmd: 'Contar palabras', button: 'Recuento de palabras', sel: 'Selección · {words} palabras · {chars} caracteres · {min} min de lectura', page: 'Esta página · {words} palabras · {chars} caracteres · {min} min de lectura' },
  fr: { cmd: 'Compter les mots', button: 'Nombre de mots', sel: 'Sélection · {words} mots · {chars} caractères · {min} min de lecture', page: 'Cette page · {words} mots · {chars} caractères · {min} min de lecture' },
})

let selected = '' // the text selected in the page, kept up to date by the "selection" event
on('selection', (s) => { selected = (s && s.text) || '' })

/** Words, characters and reading time. Chinese and Japanese have no spaces, so each of their characters counts as a word. */
function stats(text) {
  const cjk = (text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu) || []).length
  const rest = text.replace(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu, ' ')
  const words = (rest.match(/[\p{L}\p{N}]+(?:['’.-][\p{L}\p{N}]+)*/gu) || []).length + cjk
  const chars = [...text.replace(/\s/g, '')].length
  const minutes = Math.max(1, Math.round(words / 230))
  return { words, chars, minutes }
}

/** Markdown → plain text, roughly: drop markers so they do not count as words. */
const plain = (md) => md
  .replace(/```[\s\S]*?```/g, ' ')
  .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
  .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/^\s{0,3}(#{1,6}|[-*+]|\d+[.)]|>|- \[[ x]\])\s+/gm, '')
  .replace(/[*_~`|]/g, ' ')

const fmt = (n) => n.toLocaleString(offidia.locale)

commands.add({
  id: 'count',
  name: t('cmd'),
  hotkey: 'Alt+Shift+W',
  toolbar: { icon: 'whole-word', title: t('button') },
  run: async ({ pageId }) => {
    const fromSelection = selected.trim().length > 0
    const text = fromSelection ? selected : plain((await doc.markdown(pageId)) || '')
    const s = stats(text)
    ui.toast(t(fromSelection ? 'sel' : 'page', { words: fmt(s.words), chars: fmt(s.chars), min: s.minutes }))
  },
})
