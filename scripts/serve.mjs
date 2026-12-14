import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { exec, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PORT = Number(process.env.PORT || 4173);
const URL = `http://localhost:${PORT}`;
const SHOULD_OPEN = !process.argv.includes('--no-open');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function openBrowser(targetUrl) {
  if (!SHOULD_OPEN) return;
  if (process.platform === 'win32') {
    exec(`start "" "${targetUrl}"`);
  } else if (process.platform === 'darwin') {
    exec(`open "${targetUrl}"`);
  } else {
    exec(`xdg-open "${targetUrl}"`);
  }
}

function ensureDistBuilt() {
  const indexHtml = path.join(DIST_DIR, 'index.html');
  if (fs.existsSync(indexHtml)) return;

  console.log('[GradePro] Build de producao nao encontrado. Compilando (npm run build)...');
  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  execSync(`${npmCmd} run build`, { cwd: ROOT_DIR, stdio: 'inherit' });
}

ensureDistBuilt();

const server = http.createServer((req, res) => {
  const reqUrl = (req.url || '/').split('?')[0];
  const safePath = path.normalize(reqUrl).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(DIST_DIR, safePath === '/' ? 'index.html' : safePath);

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Erro interno ao carregar arquivo.');
      return;
    }
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
    });
    res.end(data);
  });
});

server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    console.log(`[GradePro] Servidor ja esta rodando em ${URL}. Abrindo navegador...`);
    openBrowser(URL);
    process.exit(0);
  }
  console.error('[GradePro] Erro ao iniciar servidor:', err);
  process.exit(1);
});

server.listen(PORT, () => {
  console.log('');
  console.log('===================================================');
  console.log(`  GradePro rodando em: ${URL}`);
  console.log('  Seus dados ficam salvos automaticamente no');
  console.log('  navegador para este endereco.');
  console.log('  Feche esta janela ou pressione Ctrl+C para sair.');
  console.log('===================================================');
  console.log('');
  openBrowser(URL);
});
