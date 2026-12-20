# offidia plugin demo

Example plugins for [offidia](https://github.com/cr545l/offidia), the note app that lives in a single HTML file.
Each plugin is a short, readable `main.js`, so you can copy one and start your own.

**Try them:** open the [offidia demo](https://cr545l.github.io/offidia/?plugin=https://github.com/cr545l/offidia-plugin-demo) — the link opens this list in offidia, or go to **Settings (Ctrl+,) › Plugins › Browse…** in any offidia file. Before anything is installed, offidia shows what each plugin may do.

| Plugin | Shows | Permissions |
| --- | --- | --- |
| [Mini chart](plugins/mini-chart/main.js) | A block type with its own data and editor: a chart of numbers typed into the block, no database (`/mini chart`) | none |
| [Heatmap view](plugins/heatmap-view/main.js) | A database view: one square per day colored by how many rows fall on it, click a day to list and open its rows | none |
| [Sketch page](plugins/sketch-page/main.js) | A page type: a drawing canvas, from the sidebar's **+** menu | none |
| [Focus timer](plugins/focus-timer/main.js) | A sidebar panel, a toolbar button, `Alt+Shift+F`, settings, `page` / `mode` events, writing to the page | `doc:read` `doc:write` |
| [AI summary](plugins/ai-summary/main.js) | `ai.complete` through your own AI provider (the plugin never sees the key) and an AI tool the chat can call | `doc:read` `doc:write` `ai` |
| [Weather](plugins/weather/main.js) | Network access to named origins only, live data, settings | `net:https://api.open-meteo.com` `net:https://geocoding-api.open-meteo.com` |
| [Formula kit](plugins/formula-kit/main.js) | Database formula functions: `slugify`, `wordCount`, `roman`, `progressBar`, `currency` | none |
| [Word count](plugins/word-count/main.js) | A command with a shortcut (`Alt+Shift+W`) and a toolbar button, the `selection` event | `doc:read` |
| [Paper theme](plugins/paper-theme/styles.css) | A styles-only plugin: warm paper colors, serif headings | none |
| [Hello world](plugins/hello-world/main.js) | The smallest useful plugin — start here | `doc:read` `doc:write` |

One plugin directly: `https://cr545l.github.io/offidia/?plugin=https://github.com/cr545l/offidia-plugin-demo/blob/HEAD/dist/mini-chart.json`

## How offidia runs them

- Installed plugins are stored inside the offidia HTML file, so they travel with the document (copies, updates, cloud and WebDAV sync, the Android app).
- Every plugin runs in a sandboxed iframe with no origin. It cannot read offidia's page, this browser's storage (AI keys, cloud tokens), your files or the network. It talks to offidia only through `window.offidia`, and only as far as its `permissions` allow.
- Each browser allows a plugin by the sha256 of its code. A file that arrives with a new or changed plugin runs nothing until someone reviews it.

Every plugin here speaks offidia's six app languages (English, 한국어, 日本語, 简体中文, Español, Français): the manifest's `locales` translates the name and description shown in Browse and Settings, and `offidia.i18n` translates what the plugin shows. Numbers and dates use `offidia.locale`.

The full API is in offidia's [plugin guide](https://github.com/cr545l/offidia/blob/main/docs/plugins.md).

## Layout

```
catalog.json              the list offidia shows in Browse (generated)
plugins/<id>/
  manifest.json           id, name, version, permissions …
  main.js                 runs in the sandbox, uses window.offidia
  styles.css              optional: styles for the offidia page (themes)
dist/<id>.json            one-file bundles { manifest, main, styles } (generated)
tools/bundle.mjs          checks the plugins and writes catalog.json and dist/
```

## Make your own

1. Copy `plugins/hello-world` to `plugins/<your-id>` and change `manifest.json` (`id` must match the folder name). Its `locales` and the `offidia.i18n` table at the top of `main.js` show how to translate; English is the fallback, so you can start with English only.
2. Try it while you work:
   - serve this folder with CORS (`npx serve --cors .`), open a downloaded `offidia.html`, then use **Settings › Plugins › Install… › From URL…** with `http://localhost:3000/plugins/<your-id>/manifest.json`;
   - or **From file…** and pick `manifest.json` and `main.js` together.

   Installing the same id again updates it.
3. Run `node tools/bundle.mjs`. It checks every plugin (manifest fields, permissions, translations, size limits, styles that load nothing from outside, code that parses), warns about languages a plugin does not translate yet, and regenerates `catalog.json` and `dist/`. `node tools/bundle.mjs --check` fails when they are out of date, which is useful in CI.
4. Push. Anyone can now browse your repository from offidia: paste `https://github.com/<you>/<repo>` into **Settings › Plugins › Browse**, or share `…/offidia.html?plugin=https://github.com/<you>/<repo>`.

Coding agents are good at this: give one the plugin guide and a description of what you want.
