// Lets Node run the app's rule modules directly: resolves the app's "@/..." and "@shared/..." imports
// the same way the bundler does. Node itself strips the TypeScript types.
import { existsSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const aliases = { '@/': path.join(root, 'src'), '@shared/': path.resolve(root, '../shared') };
const isFile = candidate => existsSync(candidate) && statSync(candidate).isFile();

registerHooks({
  resolve(specifier, context, nextResolve) {
    for (const [prefix, target] of Object.entries(aliases)) {
      if (!specifier.startsWith(prefix)) continue;
      const base = path.join(target, specifier.slice(prefix.length));
      const file = [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts')].find(isFile);
      if (file) return nextResolve(pathToFileURL(file).href, context);
    }
    return nextResolve(specifier, context);
  },
});
