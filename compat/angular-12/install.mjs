import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

// Skips an up-to-date install: "npm ci" always starts from scratch, even right after CI restored node_modules from cache.
const marker = 'node_modules/.installed-from';
const manifests = ['package.json', 'package-lock.json'].map((file) => readFileSync(file, 'utf8')).join('');

// "npm ci" deletes the marker first, so a failed install is never taken for a finished one.
if (!existsSync(marker) || readFileSync(marker, 'utf8') !== manifests) {
    execSync('npm ci', { stdio: 'inherit' });
    writeFileSync(marker, manifests);
}
