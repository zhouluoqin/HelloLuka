import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { readingPages, renderReadingPage } from './src/reading/pages.mjs'

// These subsets cover the HelloLuka wordmark and the shared Chinese navigation.
const wenkaiPreloads = [119, 118, 115, 114].map((subset) => ({
  tag: 'link',
  attrs: {
    rel: 'preload',
    as: 'font',
    type: 'font/woff2',
    href: `/fonts/wenkai/files/lxgwwenkai-regular-subset-${subset}.woff2`,
    crossorigin: 'anonymous',
  },
  injectTo: 'head-prepend',
}))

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

          return {
            html: html.replace(marker[0], () => renderReadingPage(marker[1])),
            tags: wenkaiPreloads,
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
