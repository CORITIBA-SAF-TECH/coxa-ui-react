import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { readFileSync } from 'fs';
import { execSync } from 'child_process';

/* Commit curto do Git, para o rodapé do playground. Sem Git (ex.: zip), fica vazio. */
function commitAtual() {
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 7);
  try {
    return execSync('git rev-parse --short HEAD', { cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
}
const define = { __COXA_COMMIT__: JSON.stringify(commitAtual()) };

/* Serve o llms.txt (fonte única na raiz do repo) em /llms.txt no dev server
   e no build do playground (Vercel). Evita duplicar o arquivo. */
function llmsTxtPlugin() {
  const file = resolve(__dirname, 'llms.txt');
  return {
    name: 'coxa-llms-txt',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === '/llms.txt') {
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          res.end(readFileSync(file, 'utf-8'));
          return;
        }
        next();
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'llms.txt', source: readFileSync(file, 'utf-8') });
    }
  };
}

/* Tradução automática: o JSX da biblioteca e do playground usa o runtime de src/i18n
   (igual ao do React, mas traduz o texto dos elementos HTML ao criá-los).

   O JSX compilado importa "react/jsx-runtime" (ou "-dev-runtime"); este plugin desvia esse
   import para os dois arquivos de src/i18n, que por sua vez importam o runtime do React de
   verdade. Não se usa jsxImportSource porque, em desenvolvimento, o Vite pré-empacotaria o
   runtime como dependência e criaria uma segunda cópia do núcleo de tradução (com outro
   dicionário e outro idioma atual). */
const RUNTIME_I18N = {
  'react/jsx-runtime': resolve(__dirname, 'src/i18n/jsx-runtime.js'),
  'react/jsx-dev-runtime': resolve(__dirname, 'src/i18n/jsx-dev-runtime.js')
};
const barras = p => String(p || '').replace(/\\/g, '/');
const ehRuntimeI18n = arquivo => {
  const a = barras(arquivo).split('?')[0];
  return Object.values(RUNTIME_I18N).some(r => barras(r) === a);
};
function jsxI18nPlugin() {
  return {
    name: 'coxa-i18n-jsx',
    enforce: 'pre',
    resolveId(id, importer) {
      if (!RUNTIME_I18N[id] || !importer) return null;
      /* dependências e os próprios arquivos do runtime seguem para o React */
      if (barras(importer).includes('/node_modules/') || ehRuntimeI18n(importer)) return null;
      return RUNTIME_I18N[id];
    }
  };
}

/* Fontes da marca no pacote: vão como arquivos em dist/fonts/, e o style.css aponta para
   elas por caminho relativo (./fonts/…), que o empacotador de cada app resolve sozinho.

   Sem isto, o modo biblioteca do Vite embute toda fonte em base64 dentro do CSS: 1,4 MB a
   mais no style.css, baixados por todo app, use ele o peso ou não.

   Na ida, o url() de cada fonte vira um endereço externo de mentira (em URL externa o Vite
   não mexe). Na volta, o endereço vira ./fonts/ e os arquivos são emitidos. No playground
   (dev e build:demo) nada disto roda: lá o Vite cuida das fontes como de qualquer imagem. */
const FONTES_CSS = '/src/styles/coxa-fonts.css';
const FONTES_DIR = resolve(__dirname, 'src/assets/fonts');
const FONTES_MARCA = 'https://coxa-fontes.invalid/';
function fontesDaLibPlugin() {
  const usadas = new Set();
  return {
    name: 'coxa-fontes',
    enforce: 'pre',
    transform(code, id) {
      if (!barras(id).split('?')[0].endsWith(FONTES_CSS)) return null;
      const css = code.replace(/url\((["']?)\.\.\/assets\/fonts\/([\w.-]+\.woff2)\1\)/g, (tudo, aspas, nome) => {
        usadas.add(nome);
        return `url("${FONTES_MARCA}${nome}")`;
      });
      return { code: css, map: null };
    },
    generateBundle: {
      order: 'post',   /* depois de o Vite juntar e emitir o style.css */
      handler(opcoes, bundle) {
        let trocou = false;
        for (const arq of Object.values(bundle)) {
          if (arq.type !== 'asset' || !arq.fileName.endsWith('.css')) continue;
          const css = String(arq.source);
          if (!css.includes(FONTES_MARCA)) continue;
          arq.source = css.split(FONTES_MARCA).join('./fonts/');
          trocou = true;
        }
        /* o CSS sai uma vez só (no primeiro formato); as fontes acompanham */
        if (!trocou) return;
        if (!usadas.size) this.error('coxa-fontes: nenhuma fonte encontrada em ' + FONTES_CSS);
        usadas.forEach(nome => this.emitFile({
          type: 'asset', fileName: `fonts/${nome}`, source: readFileSync(resolve(FONTES_DIR, nome))
        }));
      }
    }
  };
}

export default defineConfig(({ command, mode }) => {
  /* `npm run build:demo`: gera o playground como site estático (Vercel) */
  if (mode === 'demo') {
    return {
      plugins: [jsxI18nPlugin(), react(), llmsTxtPlugin()],
      define,
      root: 'demo',
      build: {
        outDir: '../dist-demo',
        emptyOutDir: true
      }
    };
  }

  /* `npm run dev` abre o playground (demo/); `npm run build` gera a lib */
  return {
    plugins: [jsxI18nPlugin(), react(), ...(command === 'serve' ? [llmsTxtPlugin()] : [fontesDaLibPlugin()])],
    define: command === 'serve' ? define : undefined,
    root: command === 'serve' ? 'demo' : '.',
    build: {
      lib: {
        entry: resolve(__dirname, 'src/index.js'),
        name: 'CoxaUIReact',
        fileName: 'coxa-ui-react'
      },
      rollupOptions: {
        /* react/jsx-runtime só fica de fora quando quem importa é o runtime de src/i18n;
           o JSX dos componentes passa antes pelo plugin acima */
        external: (id, importer) => id === 'react' || id === 'react-dom'
          || (id === 'react/jsx-runtime' && ehRuntimeI18n(importer)),
        output: {
          globals: {
            react: 'React',
            'react-dom': 'ReactDOM',
            'react/jsx-runtime': 'jsxRuntime'
          }
        }
      }
    }
  };
});
