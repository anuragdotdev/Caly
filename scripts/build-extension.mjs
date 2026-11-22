import { build } from 'vite';

for (const [name, entry] of [
  ['background', 'src/background/serviceWorker.ts'],
  ['leetcode', 'src/content/leetcode.ts'],
]) {
  await build({
    configFile: false,
    publicDir: false,
    build: {
      outDir: 'dist/assets', emptyOutDir: false, target: 'es2022',
      lib: { entry, name: `Caly${name}`, formats: ['iife'], fileName: () => `${name}.js` },
    },
  });
}
