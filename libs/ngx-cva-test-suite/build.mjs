import { execFileSync } from 'node:child_process';
import { cpSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const root = import.meta.dirname;
const dist = resolve(root, '../../dist/libs/ngx-cva-test-suite');
const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');

rmSync(dist, { recursive: true, force: true });

for (const project of ['tsconfig.lib.json', 'tsconfig.lib.cjs.json']) {
    execFileSync(process.execPath, [tsc, '-p', join(root, project)], { stdio: 'inherit' });
}
for (const file of ['package.json', 'README.md']) {
    cpSync(join(root, file), join(dist, file));
}
cpSync(resolve(root, '../../LICENSE'), join(dist, 'LICENSE'));
