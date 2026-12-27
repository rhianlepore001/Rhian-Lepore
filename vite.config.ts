import fs from 'fs';
import path from 'path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { publicBrowserDefines } from './scripts/publicBrowserEnv';

const landingLucideIcons = new Set([
  'arrow-right',
  'arrow-up-right',
  'calendar-days',
  'check',
  'chevron-down',
  'clock',
  'globe',
  'layout-dashboard',
  'lock',
  'menu',
  'message-circle',
  'monitor',
  'qr-code',
  'scissors',
  'sliders-horizontal',
  'smartphone',
  'sparkles',
  'star',
  'users',
  'wallet',
  'x',
]);

/**
 * Identificador único de cada build. Vai para o código (`__APP_BUILD_ID__`) e para
 * /version.json — o app compara os dois para saber que saiu uma versão nova.
 * `APP_BUILD_ID` permite fixar o valor (testes).
 */
function createBuildId(): string {
  if (process.env.APP_BUILD_ID) return process.env.APP_BUILD_ID;
  const commit = (process.env.VERCEL_GIT_COMMIT_SHA || 'local').slice(0, 8);
  return `${commit}-${Date.now().toString(36)}`;
}

function landingCriticalCssPlugin(): Plugin {
  return {
    name: 'landing-critical-css',
    transformIndexHtml(html) {
      const fonts = fs.readFileSync(path.resolve(__dirname, 'styles/landing-fonts.css'), 'utf8');
      const sheet = fs.readFileSync(path.resolve(__dirname, 'styles/landing.css'), 'utf8')
        .replace("@import './landing-fonts.css';\n", '');
      return html.replace('</head>', `<style id="landing-critical">${fonts}${sheet}</style></head>`);
    },
  };
}

function versionFilePlugin(buildId: string): Plugin {
  return {
    name: 'agendix-version-file',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify({ version: buildId, builtAt: new Date().toISOString() }),
      });
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, '.', '');
  const buildId = createBuildId();
  const runningTests = command === 'serve' && mode === 'test';
  return {
    envPrefix: runningTests ? 'VITE_' : [],
    server: {
      port: 3000,
      host: '0.0.0.0',
      allowedHosts: true,
    },
    plugins: [
      react(),
      tailwindcss(),
      landingCriticalCssPlugin(),
      versionFilePlugin(buildId),
      VitePWA({
        // 'prompt': o worker novo fica em espera até o usuário tocar em "Atualizar"
        // (components/UpdatePrompt → SKIP_WAITING). O registro é feito em lib/appUpdate.ts.
        registerType: 'prompt',
        injectRegister: false,
        includeAssets: ['icons/favicon-32x32.png', 'icons/apple-touch-icon.png'],
        workbox: {
          clientsClaim: true,
          skipWaiting: false,
          cleanupOutdatedCaches: true,
          // Ponte de transição/segurança (public/sw-bridge.js): ver comentário no arquivo.
          importScripts: ['/sw-bridge.js'],
          globIgnores: ['sw-bridge.js'],
          navigateFallbackDenylist: [/^\/demo-preview(?:\?|$)/, /[?&](?:fluxo|code|token_hash|error_code)=/i],
          // Só o shell (JS/CSS/HTML) + ícones leves; os PNGs grandes antigos em /public ficam fora do precache.
          globPatterns: ['**/*.{js,css,html}', 'icons/*.png', 'img/logo-*.webp'],
        },
        manifest: {
          name: 'Beauty OS',
          short_name: 'BeautyOS',
          description: 'Sistema de Agendamento e Gestão para Salões de Beleza e Barbearias',
          theme_color: '#1F1B2E',
          icons: [
            {
              src: 'icons/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png'
            },
            {
              src: 'icons/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png'
            }
          ]
        }
      })
    ],
    define: {
      __APP_BUILD_ID__: JSON.stringify(buildId),
      ...(runningTests ? {} : publicBrowserDefines(env, mode))
    },
    build: {
      modulePreload: false,
      rollupOptions: {
        output: {
          manualChunks(id) {
            const file = id.replaceAll('\\', '/');
            if (file.includes('/node_modules/react/') || file.includes('/node_modules/react-dom/') || file.includes('/node_modules/scheduler/')) return 'react-vendor';
            if (file.includes('/node_modules/@supabase/')) return 'supabase';
            if (!file.includes('/lucide-react/')) return undefined;
            if (file.includes('/createLucideIcon.js') || file.includes('/defaultAttributes.js') || /\/Icon\.js$/.test(file) || file.includes('/shared/')) return 'lucide-core';
            const icon = file.match(/\/icons\/([a-z0-9-]+)\.js$/)?.[1];
            if (icon && landingLucideIcons.has(icon)) return 'landing-icons';
            return 'lucide-barrel';
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      }
    }
  };
});
