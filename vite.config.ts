import { defineConfig, loadEnv, type ConfigEnv, type Plugin } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import vue from '@vitejs/plugin-vue';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';

function normalizeModuleId(id: string) {
  return id.replace(/\\/g, '/');
}

function componentsBuildHash() {
  const packageDir = path.resolve(__dirname, 'node_modules/mokelay-components');
  const hash = createHash('sha256').update(readFileSync(path.join(packageDir, 'package.json')));
  const visit = (directory: string) => {
    const entries = readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) visit(file);
      else if (/\.(?:[cm]?js|css|json)$/.test(entry.name)) {
        hash.update(path.relative(packageDir, file)).update('\0').update(readFileSync(file)).update('\0');
      }
    }
  };
  visit(path.join(packageDir, 'dist'));
  return hash.digest('hex');
}

function canonicalEditorHost(port: number): Plugin {
  return {
    name: 'mokelay-editor-local-origin',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const host = req.headers.host ?? req.headers[':authority'];
        const path = req.url ?? '/';
        if (
          host !== 'localhost:' + port ||
          (req.method !== 'GET' && req.method !== 'HEAD') ||
          !req.headers.accept?.includes('text/html') ||
          !path.startsWith('/') || path.startsWith('//')
        ) return next();
        // Login cookies and the return URL must use the same host as the API.
        res.writeHead(307, {
          Location: 'https://127.0.0.1:' + port + path,
          'Cache-Control': 'no-store',
          'Referrer-Policy': 'no-referrer'
        });
        res.end();
      });
    }
  };
}

function editorConfig({ command, mode, isPreview }: ConfigEnv) {
  const dev = command === 'serve' && !isPreview;
  const fixture = dev && mode === 'e2e';
  const env = loadEnv(mode, process.cwd(), ['VITE_MOKELAY_', 'LARK_DEV_TLS_', 'LARK_API_PORT']);
  const key = env.LARK_DEV_TLS_KEY;
  const cert = env.LARK_DEV_TLS_CERT;
  if (dev && !fixture && Boolean(cert) !== Boolean(key)) {
    throw new Error('Configure both LARK_DEV_TLS_CERT and LARK_DEV_TLS_KEY');
  }
  const https = dev && !fixture && key && cert ? { key: readFileSync(key), cert: readFileSync(cert) } : undefined;
  // Old .env files commonly pin the previous HTTP localhost default.
  const configuredApi = env.VITE_MOKELAY_API_BASE_URL?.trim();
  const api = !configuredApi || /^http:\/\/(?:localhost|127\.0\.0\.1):8787\/?$/.test(configuredApi)
    ? 'https://127.0.0.1:' + (env.LARK_API_PORT || 8787)
    : configuredApi;
  const port = fixture ? 4173 : 5173;
  return {
    define: {
      __APP_VERSION__: JSON.stringify(new Date().toISOString()),
      ...(dev && { 'import.meta.env.VITE_MOKELAY_API_BASE_URL': JSON.stringify(api) })
    },
    plugins: [
      vue(),
      dev && !fixture && !https && basicSsl({ domains: ['127.0.0.1', 'localhost'] }),
      dev && !fixture && api.startsWith('https://127.0.0.1:') && canonicalEditorHost(port)
    ],
    cacheDir: fixture ? 'node_modules/.vite-editor-e2e' : undefined,
    server: {
      host: '127.0.0.1',
      port,
      strictPort: true,
      https
    }
  };
}

export default defineConfig((context) => ({
  base: './',
  ...editorConfig(context),
  build: {
    // JSON Editor 和本地 Block metadata 是已独立拆分的大型功能块，高于 Vite 的默认 500 kB 提示线。
    chunkSizeWarningLimit: 1050,
    rollupOptions: {
      onwarn(warning, warn) {
        // @vueuse/core 发布产物中两个 PURE 标记位置不被 Rollup 识别，Rollup 会自动移除且不影响代码。
        if (
          warning.code === 'INVALID_ANNOTATION'
          && warning.id?.includes('/@vueuse/core/dist/index.js')
        ) {
          return;
        }
        warn(warning);
      },
      output: {
        manualChunks(id) {
          const moduleId = normalizeModuleId(id);
          if (!moduleId.includes('node_modules')) {
            return;
          }

          if (moduleId.includes('/@vue-flow/')) {
            return 'vue-flow';
          }

          if (
            moduleId.includes('@editorjs/editorjs') ||
            moduleId.includes('@editorjs/table') ||
            moduleId.includes('@calumk/editorjs-columns')
          ) {
            return 'editorjs';
          }

          if (moduleId.includes('/qrcode/')) {
            return 'qrcode';
          }

          if (
            moduleId.includes('/json-editor-vue/') ||
            moduleId.includes('/vanilla-jsoneditor/')
          ) {
            return 'json-editor';
          }

          if (moduleId.includes('/zrender/')) {
            return 'zrender';
          }

          if (moduleId.includes('/echarts/')) {
            return 'echarts';
          }

          if (
            moduleId.includes('/element-ui/') ||
            moduleId.includes('/element-plus/') ||
            moduleId.includes('/@popperjs/')
          ) {
            return 'element-plus';
          }

        }
      }
    }
  },
  optimizeDeps: {
    // Local component syncs keep the package version and lockfile unchanged.
    // Let the content hash invalidate the cache. Unconditional force also deletes
    // a running server's cache when a second Vite process fails to bind its port.
    esbuildOptions: {
      define: { __MOKELAY_COMPONENTS_BUILD_HASH__: JSON.stringify(componentsBuildHash()) }
    },
    // Element Plus imports the CommonJS dayjs distribution from lazy editor modules.
    // Pre-bundling it guarantees a stable ESM default export after cache rebuilds.
    include: ['dayjs']
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  }
}));
