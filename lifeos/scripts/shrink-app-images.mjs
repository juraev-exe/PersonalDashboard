// The habit pictures are 32 MB because each is far larger than it is ever shown.
// Makes them small in the files that go into the Android and Windows apps.
import sharp from 'sharp';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist-app', 'images', 'icons');
for (const name of (await readdir(dir)).filter((n) => n.endsWith('.png'))) {
  const file = path.join(dir, name);
  await writeFile(file, await sharp(await readFile(file)).resize(96, 96, { fit: 'inside' }).png({ palette: true }).toBuffer());
}
