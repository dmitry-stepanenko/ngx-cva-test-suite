const { join } = require('path');

const root = join(__dirname, '../..');

module.exports = {
    rootDir: root,
    roots: [join(root, 'apps/integration/src')],
    testEnvironment: require.resolve('jest-environment-jsdom'),
    transform: { '^.+\\.(ts|js|html)$': join(__dirname, 'node_modules/jest-preset-angular') },
    moduleFileExtensions: ['ts', 'html', 'js', 'json'],
    resolver: join(__dirname, 'resolver.js'),
    moduleNameMapper: { '^ngx-cva-test-suite$': join(root, 'dist/libs/ngx-cva-test-suite') },
    setupFilesAfterEnv: [join(__dirname, 'test-setup.ts')],
    globals: {
        'ts-jest': {
            tsconfig: join(__dirname, 'tsconfig.spec.json'),
            stringifyContentPathRegex: '\\.(html|svg)$',
            // The specs set "standalone: false", which Angular 12 does not know as a type.
            isolatedModules: true,
        },
    },
};
