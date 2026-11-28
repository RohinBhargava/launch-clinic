import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// Port 5199 is the origin the local services allow (CORS_ORIGINS, set by ./dev.sh).
export default defineConfig({ plugins: [react()], server: { port: 5199, strictPort: true }, preview: { port: 5199, strictPort: true } });
