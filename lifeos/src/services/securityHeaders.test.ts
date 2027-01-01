import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const config = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const headers: { key: string; value: string }[] = config('vercel.json').headers[0].headers;
const policy = headers.find((h) => h.key === 'Content-Security-Policy')!.value;
const connect = policy.split('; ').find((rule) => rule.startsWith('connect-src'))!;

it('sends the same headers from both deploy folders', () => {
  expect(config('../vercel.json').headers).toEqual(config('vercel.json').headers);
});

it('lets the app reach every service it loads data from', () => {
  // Links people click are not loaded by the app, so only files that fetch count.
  const used = ['src/services', 'src/stores'].flatMap((dir) =>
    readdirSync(dir)
      .filter((f) => f.endsWith('.ts') && !f.includes('.test.'))
      .map((f) => readFileSync(join(dir, f), 'utf8'))
      .filter((code) => /fetch\w*\(/.test(code))
      .flatMap((code) => [...code.matchAll(/['"`](https:\/\/[a-z0-9.-]+)/g)].map((m) => m[1]))
  );
  expect(used.length).toBeGreaterThan(5);
  expect(used.filter((address) => !connect.includes(address))).toEqual([]);
});

it('has no script inside the page, because the headers would block it', () => {
  const page = readFileSync('index.html', 'utf8');
  expect(page.match(/<script(?![^>]*\bsrc=)[^>]*>/g)).toBeNull();
  expect(policy).toContain("script-src 'self';");
});
