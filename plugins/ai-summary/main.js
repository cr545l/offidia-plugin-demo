// AI summary — the "ai" permission and AI tools.
// offidia.ai.complete({ system?, prompt | messages }) sends the request through the AI provider the user set up in offidia;
// the plugin gets the answer text, never the API key. offidia.ai.tool registers a function the AI chat's agent may call
// (offidia asks the user before each call unless they allowed external tools for that chat).
const { blocks, slash, commands, doc, ai, ui } = offidia

const SYSTEM = 'You summarize notes. Answer in the language of the page. Give 3 to 5 short bullet points ("- " lines), no heading, no preamble.'

async function summarize(pageId) {
  const md = (await doc.markdown(pageId)) || ''
  if (md.trim().length < 40) throw new Error('This page is too short to summarize.')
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
  .as .err{color:var(--danger)}
`}))

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const bullets = (text) => text.split('\n').map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim()).filter(Boolean)

function render(root, ctx) {
  const d = ctx.data || {}
  root.innerHTML = `<div class="as"><div class="as-head"><b>✨ Summary</b><span class="sp">${d.at ? esc(new Date(d.at).toLocaleString(offidia.lang)) + (d.model ? ' · ' + esc(d.model) : '') : ''}</span></div>
    ${d.summary ? '<ul>' + bullets(d.summary).map((l) => `<li>${esc(l)}</li>`).join('') + '</ul>' : '<p>No summary yet.</p>'}</div>`
  if (!ctx.edit) return
  const btn = document.createElement('button')
  btn.textContent = d.summary ? 'Regenerate' : 'Summarize this page'
  btn.onclick = async () => {
    btn.disabled = true; btn.textContent = 'Summarizing…'
    try {
      const r = await summarize(ctx.pageId)
      const data = { summary: r.text, at: new Date().toISOString(), model: r.model }
      await ctx.update(data, { text: 'Summary\n' + r.text })
      render(root, { ...ctx, data })
    } catch (e) {
      btn.disabled = false; btn.textContent = 'Try again'
      root.querySelector('.as').append(Object.assign(document.createElement('p'), { className: 'err', textContent: e.message }))
    }
  }
  root.querySelector('.as-head').append(btn)
}

blocks.define('summary', { name: 'AI summary', icon: 'sparkles', data: {}, render, update: render })
slash.add({ id: 'summary', label: 'AI summary', hint: 'Summarize this page with AI', icon: 'sparkles', keywords: 'tldr ai summarize', block: 'summary' })

commands.add({
  id: 'tldr',
  name: 'Add a TL;DR callout at the top',
  run: async ({ pageId }) => {
    ui.toast('Summarizing…')
    try {
      const r = await summarize(pageId)
      const page = await doc.page(pageId)
      const first = page.blocks.find((b) => b.type !== 'plugin' && b.type !== 'database')
      await doc.appendBlocks(pageId, [{ type: 'callout', icon: '✨', html: '<b>TL;DR</b> ' + bullets(r.text).map(esc).join(' · ') }], first ? { before: first.id } : {})
    } catch (e) { ui.toast(e.message) }
  },
})

// A tool for the AI chat: exact counts, which language models are bad at.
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
