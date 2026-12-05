import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {spawn, type ChildProcess} from 'child_process';
import fs from 'fs';
import type {ServerResponse} from 'http';
import net from 'net';
import path from 'path';
import {fileURLToPath} from 'url';
import {defineConfig, type ProxyOptions} from 'vite';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_BACKEND_HOST = '127.0.0.1';
const DEFAULT_BACKEND_PORT = 8010;

function isTcpPortOpen(host: string, port: number, timeoutMs = 250): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({host, port});
    let settled = false;

    const finish = (open: boolean) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(open);
    };

    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
  });
}

async function waitForTcpPort(host: string, port: number, timeoutMs = 3000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await isTcpPortOpen(host, port, 200)) {
      return true;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  return false;
}

function createProxyConfig(target: string): ProxyOptions {
  return {
    target,
    changeOrigin: true,
    configure: (proxy) => {
      proxy.on('error', (_err, _req, res) => {
        if ('writeHead' in res && typeof res.writeHead === 'function') {
          const httpRes = res as ServerResponse;
          if (!httpRes.headersSent && !httpRes.writableEnded) {
            httpRes.writeHead(503, {'Content-Type': 'application/json; charset=utf-8'});
            httpRes.end(
              JSON.stringify({
                status: 'unavailable',
                detail: 'PARALLAX backend service is temporarily unavailable.',
              })
            );
          }
        }
      });
    },
  };
}

export default defineConfig(() => {
  const proxyTarget =
    process.env.VITE_PROXY_TARGET || `http://${DEFAULT_BACKEND_HOST}:${DEFAULT_BACKEND_PORT}`;

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'parallax-dev-backend',
        apply: 'serve',
        async configureServer(server) {
          const shouldManageLocal =
            !process.env.VITE_PROXY_TARGET && !process.env.VITE_API_BASE_URL;
          const backendScript = path.resolve(rootDir, 'backend/app/stdlib_server.py');

          let backendChild: ChildProcess | null = null;
          let stopping = false;
          let backendUnavailable = false;

          const stopBackend = () => {
            stopping = true;
            if (backendChild && !backendChild.killed) {
              backendChild.kill('SIGTERM');
            }
            backendChild = null;
          };

          if (shouldManageLocal && fs.existsSync(backendScript)) {
            const alreadyListening = await isTcpPortOpen(
              DEFAULT_BACKEND_HOST,
              DEFAULT_BACKEND_PORT
            );

            if (!alreadyListening) {
              try {
                const child = spawn('python3', [backendScript], {
                  cwd: rootDir,
                  env: {
                    ...process.env,
                    PARALLAX_BACKEND_HOST: DEFAULT_BACKEND_HOST,
                    PARALLAX_BACKEND_PORT: String(DEFAULT_BACKEND_PORT),
                    PYTHONUNBUFFERED: '1',
                  },
                  stdio: 'ignore',
                });
                backendChild = child;

                child.once('error', () => {
                  backendUnavailable = true;
                });

                child.once('exit', () => {
                  backendChild = null;
                  if (!stopping) {
                    backendUnavailable = true;
                  }
                });

                const ready = await waitForTcpPort(
                  DEFAULT_BACKEND_HOST,
                  DEFAULT_BACKEND_PORT,
                  3000
                );
                if (!ready && backendChild === null) {
                  backendUnavailable = true;
                }
              } catch {
                backendUnavailable = true;
              }
            }

            server.httpServer?.once('close', stopBackend);
            process.once('exit', stopBackend);
          }

          server.middlewares.use((req, res, next) => {
            const url = req.url || '';
            if (backendUnavailable && (url.startsWith('/health') || url.startsWith('/api'))) {
              res.statusCode = 503;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(
                JSON.stringify({
                  status: 'unavailable',
                  detail: 'PARALLAX Python backend is not running on 127.0.0.1:8010.',
                })
              );
              return;
            }
            next();
          });
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(rootDir, 'dist');
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(rootDir, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      proxy: {
        '/health': createProxyConfig(proxyTarget),
        '/api': createProxyConfig(proxyTarget),
      },
    },
  };
});

