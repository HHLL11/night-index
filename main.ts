import { createServer } from 'node:http';
import { chmod, cp, mkdir, readFile, readdir, realpath, writeFile } from 'node:fs/promises';
import { dirname, extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const game = resolve(root, 'game');
const screenshots = resolve(root, 'screenshots');
const output = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const contentTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
};

function withinGame(file: string) {
  const path = relative(game, file);
  return path !== '..' && !path.startsWith(`..${sep}`) && !isAbsolute(path);
}

export const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end('Method not allowed');
    return;
  }
  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
  } catch {
    response.writeHead(400).end('Bad request');
    return;
  }
  const file = resolve(game, `.${pathname === '/' ? '/index.html' : pathname}`);
  const type = contentTypes[extname(file)];
  if (!withinGame(file) || !type) {
    response.writeHead(404).end('Not found');
    return;
  }
  try {
    const actualFile = await realpath(file);
    if (!withinGame(actualFile)) {
      response.writeHead(404).end('Not found');
      return;
    }
    const contents = await readFile(actualFile);
    response.writeHead(200, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Content-Length': contents.length });
    response.end(request.method === 'HEAD' ? undefined : contents);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    const status = code === 'ENOENT' || code === 'EISDIR' || code === 'ENOTDIR' ? 404 : 500;
    response.writeHead(status).end(status === 404 ? 'Not found' : 'Server error');
  }
});

async function setOutputPermissions(directory: string) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      await chmod(path, 0o755);
      await setOutputPermissions(path);
    } else if (entry.isFile()) {
      await chmod(path, 0o644);
    }
  }
}

async function packageEntry() {
  const vendor = new URL('./vendor/makefun-game.ts', import.meta.url);
  let kit;
  try {
    kit = await import(vendor.href);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ERR_MODULE_NOT_FOUND' && String(error).includes(fileURLToPath(vendor))) {
      throw new Error('The official vendor/makefun-game.ts is required to build the contest dossier.');
    }
    throw error;
  }
  await mkdir(output, { recursive: true });
  const gameDir = resolve(output, 'game');
  const screenshotsDir = resolve(output, 'screenshots');
  await Promise.all([cp(game, gameDir, { recursive: true }), cp(screenshots, screenshotsDir, { recursive: true })]);
  const dossier = await kit.buildDossier(output, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  await writeFile(resolve(output, 'dossier.json'), dossier);
  await setOutputPermissions(output);
  console.log(`Contest dossier written to ${resolve(output, 'dossier.json')}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--serve', 2)) {
    const portText = process.env.PORT ?? '8080';
    const port = Number(portText);
    if (!/^\d+$/.test(portText) || port < 1 || port > 65535) throw new Error('PORT must be between 1 and 65535.');
    server.on('error', error => {
      console.error(`HTTP server failed: ${error.message}`);
      process.exitCode = 1;
    });
    server.listen(port, '0.0.0.0', () => console.log(`Night Index is serving at http://localhost:${port}`));
  } else {
    await packageEntry().catch(error => {
      console.error(`Dossier build failed: ${error.message}`);
      process.exitCode = 1;
    });
  }
}
