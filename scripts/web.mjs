import {build} from 'esbuild';
import {transformFileAsync} from '@babel/core';
import stylex from '@stylexjs/babel-plugin';
import {mkdir, writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';

export async function buildWeb() {
  await mkdir('dist/web', {recursive: true});
  const rules = new Map();
  await build({
    entryPoints: ['demo/web.jsx'], outfile: 'dist/web/gallery.js', bundle: true,
    jsx: 'automatic', loader: {'.ttf': 'file'}, logLevel: 'silent',
    define: {'process.env.NODE_ENV': '"production"'},
    plugins: [{name: 'gallery-stylex', setup(builder) {
      builder.onLoad({filter: /[/\\]demo[/\\].*\.[jt]sx$/}, async ({path: filename}) => {
        const isTypeScript = filename.endsWith('.tsx');
        const result = await transformFileAsync(filename, {
          babelrc: false, configFile: false, parserOpts: {plugins: isTypeScript ? ['jsx', 'typescript'] : ['jsx']},
          plugins: [[stylex, {dev: false, unstable_moduleResolution: {type: 'commonJS', rootDir: process.cwd()}}]],
        });
        rules.set(filename, result.metadata.stylex ?? []);
        return {contents: result.code, loader: isTypeScript ? 'tsx' : 'jsx'};
      });
    }}],
  });
  await writeFile('dist/web/page.css', stylex.processStylexRules([...rules.values()].flat()));
  await writeFile('dist/web/index.html', '<!doctype html><html lang="en" data-theme="light"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Astryx Demo</title><link rel="stylesheet" href="gallery.css"><link rel="stylesheet" href="page.css"><div id="root" data-astryx-theme="neutral"></div><script src="gallery.js"></script></html>');
}

export async function serveWeb(port = 0) {
  const root = path.resolve('dist/web');
  const types = {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.ttf': 'font/ttf'};
  const server = createServer(async (req, res) => {
    const name = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html';
    if (path.basename(name) !== name) {res.writeHead(404).end(); return;}
    try {
      const data = await readFile(path.join(root, name));
      res.writeHead(200, {'Content-Type': types[path.extname(name)]}).end(data);
    } catch {res.writeHead(404).end();}
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(port, '127.0.0.1', resolve));
  return server;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await buildWeb();
  if (process.argv.includes('--serve')) {
    const server = await serveWeb(Number(process.env.PORT ?? 4100));
    console.log('http://127.0.0.1:' + server.address().port);
  }
}
