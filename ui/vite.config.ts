import react from '@vitejs/plugin-react'
import { defineConfig, searchForWorkspaceRoot } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // The UI imports contracts/plugin.schema.json from the repo root.
    fs: { allow: [searchForWorkspaceRoot(process.cwd()), '../contracts'] },
  },
})
