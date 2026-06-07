import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      'es-toolkit/compat/get': path.resolve(__dirname, 'src/lib/esToolkitCompat/get.js'),
      'es-toolkit/compat/isPlainObject': path.resolve(__dirname, 'src/lib/esToolkitCompat/isPlainObject.js'),
      'es-toolkit/compat/last': path.resolve(__dirname, 'src/lib/esToolkitCompat/last.js'),
      'es-toolkit/compat/maxBy': path.resolve(__dirname, 'src/lib/esToolkitCompat/maxBy.js'),
      'es-toolkit/compat/minBy': path.resolve(__dirname, 'src/lib/esToolkitCompat/minBy.js'),
      'es-toolkit/compat/omit': path.resolve(__dirname, 'src/lib/esToolkitCompat/omit.js'),
      'es-toolkit/compat/range': path.resolve(__dirname, 'src/lib/esToolkitCompat/range.js'),
      'es-toolkit/compat/sortBy': path.resolve(__dirname, 'src/lib/esToolkitCompat/sortBy.js'),
      'es-toolkit/compat/sumBy': path.resolve(__dirname, 'src/lib/esToolkitCompat/sumBy.js'),
      'es-toolkit/compat/throttle': path.resolve(__dirname, 'src/lib/esToolkitCompat/throttle.js'),
      'es-toolkit/compat/uniqBy': path.resolve(__dirname, 'src/lib/esToolkitCompat/uniqBy.js'),
      '@': '/src',
    },
  },
  optimizeDeps: {
    noDiscovery: true,
    include: [
      'es-toolkit',
      'hoist-non-react-statics',
      'i18next',
      'prop-types',
      'react',
      'react-dom',
      'react-dom/client',
      'react-i18next',
      'react-is',
      'react-router-dom',
      'react/jsx-dev-runtime',
      'react/jsx-runtime',
      'recharts',
    ],
    exclude: [
      '@mui/material',
      'lucide-react',
      'pdfjs-dist',
    ],
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
})
