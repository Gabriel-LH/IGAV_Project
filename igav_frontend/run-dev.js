/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('fs');
const real = fs.realpathSync(process.cwd());
if (process.cwd() !== real) {
  process.chdir(real);
}
process.argv = [process.argv[0], require.resolve('next/dist/bin/next'), ...process.argv.slice(2)];
require('next/dist/bin/next');
