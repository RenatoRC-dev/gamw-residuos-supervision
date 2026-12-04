import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

// Cabeceras de seguridad (hallazgo ZAP PV-01, 2026-12-04). El servidor de desarrollo solo prohíbe el enmarcado porque el HMR
// de Vite inyecta scripts en línea; el build servido con `vite preview` aplica la CSP completa. El servidor institucional de
// despliegue debe replicar estas cabeceras.
const cabecerasBase = {
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

/** Orígenes del mapa base configurado (estilo o teselas XYZ); sin configuración no se permite ningún tercero. */
function origenesMapa(env: Record<string, string | undefined>): string[] {
  return [env.VITE_MAP_STYLE_URL, env.VITE_MAP_TILES_URL].flatMap(url => {
    try { return url && !url.startsWith('data:') ? [new URL(url.replace(/\{[a-z]\}/g, 'a')).origin] : []; } catch { return []; }
  });
}

export function politicaContenido(env: Record<string, string | undefined>): string {
  const mapa = origenesMapa(env).join(' ');
  return [
    "default-src 'self'", "script-src 'self'", "style-src 'self'", `img-src 'self' data: blob: ${mapa}`.trim(),
    `connect-src 'self' ${mapa}`.trim(), "worker-src 'self' blob:", "font-src 'self' data:", "object-src 'none'",
    "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
  ].join('; ');
}

export default defineConfig(({ mode }) => {
  const integracion = process.env.GAMW_WEB_INTEGRACION === 'true';
  const env = integracion ? process.env : loadEnv(mode, process.cwd(), '');
  return {
    envDir: integracion ? false : undefined,
    plugins: [react()],
    preview: { headers: { ...cabecerasBase, 'Content-Security-Policy': politicaContenido(env) } },
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      headers: { ...cabecerasBase, 'Content-Security-Policy': "frame-ancestors 'none'" },
      proxy: {
        '/api': {
          target: env.BACKEND_PROXY_TARGET || 'http://127.0.0.1:8080',
        },
      },
    },
    test: {
      include: ['src/**/*.test.{ts,tsx}'],
      environment: 'jsdom',
      setupFiles: ['./src/test-setup.ts'],
      clearMocks: true,
    },
  };
});
