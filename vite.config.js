import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        service: 'service.html',
        work: 'work.html',
        team: 'team.html',
        admin: 'admin.html',
      },
    },
  },
})
