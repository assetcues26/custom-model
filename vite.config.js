import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const proxyTarget = env.VITE_PROXY_TARGET || 'http://127.0.0.1:8000';
  const stripApiPrefix = String(env.VITE_PROXY_STRIP_API || 'true') !== 'false';

  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api': {
          // Backend listens on 0.0.0.0:8000; proxy targets 127.0.0.1:8000
          target: proxyTarget,
          changeOrigin: true,
          timeout: 0,
          proxyTimeout: 0,
          rewrite: stripApiPrefix ? (path) => path.replace(/^\/api/, '') : undefined,
        },
      },
    },
  };
});
