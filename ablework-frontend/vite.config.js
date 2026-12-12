import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['logo192.png', 'logo512.png'],
      // Added workbox configuration below to fix the build error
      workbox: {
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024 // 5 MB limit
      },
      manifest: {
        name: 'AbleWork: PWD Employment',
        short_name: 'AbleWork',
        description: 'An inclusive employment platform connecting PWDs with employers.',
        theme_color: '#03045E', 
        background_color: '#f4f4f4', 
        display: 'standalone',
        start_url: '/login',
        orientation: 'portrait-primary',
        icons: [
          {
            src: '/logo192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable'
          },
          {
            src: '/logo512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      }
    })
  ],
})