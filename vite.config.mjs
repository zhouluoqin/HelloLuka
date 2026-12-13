import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import { defineConfig, normalizePath } from 'vite'
import { readingFonts } from './src/reading/font-subsets.mjs'
import { makePages, renderReadingPage } from './src/reading/pages.mjs'
import { escape, validSlug } from './src/reading/article.mjs'
import { mediaNames } from './src/reading/media.mjs'
import { hasPage } from './src/reading/links.mjs'

const site = JSON.parse(readFileSync(process.env.PEN_BUILD_CONTENT || 'content/site.json', 'utf8'))
const readingPages = makePages(site)
const template = readFileSync('copyright.html', 'utf8')
const filename = file => normalizePath(fileURLToPath(new URL(file, import.meta.url)))
const articles = new Map()
const media = mediaNames(site)
for (const entry of site.entries) {
  if (!validSlug(entry.id) || !/^#[0-9a-f]{6}$/i.test(entry.color)) throw Error('无效文章配置')
  if (!hasPage(entry)) continue
  const html = template
    .replace('reading-page:copyright', 'reading-page:' + entry.id)
    .replace('#484b51', entry.color)
    .replace(/<title>.*?<\/title>/, () => '<title>' + escape(entry.title) + ' | HelloLuka</title>')
    .replace(/<meta name="description".*?>/, () => '<meta name="description" content="' + escape(entry.description || entry.title) + '">')
  articles.set(filename(entry.id + '.html'), html)
}

const glyphCoverage = new Set(readingFonts.flatMap(({ glyphs }) => [...glyphs]))
const fallbackFontStylesheet = '<link rel="stylesheet" href="/fonts/wenkai/font.css">'

export default defineConfig({
  base: './',
  appType: 'mpa',
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.pen-local/**', '**/pen/**', '**/Pen.cmd'] } },
  plugins: [
    {
      name: 'reading-pages',
      enforce: 'pre',
      resolveId(id) {
        if (articles.has(normalizePath(id))) return normalizePath(id)
      },
      load(id) {
        return articles.get(normalizePath(id))
      },
      generateBundle() {
        for (const name of media) {
          this.emitFile({ type: 'asset', fileName: 'uploads/' + name, source: readFileSync('content/media/' + name) })
        }
      },
      configureServer(server) {
        server.watcher.add('content/site.json')
        server.watcher.on('change', path => {
          if (normalizePath(path).endsWith('/content/site.json')) server.restart()
        })
        server.middlewares.use(async (request, response, next) => {
          const path = request.url.split('?')[0]
          if (path.startsWith('/uploads/') && media.has(path.slice(9))) {
            request.url = '/content/media/' + path.slice(9)
            return next()
          }
          if (!/^\/[a-z0-9-]+\.html$/.test(path)) return next()
          const article = articles.get(filename(path.slice(1)))
          if (!article) return next()
          try {
            const html = await server.transformIndexHtml(path, article)
            response.setHeader('Content-Type', 'text/html; charset=utf-8')
            response.end(html)
          } catch (error) {
            next(error)
          }
        })
      },
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          const marker = html.match(/<!-- reading-page:([a-z0-9-]+) -->/)
          if (!marker) return html

          const page = renderReadingPage(marker[1], site)
          const characters = new Set([...page].filter((character) => character.codePointAt(0) >= 0x20))
          const needsFallback = [...characters].some((character) => character !== '\u2060' && !glyphCoverage.has(character))
          const preloads = readingFonts
            .filter(({ glyphs }) => [...glyphs].some((character) => characters.has(character)))
            .map(({ file }) => ({
              tag: 'link',
              attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: file, crossorigin: 'anonymous' },
              injectTo: 'head-prepend',
            }))

          return {
            html: (needsFallback ? html : html.replace(fallbackFontStylesheet, '')).replace(marker[0], () => page),
            tags: preloads,
          }
        },
      },
    },
    {
      name: 'project-demonstration-routes',
      configureServer({ middlewares }) {
        // Vite's public directory serves files by their exact paths in development.
        middlewares.use((request, _response, next) => {
          request.url = request.url?.replace(/^\/(qianjiao|xichenqi)\/(?=\?|$)/, '/$1/index.html')
          next()
        })
      },
    },
  ],
  build: {
    rollupOptions: {
      input: Object.values(readingPages).map(({ file }) => filename(file)),
    },
  },
})
