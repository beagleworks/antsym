// One offline entry point, including the 2D fallback. Run with --check
// to compare the sources with the published index.html without writing files.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const bytes = name => readFileSync(resolve(root, name));
const read = name => bytes(name).toString('utf8').replaceAll('\r\n', '\n');
const ui = name => read('ui/' + name);
const write = (name, contents) => writeFileSync(resolve(root, name), contents);
const scriptText = js => js.replaceAll('</script', '<\\/script');

function inlineStyles(html, beforeClose = '') {
  return html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, name) =>
    '<style>\n' + ui(name).replace(/url\('([^']+\.woff2)'\)/g, (_, font) =>
      "url('data:font/woff2;base64," + bytes('ui/' + font).toString('base64') + "')") +
    beforeClose + '</style>');
}

function classicPage() {
  const notices = ['mplus-license', 'jersey-license'].map(name =>
    '<script type="text/plain" id="' + name + '">\n' +
    ui('assets/' + name + '.txt') + '\n</script>').join('\n');
  return inlineStyles(ui('classic.html'))
    .replace(/<script src="\.\.\/([^"]+)"><\/script>/g, (_, name) =>
      '<script>\n/* ' + name + ' */\n' + scriptText(read(name)) + '\n</script>')
    .replace('</body>', () => notices + '\n</body>');
}

async function viewerScript() {
  const result = await build({
    absWorkingDir: root,
    entryPoints: ['spatial/main.js'],
    bundle: true, write: false, target: 'es2021', format: 'iife',
    minify: true, legalComments: 'eof', charset: 'utf8'
  });
  const licenses = 'Three.js\n' + read('node_modules/three/LICENSE') +
    '\nfflate\n' + read('node_modules/fflate/LICENSE') +
    '\nesbuild\n' + read('node_modules/esbuild/LICENSE.md');
  return result.outputFiles[0].text +
    '\ndocument.getElementById("third-party").textContent=' + JSON.stringify(licenses) + ';\n';
}

function gardenPage(classic, script) {
  const payload = gzipSync(classic, { level: 9 });
  // The original release was packed on Windows. Normalize the gzip OS byte
  // so changing host platforms alone doesn't alter the checked-in page.
  payload[9] = 10;
  const fallback = '<script type="text/plain" id="classic-data">' +
    payload.toString('base64') + '</script>';
  return inlineStyles(ui('garden.html'), '\n').replace('<script src="viewer.js"></script>',
    () => fallback + '\n<script>\n' + scriptText(script) + '\n</script>');
}

function variant(html, form, title) {
  return html.replace('data-edition="arinoniwa"',
    'data-edition="arinoniwa" data-start-form="' + form + '" data-form="' + form + '"')
    .replace('<title>蟻の庭　', '<title>蟻の庭　' + title + '表示　');
}

const classic = classicPage();
const script = await viewerScript();
const page = gardenPage(classic, script);
for (const html of [classic, page]) {
  if (/<script\b[^>]*\bsrc=|rel="stylesheet"|url\('assets\//.test(html))
    throw new Error('単体HTMLに外部ファイルへの参照が残っています。');
}
if (!page.includes('id="classic-data"') || !classic.includes('id="jersey-license"'))
  throw new Error('ドット絵版またはフォントの利用条件が欠けています。');

if (process.argv.includes('--check')) {
  if (!bytes('index.html').equals(Buffer.from(page)))
    throw new Error('公開版と一致しません。Node.js のバージョンと npm ci を確認し、変更時は npm run build で更新してください。');
  console.log('ソースから再生成したHTMLと公開用 index.html が一致しました。');
} else {
  // Keep the development templates usable as file: URLs as well.
  mkdirSync(resolve(root, 'dist'), { recursive: true });
  write('ui/アリ日和.html', classic);
  write('ui/viewer.js', script);
  write('dist/arrow.html', variant(page, 'arrow', '矢印'));
  write('dist/real.html', variant(page, 'real', 'リアル'));
  write('index.html', page);
}
console.log('index.html', Buffer.byteLength(page), 'bytes  SHA-256', createHash('sha256').update(page).digest('hex'));
