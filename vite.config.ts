import { copyFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'

const STATIC_ROUTES = [
  'no-touching-lips',
  'tumpakners',
  'pinoy-henyo',
  'sabay-pose',
  'bawal-sabihin',
  'blind-karaoke',
]

function resolveBuildBase(): string {
  if (process.env.VITE_BASE_PATH) {
    return process.env.VITE_BASE_PATH
  }
  if (process.env.GITHUB_REPOSITORY) {
    const repo = process.env.GITHUB_REPOSITORY.split('/')[1]
    if (repo && !repo.endsWith('.github.io')) {
      return `/${repo}/`
    }
    return '/'
  }
  return '/gab-party-games/'
}

function githubPagesSpaPlugin(): Plugin {
  let outDir = 'dist'
  return {
    name: 'github-pages-spa-fallback',
    configResolved(config) {
      outDir = config.build.outDir
    },
    closeBundle() {
      const distDir = resolve(process.cwd(), outDir)
      const indexHtml = resolve(distDir, 'index.html')

      // Catch-all SPA fallback for GitHub Pages
      copyFileSync(indexHtml, resolve(distDir, '404.html'))

      // Emit clean route entry shells so direct loads and reloads return 200 OK
      for (const route of STATIC_ROUTES) {
        const routeDir = resolve(distDir, route)
        mkdirSync(routeDir, { recursive: true })
        copyFileSync(indexHtml, resolve(routeDir, 'index.html'))
      }
    },
  }
}

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? resolveBuildBase() : '/',
  plugins: [vue(), githubPagesSpaPlugin()],
}))
