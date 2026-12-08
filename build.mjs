// 把 src/jacaranda 的源码打包成单个自包含的 index.html。
// 用法：npm install && npm run build  （或 node build.mjs）
//
// 这里不用 esbuild 的 JS API，而是调用它的命令行：JS API 通过管道和子进程通信，
// 在某些受限的沙箱环境里会 spawn EPERM；命令行方式没有这个依赖。
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('.', import.meta.url));
// 从当前目录往上找 esbuild，这样仓库自带依赖和上层目录装了依赖都能用。
const cli = resolve(dirname(require.resolve('esbuild')), '../bin/esbuild');
const bundlePath = fileURLToPath(new URL('dist/bundle.js', import.meta.url));

mkdirSync(fileURLToPath(new URL('dist/', import.meta.url)), { recursive: true });

const build = spawnSync(
  process.execPath,
  [
    cli,
    'src/jacaranda/main.js',
    '--bundle',
    '--minify',
    '--format=iife',
    '--target=es2020',
    '--outfile=dist/bundle.js',
  ],
  { cwd: root, stdio: 'inherit' },
);
if (build.status !== 0) process.exit(build.status ?? 1);

const bundle = readFileSync(bundlePath, 'utf8').replace(/<\/script/gi, '<\\/script');
const html = readFileSync(new URL('src/jacaranda/template.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('src/jacaranda/styles.css', import.meta.url), 'utf8');

const out = html
  .replace(/\s*<link rel="stylesheet" href="\.\/styles\.css" \/>/, () => `\n  <style>\n${css}\n  </style>`)
  .replace(/\s*<script type="module" src="\.\/main\.js"><\/script>/, () => `\n  <script>\n${bundle}\n  </script>`);

if (out === html) throw new Error('模板替换失败：检查 src/jacaranda/template.html 里的 script / link 标签');

writeFileSync(new URL('index.html', import.meta.url), out, 'utf8');
console.log(`wrote index.html  ${(out.length / 1024).toFixed(0)} KB`);
