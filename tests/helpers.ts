import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export function loadFixture(name: string): Document {
  const html = readFileSync(resolve(process.cwd(), 'tests/fixtures', name), 'latin1');
  return new DOMParser().parseFromString(html, 'text/html');
}
