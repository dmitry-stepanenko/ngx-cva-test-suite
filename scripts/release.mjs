import { execSync } from 'node:child_process';
import { releaseChangelog, releasePublish, releaseVersion } from 'nx/release';

const specifier = process.env.VERSION === 'auto' ? undefined : process.env.VERSION;
// Without an explicit version, only show the suggested one.
const dryRun = process.env.DRY_RUN === 'true' || !specifier;
// Also the npm tag: a prerelease must not become "latest".
const preid = specifier?.startsWith('pre') ? 'next' : undefined;

const released = execSync('git tag --points-at HEAD --list "v*"', { encoding: 'utf8' })
    .split('\n')
    // A prerelease may become stable without new commits.
    .find((tag) => tag && (preid || !tag.includes('-')));
if (specifier && released) {
    console.error(`This commit is already released as ${released}.`);
    process.exit(1);
}

const { workspaceVersion, projectsVersionData, releaseGraph } = await releaseVersion({
    dryRun,
    specifier,
    preid,
    stageChanges: false,
});
if (!workspaceVersion) {
    console.log('No changes to release.');
    process.exit();
}

const results = await releasePublish({ dryRun, releaseGraph, versionData: projectsVersionData, tag: preid });
if (Object.values(results).some(({ code }) => code !== 0)) {
    process.exit(1);
}

// Last, because it creates the git tag: a run that failed to publish can be repeated with the same version.
await releaseChangelog({
    dryRun,
    releaseGraph,
    version: workspaceVersion,
    versionData: projectsVersionData,
    gitCommit: false,
    gitTag: false,
    gitPush: false,
});
process.exit();
