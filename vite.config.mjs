import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { readingFonts } from './src/reading/font-subsets.mjs'
import { readingPages, renderReadingPage } from './src/reading/pages.mjs'

const glyphCoverage = new Set(readingFonts.flatMap(({ glyphs }) => [...glyphs]))
const fallbackFontStylesheet = '<link rel="stylesheet" href="/fonts/wenkai/font.css">'

export default defineConfig({
  base: './',
  appType: 'mpa',
  plugins: [
    {
      name: 'reading-pages',
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          const marker = html.match(/<!-- reading-page:([a-z]+) -->/)
          if (!marker) return html

          const page = renderReadingPage(marker[1])
          const characters = new Set([...page].filter((character) => character.codePointAt(0) >= 0x20))
          const needsFallback = [...characters].some((character) => !glyphCoverage.has(character))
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
      input: Object.values(readingPages).map(({ file }) => fileURLToPath(new URL(file, import.meta.url))),
    },
  },
})
