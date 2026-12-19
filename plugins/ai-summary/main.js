// AI summary — the "ai" permission and AI tools.
// offidia.ai.complete({ system?, prompt | messages }) sends the request through the AI provider the user set up in offidia;
// the plugin gets the answer text, never the API key. offidia.ai.tool registers a function the AI chat's agent may call
// (offidia asks the user before each call unless they allowed external tools for that chat).
const { blocks, slash, commands, doc, ai, ui } = offidia

const t = offidia.i18n({
  en: { name: 'AI summary', hint: 'Summarize this page with AI', kw: 'summary', head: '✨ Summary', none: 'No summary yet.', go: 'Summarize this page', again: 'Regenerate', busy: 'Summarizing…', retry: 'Try again', short: 'This page is too short to summarize.', snap: 'Summary', tldr: 'Add a TL;DR callout at the top', added: 'Added a TL;DR callout at the top of the page' },
  ko: { name: 'AI 요약', hint: 'AI로 이 페이지를 요약합니다', kw: '요약', head: '✨ 요약', none: '아직 요약이 없습니다.', go: '이 페이지 요약', again: '다시 요약', busy: '요약하는 중…', retry: '다시 시도', short: '요약하기에는 이 페이지가 너무 짧습니다.', snap: '요약', tldr: '맨 위에 TL;DR 콜아웃 넣기', added: '페이지 맨 위에 TL;DR 콜아웃을 넣었습니다' },
  ja: { name: 'AI要約', hint: 'AIでこのページを要約します', kw: '要約', head: '✨ 要約', none: 'まだ要約はありません。', go: 'このページを要約', again: '再生成', busy: '要約中…', retry: '再試行', short: 'このページは短すぎて要約できません。', snap: '要約', tldr: '先頭にTL;DRのコールアウトを追加', added: 'ページの先頭にTL;DRのコールアウトを追加しました' },
  zh: { name: 'AI 摘要', hint: '用 AI 总结此页面', kw: '摘要 总结', head: '✨ 摘要', none: '还没有摘要。', go: '总结此页面', again: '重新生成', busy: '正在总结…', retry: '重试', short: '此页面太短，无法总结。', snap: '摘要', tldr: '在顶部添加 TL;DR 标注', added: '已在页面顶部添加 TL;DR 标注' },
  es: { name: 'Resumen con IA', hint: 'Resume esta página con IA', kw: 'resumen', head: '✨ Resumen', none: 'Todavía no hay resumen.', go: 'Resumir esta página', again: 'Volver a generar', busy: 'Resumiendo…', retry: 'Intentar de nuevo', short: 'Esta página es demasiado corta para resumirla.', snap: 'Resumen', tldr: 'Añadir un aviso destacado TL;DR arriba', added: 'Se añadió un aviso destacado TL;DR al principio de la página' },
  fr: { name: 'Résumé IA', hint: 'Résume cette page avec l’IA', kw: 'résumé', head: '✨ Résumé', none: 'Pas encore de résumé.', go: 'Résumer cette page', again: 'Régénérer', busy: 'Résumé en cours…', retry: 'Réessayer', short: 'Cette page est trop courte pour être résumée.', snap: 'Résumé', tldr: 'Ajouter un encadré TL;DR en haut', added: 'Encadré TL;DR ajouté en haut de la page' },
})

// Instructions for the model stay in English; the model answers in the page's language.
const SYSTEM = 'You summarize notes. Answer in the language of the page. Give 3 to 5 short bullet points ("- " lines), no heading, no preamble.'

async function summarize(pageId) {
  const md = (await doc.markdown(pageId)) || ''
  if (md.trim().length < 40) throw new Error(t('short'))
  const r = await ai.complete({ system: SYSTEM, prompt: md.slice(0, 60000) })
  return { text: r.text.trim(), model: r.model }
}

document.head.append(Object.assign(document.createElement('style'), { textContent: `
  .as{border:1px solid var(--line);border-radius:8px;padding:10px 14px;background:var(--callout)}
  .as-head{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--muted)}
  .as-head b{color:var(--fg);font-weight:600}
  .as-head .sp{flex:1}
  .as ul{margin:8px 0 2px;padding-left:20px}.as li{margin:2px 0}
  .as p{margin:8px 0 2px;color:var(--muted)}
  .as button{font:inherit;font-size:12.5px;color:var(--fg);background:var(--bg);border:1px solid var(--line);border-radius:5px;padding:2px 10px;cursor:pointer}
  .as button:disabled{opacity:.6;cursor:default}
  .as button.busy::before{content:'';display:inline-block;width:9px;height:9px;margin:0 6px -1px 0;border:1.5px solid currentColor;border-right-color:transparent;border-radius:50%;animation:as-spin .8s linear infinite}
  @keyframes as-spin{to{transform:rotate(360deg)}}
  .as.busy ul,.as.busy p{opacity:.5}
  .as .err{color:var(--danger)}
`}))

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const bullets = (text) => text.split('\n').map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim()).filter(Boolean)

function render(root, ctx) {
  const d = ctx.data || {}
  root.innerHTML = `<div class="as"><div class="as-head"><b>${esc(t('head'))}</b><span class="sp">${d.at ? esc(new Date(d.at).toLocaleString(offidia.locale)) + (d.model ? ' · ' + esc(d.model) : '') : ''}</span></div>
    ${d.summary ? '<ul>' + bullets(d.summary).map((l) => `<li>${esc(l)}</li>`).join('') + '</ul>' : '<p>' + esc(t('none')) + '</p>'}</div>`
  if (!ctx.edit) return
  const btn = document.createElement('button')
  btn.textContent = d.summary ? t('again') : t('go')
  btn.onclick = async () => {
    btn.disabled = true; btn.textContent = t('busy'); btn.classList.add('busy'); root.querySelector('.as').classList.add('busy')
    try {
      const r = await summarize(ctx.pageId)
      const data = { summary: r.text, at: new Date().toISOString(), model: r.model }
      await ctx.update(data, { text: t('snap') + '\n' + r.text })
      render(root, { ...ctx, data })
    } catch (e) {
      btn.disabled = false; btn.textContent = t('retry'); btn.classList.remove('busy'); root.querySelector('.as').classList.remove('busy')
      root.querySelector('.as').append(Object.assign(document.createElement('p'), { className: 'err', textContent: e.message }))
    }
  }
  root.querySelector('.as-head').append(btn)
}

blocks.define('summary', { name: t('name'), icon: 'sparkles', data: {}, render, update: render })
slash.add({ id: 'summary', label: t('name'), hint: t('hint'), icon: 'sparkles', keywords: 'tldr ai summary summarize ' + t('kw'), block: 'summary' })

// While run() is going, offidia spins the toolbar button (if any) and, after a moment, shows a notice with a spinner until
// it settles. ui.progress sets that notice's text; whatever run() throws is shown to the user, so no try/catch is needed.
commands.add({
  id: 'tldr',
  name: t('tldr'),
  run: async ({ pageId }) => {
    ui.progress(t('busy'))
    const r = await summarize(pageId)
    const page = await doc.page(pageId)
    const first = page.blocks.find((b) => b.type !== 'plugin' && b.type !== 'database')
    await doc.appendBlocks(pageId, [{ type: 'callout', icon: '✨', html: '<b>TL;DR</b> ' + bullets(r.text).map(esc).join(' · ') }], first ? { before: first.id } : {})
    ui.toast(t('added'))
  },
})

// A tool for the AI chat: exact counts, which language models are bad at. The model reads the description, so it stays in English.
ai.tool({
  name: 'text_stats',
  description: 'Counts words, characters, sentences and paragraphs of a text exactly and estimates the reading time. Use it when the user asks how long a text is.',
  parameters: { type: 'object', properties: { text: { type: 'string', description: 'The text to measure' } }, required: ['text'] },
  run: ({ text = '' }) => {
    const cjk = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu
    const words = ((text.replace(cjk, ' ').match(/[\p{L}\p{N}]+/gu) || []).length) + ((text.match(cjk) || []).length)
    return {
      words,
      characters: [...text].length,
      charactersWithoutSpaces: [...text.replace(/\s/g, '')].length,
      sentences: (text.match(/[^.!?。！？]+[.!?。！？]+/g) || []).length || (text.trim() ? 1 : 0),
      paragraphs: text.split(/\n\s*\n/).filter((p) => p.trim()).length,
      readingMinutes: Math.max(1, Math.round(words / 230)),
    }
  },
})
