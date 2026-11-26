import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    {
      name: 'xichenqi-development-route',
      configureServer({ middlewares }) {
        // Vite's public directory serves files by their exact paths in development.
        middlewares.use((request, _response, next) => {
          request.url = request.url?.replace(/^\/xichenqi\/(?=\?|$)/, '/xichenqi/index.html')
          next()
        })
      },
    },
  ],
})
