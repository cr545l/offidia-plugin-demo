// Formula kit — functions for database formulas. Use them like built-in ones: progressBar(prop("Done"), prop("Total")).
// offidia passes text, numbers, true/false, lists, dates (as "2026-12-20" or an ISO time) and pages (as { id, title }).
// Return text, a number, true/false, a list or null. Results are remembered per arguments, so keep functions pure.
const { formulas } = offidia

formulas.add({
  name: 'slugify',
  args: 'text',
  description: 'Turns text into a URL slug: lower case, words joined by "-".',
  example: 'slugify("Hello, World!") == "hello-world"',
  run: (text) => String(text ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, ''),
})

formulas.add({
  name: 'wordCount',
  args: 'text',
  description: 'Counts the words in text. Each Chinese or Japanese character counts as a word.',
  example: 'wordCount("one two three") == 3',
  run: (text) => {
    const t = String(text ?? ''), cjk = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu
    return ((t.replace(cjk, ' ').match(/[\p{L}\p{N}]+/gu) || []).length) + ((t.match(cjk) || []).length)
  },
})

formulas.add({
  name: 'roman',
  args: 'number',
  description: 'Writes a whole number from 1 to 3999 in Roman numerals.',
  example: 'roman(2026) == "MMXXVI"',
  run: (n) => {
    n = Math.floor(Number(n))
    if (!(n >= 1 && n <= 3999)) return null
    let out = ''
    for (const [v, r] of [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (n >= v) { out += r; n -= v }
    return out
  },
})

formulas.add({
  name: 'progressBar',
  args: 'value, max?, width?',
  description: 'A text progress bar. max defaults to 1 (value is a fraction), width to 10 blocks.',
  example: 'progressBar(3, 4) == "▓▓▓▓▓▓▓▓░░ 75%"',
  run: (value, max = 1, width = 10) => {
    const m = Number(max) || 1, w = Math.min(40, Math.max(3, Math.round(Number(width) || 10)))
    const f = Math.min(1, Math.max(0, (Number(value) || 0) / m)), n = Math.round(f * w)
    return '▓'.repeat(n) + '░'.repeat(w - n) + ' ' + Math.round(f * 100) + '%'
  },
})

formulas.add({
  name: 'currency',
  args: 'number, code',
  description: 'Formats a number as money in the given ISO currency (USD, EUR, KRW, JPY …), in the app language.',
  example: 'currency(1234.5, "USD") == "$1,234.50"',
  run: (n, code = 'USD') => {
    try { return new Intl.NumberFormat(offidia.lang, { style: 'currency', currency: String(code).toUpperCase() }).format(Number(n) || 0) } catch { return null }
  },
})
