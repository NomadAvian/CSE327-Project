import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// all ports come from .env
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiPort = Number(env.PORT ?? 3000);
  const webPort = Number(env.FRONTEND_PORT ?? 5173);

  return {
    plugins: [react()],
    server: {
      port: webPort,
      strictPort: true,
      proxy: {
        '/api': `http://localhost:${apiPort}`,
      },
    },
  };
});
