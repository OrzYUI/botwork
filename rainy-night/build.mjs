// 把 src/ 下的「雨夜便利店」源码打包成单个自包含的 index.html。
// 用法：npm install && node rainy-night/build.mjs
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('.', import.meta.url));
// 从当前目录往上找 esbuild，仓库自带的依赖和上层目录的依赖都能用。
const cli = resolve(dirname(require.resolve('esbuild')), '../bin/esbuild');

mkdirSync(fileURLToPath(new URL('dist/', import.meta.url)), { recursive: true });

const build = spawnSync(
  process.execPath,
  [
    cli,
    'src/game.js',
    '--bundle',
    '--minify',
    '--format=iife',
    '--target=es2020',
    '--outfile=dist/bundle.js',
  ],
  { cwd: root, stdio: 'inherit' },
);
if (build.status !== 0) process.exit(build.status ?? 1);

const bundle = readFileSync(new URL('dist/bundle.js', import.meta.url), 'utf8').replace(/<\/script/gi, '<\\/script');
const html = readFileSync(new URL('template.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('src/game.css', import.meta.url), 'utf8');

const out = html
  // 打包后不再需要 importmap，three 已经被打进去
  .replace(/\s*<script type="importmap">[\s\S]*?<\/script>/, '')
  .replace(/\s*<link rel="stylesheet" href="\.\/src\/game\.css" \/>/, () => `\n  <style>\n${css}\n  </style>`)
  .replace(/\s*<script type="module" src="\.\/src\/game\.js"><\/script>/, () => `\n  <script>\n${bundle}\n  </script>`);

if (out === html) throw new Error('模板替换失败：检查 template.html 里的 script / link 标签');

writeFileSync(new URL('index.html', import.meta.url), out, 'utf8');
console.log(`wrote rainy-night/index.html  ${(out.length / 1024).toFixed(0)} KB`);
