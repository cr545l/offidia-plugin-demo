// Word count — a command with a keyboard shortcut and a toolbar button, plus the "selection" event.
const { commands, doc, ui, on } = offidia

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

const fmt = (n) => n.toLocaleString(offidia.lang)

commands.add({
  id: 'count',
  name: 'Count words',
  hotkey: 'Alt+Shift+W',
  toolbar: { icon: 'whole-word', title: 'Word count' },
  run: async ({ pageId }) => {
    const fromSelection = selected.trim().length > 0
    const text = fromSelection ? selected : plain((await doc.markdown(pageId)) || '')
    const s = stats(text)
    ui.toast(`${fromSelection ? 'Selection' : 'This page'}: ${fmt(s.words)} words · ${fmt(s.chars)} characters · ${s.minutes} min read`)
  },
})
