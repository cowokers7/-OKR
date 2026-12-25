import { gunzipSync } from 'node:zlib';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

for (const path of ['src/main.jsx', 'src/style.css']) {
  const archive = `${path}.gz`;
  if (!existsSync(path) && existsSync(archive)) {
    writeFileSync(path, gunzipSync(readFileSync(archive)));
  }
}
