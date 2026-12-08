import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

// Sent with every page by the dev and preview servers. A production web server must send the
// same ones (see README → Security): a <meta> tag cannot forbid framing.
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(self), camera=(), microphone=(), payment=()',
};

/**
 * Production builds get a Content-Security-Policy: scripts only from this site (no inline
 * script, no eval), and network calls only to this site and the API it was built for.
 * If a script were ever injected, the browser would refuse to run it or to send data elsewhere.
 * (The dev server is left alone: hot reload needs inline scripts.)
 */
function contentSecurityPolicy(apiUrl: string): Plugin {
  let api = 'http://localhost:3000';
  try {
    api = new URL(apiUrl).origin;
  } catch {
    /* keep the default */
  }
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: https: ${api}`,
    "font-src 'self'",
    `connect-src 'self' ${api}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
  return {
    name: 'tms-content-security-policy',
    apply: 'build',
    transformIndexHtml: (html) => html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`),
  };
}

// The backend allows exactly one website origin (CORS_ORIGINS=http://localhost:5173),
// so the port is fixed: if 5173 is busy, Vite stops instead of moving to another port.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    plugins: [react(), tailwindcss(), contentSecurityPolicy(env.VITE_API_URL || 'http://localhost:3000')],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: { host: 'localhost', port: 5173, strictPort: true, headers: SECURITY_HEADERS },
    preview: { host: 'localhost', port: 5173, strictPort: true, headers: SECURITY_HEADERS },
    build: { chunkSizeWarningLimit: 900, sourcemap: false },
  };
});
