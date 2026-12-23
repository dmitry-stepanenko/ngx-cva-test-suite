#!/usr/bin/env bash
set -e

# Ensuring everything works as intended
npm run lint
npm run test
npm run test-karma
npm run build

# Publishing
npm run build-package
cd dist/libs/ngx-cva-test-suite/
npm pack

if [ "$1" = '--publish' ]
then
    echo "Publishing.."
    npm publish
else
    echo 'Stopped before publishing'
fi
