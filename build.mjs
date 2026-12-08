// Bundles the home page's modules (and the parts of three.js they use) into one file, assets/js/home.min.js.
// One download instead of ~30 small ones discovered one after another: on a slow or distant connection that chain
// costs seconds. The sources in assets/js stay as they are; index.html loads the bundle.
//   npm run build     once
//   npm run watch     rebuild on every save while working on the sources
import * as esbuild from 'esbuild';

// the same mapping as an import map: three → the vendored copy
const vendorThree = {
  name: 'vendor-three',
  setup(b) {
    b.onResolve({ filter: /^three$/ }, () => ({ path: new URL('./assets/vendor/three/three.module.js', import.meta.url).pathname.replace(/^\/(\w:)/, '$1') }));
    b.onResolve({ filter: /^three\/addons\// }, (a) => ({
      path: new URL(`./assets/vendor/three/addons/${a.path.slice('three/addons/'.length)}`, import.meta.url).pathname.replace(/^\/(\w:)/, '$1'),
    }));
  },
};

const options = {
  entryPoints: ['assets/js/home/main.js'],
  outfile: 'assets/js/home.min.js',
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: true,
  sourcemap: 'linked', // fetched only when the developer tools are open
  legalComments: 'eof',
  plugins: [vendorThree],
  logLevel: 'info',
};

if (process.argv.includes('--watch')) await (await esbuild.context(options)).watch();
else await esbuild.build(options);
