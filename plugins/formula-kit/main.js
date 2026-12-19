// Formula kit — functions for database formulas. Use them like built-in ones: progressBar(prop("Done"), prop("Total")).
// offidia passes text, numbers, true/false, lists, dates (as "2026-12-20" or an ISO time) and pages (as { id, title }).
// Return text, a number, true/false, a list or null. Results are remembered per arguments, so keep functions pure.
// Function names and argument names stay in English, like offidia's own functions; the descriptions follow the app language.
const { formulas } = offidia

const t = offidia.i18n({
  en: {
    slugify: 'Turns text into a URL slug: lower case, words joined by "-".',
    wordCount: 'Counts the words in text. Each Chinese or Japanese character counts as a word.',
    roman: 'Writes a whole number from 1 to 3999 in Roman numerals.',
    progressBar: 'A text progress bar. max defaults to 1 (value is a fraction), width to 10 blocks.',
    currency: 'Formats a number as money in the given ISO currency (USD, EUR, KRW, JPY …), in the app language.',
  },
  ko: {
    slugify: '글을 URL용 슬러그로 바꿉니다: 소문자로 바꾸고 낱말은 "-"로 잇습니다.',
    wordCount: '글의 낱말 수를 셉니다. 중국어 · 일본어 글자는 한 자를 한 낱말로 셉니다.',
    roman: '1부터 3999까지의 정수를 로마 숫자로 씁니다.',
    progressBar: '글자로 된 진행 막대입니다. max를 빼면 1(value가 비율), width를 빼면 10칸입니다.',
    currency: '숫자를 지정한 ISO 통화(USD, EUR, KRW, JPY …)의 금액으로, 앱 언어에 맞춰 씁니다.',
  },
  ja: {
    slugify: 'テキストをURL用のスラッグに変えます。小文字にして、単語を「-」でつなぎます。',
    wordCount: 'テキストの単語数を数えます。中国語・日本語の文字は1文字を1語として数えます。',
    roman: '1から3999までの整数をローマ数字で書きます。',
    progressBar: '文字で描く進捗バーです。max を省くと 1（value は割合）、width を省くと 10 マスです。',
    currency: '数値を指定したISO通貨（USD、EUR、KRW、JPY …）の金額として、アプリの言語に合わせて書きます。',
  },
  zh: {
    slugify: '把文本变成 URL 别名（slug）：转为小写，单词之间用“-”连接。',
    wordCount: '统计文本中的词数。每个中文或日文字符算作一个词。',
    roman: '把 1 到 3999 的整数写成罗马数字。',
    progressBar: '用文字显示的进度条。max 默认为 1（value 为比例），width 默认为 10 格。',
    currency: '按应用语言，把数字格式化为指定 ISO 货币（USD、EUR、KRW、JPY …）的金额。',
  },
  es: {
    slugify: 'Convierte un texto en un slug de URL: minúsculas y palabras unidas con "-".',
    wordCount: 'Cuenta las palabras de un texto. Cada carácter chino o japonés cuenta como una palabra.',
    roman: 'Escribe un número entero del 1 al 3999 en números romanos.',
    progressBar: 'Una barra de progreso de texto. max vale 1 por defecto (value es una fracción) y width, 10 bloques.',
    currency: 'Da formato de dinero a un número en la moneda ISO indicada (USD, EUR, KRW, JPY…), según el idioma de la app.',
  },
  fr: {
    slugify: 'Transforme un texte en slug d’URL : minuscules, mots reliés par « - ».',
    wordCount: 'Compte les mots d’un texte. Chaque caractère chinois ou japonais compte pour un mot.',
    roman: 'Écrit un nombre entier de 1 à 3999 en chiffres romains.',
    progressBar: 'Une barre de progression en texte. max vaut 1 par défaut (value est une fraction), width 10 blocs.',
    currency: 'Met un nombre en forme de montant dans la devise ISO indiquée (USD, EUR, KRW, JPY…), selon la langue de l’app.',
  },
})

formulas.add({
  name: 'slugify',
  args: 'text',
  description: t('slugify'),
  example: 'slugify("Hello, World!") == "hello-world"',
  run: (text) => String(text ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, ''),
})

formulas.add({
  name: 'wordCount',
  args: 'text',
  description: t('wordCount'),
  example: 'wordCount("one two three") == 3',
  run: (text) => {
    const s = String(text ?? ''), cjk = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu
    return ((s.replace(cjk, ' ').match(/[\p{L}\p{N}]+/gu) || []).length) + ((s.match(cjk) || []).length)
  },
})

formulas.add({
  name: 'roman',
  args: 'number',
  description: t('roman'),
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
  description: t('progressBar'),
  example: 'progressBar(3, 4) == "▓▓▓▓▓▓▓▓░░ 75%"',
  run: (value, max = 1, width = 10) => {
    const m = Number(max) || 1, w = Math.min(40, Math.max(3, Math.round(Number(width) || 10)))
    const f = Math.min(1, Math.max(0, (Number(value) || 0) / m)), n = Math.round(f * w)
    return '▓'.repeat(n) + '░'.repeat(w - n) + ' ' + Math.round(f * 100) + '%'
  },
})

const currency = (n, code = 'USD') => {
  try { return new Intl.NumberFormat(offidia.locale, { style: 'currency', currency: String(code).toUpperCase() }).format(Number(n) || 0) } catch { return null }
}
formulas.add({
  name: 'currency',
  args: 'number, code',
  description: t('currency'),
  example: `currency(1234.5, "USD") == "${currency(1234.5, 'USD')}"`, // the example shows what this language gives
  run: currency,
})
