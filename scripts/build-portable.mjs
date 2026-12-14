import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PORTABLE_SRC = path.join(ROOT_DIR, 'dist-portable', 'index.html');
const PORTABLE_OUT = path.join(ROOT_DIR, 'GradePro-Portatil.html');

const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
console.log('[GradePro] Gerando arquivo HTML unico portatil...');
execSync(`${npxCmd} vite build --config vite.portable.config.ts`, {
  cwd: ROOT_DIR,
  stdio: 'inherit',
});

fs.copyFileSync(PORTABLE_SRC, PORTABLE_OUT);
const sizeKb = (fs.statSync(PORTABLE_OUT).size / 1024).toFixed(1);
console.log('');
console.log('==========================================================');
console.log(`  Arquivo pronto: GradePro-Portatil.html (${sizeKb} KB)`);
console.log('  Basta enviar esse arquivo unico (WhatsApp, email, etc.)');
console.log('  Quem receber so precisa dar duplo clique para abrir!');
console.log('==========================================================');
