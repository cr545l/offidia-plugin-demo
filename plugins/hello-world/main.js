// Hello world — the smallest useful offidia plugin. Copy this folder to start your own.
//
// offidia runs this file in a sandboxed iframe with no access to the page, your files or the network.
// It talks to offidia only through `window.offidia`. Define everything at the top level: the same file
// also runs in every block, view and panel frame of the plugin, and each frame needs the definitions.
const { commands, slash, doc, ui } = offidia

// A command shows up in the ⋯ menu under "Plugins". It runs in the plugin's hidden main frame.
commands.add({
  id: 'say-hello',
  name: 'Say hello',
  run: async ({ pageId }) => {
    const page = await doc.page(pageId) // needs "doc:read"
    ui.toast(`Hello! You are on “${(page && page.title) || 'Untitled'}”.`)
  },
})

// A slash item that runs code. Type "/hello" in a page (edit mode).
slash.add({
  id: 'hello-line',
  label: 'Hello line',
  hint: 'Insert a greeting with the time',
  icon: 'hand',
  keywords: 'greeting hi',
  run: async ({ pageId, blockId }) => {
    const time = new Date().toLocaleTimeString(offidia.lang)
    // Blocks are plain objects: text blocks take inline HTML (b, i, u, s, code, a, mark).
    await doc.appendBlocks(pageId, [{ type: 'p', html: `👋 Hello from a plugin, written at <b>${time}</b>.` }], { after: blockId }) // needs "doc:write"
  },
})
