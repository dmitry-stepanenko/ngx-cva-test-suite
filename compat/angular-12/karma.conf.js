const { join, relative } = require('path');
const { readFileSync } = require('fs');
const esbuild = require('esbuild');
const ts = require('typescript');

const root = join(__dirname, '../..');
const specs = join(root, 'apps/integration/src');
const bundle = join(root, 'dist/compat/angular-12/specs.js');
const { config: tsconfig } = ts.readConfigFile(join(__dirname, 'tsconfig.spec.json'), ts.sys.readFile);

const angular12 = {
    name: 'angular-12',
    setup(build) {
        // Resolves packages imported by the specs and the built library here, not in the newer root node_modules.
        build.onResolve({ filter: /^[^./]/ }, ({ path, importer, kind, pluginData }) => {
            if (pluginData === 'resolved' || importer.includes('node_modules')) {
                return undefined;
            }
            return build.resolve(path, { kind, resolveDir: __dirname, pluginData: 'resolved' });
        });
        // esbuild does not emit the decorator metadata that Angular's JIT compiler reads constructor parameters from.
        build.onLoad({ filter: /\.ts$/ }, ({ path }) => {
            const source = readFileSync(path, 'utf8')
                .replace(/templateUrl: ('.+?')/g, 'template: require($1)')
                .replace(/styleUrls: \[.+?\]/g, 'styles: []');
            const options = { ...tsconfig, fileName: path };
            return { contents: ts.transpileModule(source, options).outputText, loader: 'js' };
        });
    },
};

// Jasmine's clock installs only over the timers it found when it was loaded, so zone.js has to patch them earlier.
const loadZoneFirst = (files) => {
    files.unshift({ pattern: require.resolve('zone.js'), included: true, served: true, watched: false });
};
loadZoneFirst.$inject = ['config.files'];

module.exports = async (config) => {
    const files = ts.sys.readDirectory(specs, ['.spec.ts'], ['**/test-failure-helpers.spec.ts']);
    await esbuild.build({
        stdin: {
            contents: ['./test-setup-karma.ts', ...files].map((file) => `import ${JSON.stringify(file)};`).join('\n'),
            resolveDir: __dirname,
        },
        outfile: bundle,
        bundle: true,
        // the only builds that "ngcc" has compiled
        mainFields: ['main'],
        alias: { 'ngx-cva-test-suite': join(root, 'dist/libs/ngx-cva-test-suite') },
        loader: { '.html': 'text' },
        tsconfigRaw: {},
        sourcemap: 'inline',
        plugins: [angular12],
        logLevel: 'error',
    });
    config.set({
        basePath: root,
        files: [relative(root, bundle)],
        // each framework puts its files before the ones already added
        frameworks: ['jasmine', 'zone'],
        plugins: [
            require('karma-jasmine'),
            require('karma-chrome-launcher'),
            { 'framework:zone': ['factory', loadZoneFirst] },
        ],
        reporters: ['progress'],
        browsers: ['ChromeHeadlessNoSandbox'],
        customLaunchers: {
            // required to run without privileges in Docker
            ChromeHeadlessNoSandbox: { base: 'ChromeHeadless', flags: ['--no-sandbox'] },
        },
        singleRun: true,
    });
};
