// this design was Electron Oriented
// fileHandler could be replaced with data base query logic instead


// FileHandler
//   - vaultPath: String
//   + loadpath(path: String)
//   + savepath(String, content: String)

import fs from 'node:fs/promises';
import path from 'node:path';

export class FileHandler {
  constructor(vaultPath) {
    this.vaultPath = vaultPath;
  }

  async loadpath(filePath) {
    const abs = path.isAbsolute(filePath)
      ? filePath
      : path.join(this.vaultPath, filePath);
    return fs.readFile(abs, 'utf8');
  }

  async savepath(filePath, content) {
    const abs = path.isAbsolute(filePath)
      ? filePath
      : path.join(this.vaultPath, filePath);
    await fs.mkdir(path.dirname(abs), { recursive: true });
    await fs.writeFile(abs, content, 'utf8');
  }
}
