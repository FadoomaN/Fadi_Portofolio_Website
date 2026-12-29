import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
const root = process.cwd();
const server = await createServer({
  configFile: false, root, publicDir: 'public',
  cacheDir: 'node_modules/.vite-polish-fixtures',
  plugins: [react()],
  resolve: { alias: { '@': root, 'next/navigation': path.join(root, 'work/navigation.js') } },
  server: { host: '127.0.0.1', port: 3001, strictPort: true },
});
await server.listen();
server.printUrls();
