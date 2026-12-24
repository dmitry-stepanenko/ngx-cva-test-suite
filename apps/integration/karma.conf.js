module.exports = (config) => {
    config.set({
        frameworks: ['jasmine'],
        plugins: [require('karma-jasmine'), require('karma-chrome-launcher')],
        reporters: ['progress'],
        browsers: ['ChromeHeadlessNoSandbox'],
        customLaunchers: {
            // required to run without privileges in Docker
            ChromeHeadlessNoSandbox: { base: 'ChromeHeadless', flags: ['--no-sandbox'] },
        },
    });
};
