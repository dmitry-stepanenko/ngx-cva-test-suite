const { join } = require('path');

const nodeModules = join(__dirname, 'node_modules');

/** Resolves packages imported by the specs and the built library here, not in the newer root node_modules. */
module.exports = (request, options) => {
    const isPackage = !request.startsWith('.') && !request.startsWith('/');
    const basedir = isPackage && !options.basedir.startsWith(nodeModules) ? __dirname : options.basedir;
    return options.defaultResolver(request, { ...options, basedir });
};
