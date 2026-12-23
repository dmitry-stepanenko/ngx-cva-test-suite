const { createCjsPreset } = require('jest-preset-angular/presets');

module.exports = {
    ...createCjsPreset({ tsconfig: '<rootDir>/tsconfig.spec.json' }),
    displayName: 'integration',
    setupFilesAfterEnv: ['<rootDir>/src/test-setup.ts'],
    moduleNameMapper: { '^ngx-cva-test-suite$': '<rootDir>/../../libs/ngx-cva-test-suite/src/index.ts' },
    coverageDirectory: '../../coverage/apps/integration',
};
