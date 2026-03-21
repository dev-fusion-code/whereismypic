import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // Generate manifest.json so Django can find the hashed filenames (optional but good)
    manifest: true, 
    // Output to a folder relative to this file
    outDir: 'dist',
    rollupOptions: {
      output: {
        // Ensure static assets don't get weird names
        assetFileNames: 'assets/[name].[hash].[ext]',
        chunkFileNames: 'assets/[name].[hash].js',
        entryFileNames: 'assets/[name].[hash].js',
      },
    },
  },
})