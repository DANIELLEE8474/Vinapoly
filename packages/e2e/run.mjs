// Runs the Playwright CLI with its browsers kept inside the repo (.local/ms-playwright, gitignored),
// so nothing lands in the user profile. Usage: node run.mjs test | node run.mjs install chromium
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const env = { ...process.env };
env.PLAYWRIGHT_BROWSERS_PATH ??= path.join(repoRoot, '.local', 'ms-playwright');

const cli = createRequire(import.meta.url).resolve('@playwright/test/cli');
const r = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], { stdio: 'inherit', env });
process.exit(r.status ?? 1);
