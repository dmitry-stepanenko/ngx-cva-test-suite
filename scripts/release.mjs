import { releaseChangelog, releasePublish, releaseVersion } from 'nx/release';

const specifier = process.env.VERSION === 'auto' ? undefined : process.env.VERSION;
// Without an explicit version, only show the suggested one.
const dryRun = process.env.DRY_RUN === 'true' || !specifier;

const { workspaceVersion, projectsVersionData, releaseGraph } = await releaseVersion({
    dryRun,
    specifier,
    stageChanges: false,
});
if (!workspaceVersion) {
    console.log('No changes to release.');
    process.exit();
}

const results = await releasePublish({ dryRun, releaseGraph, versionData: projectsVersionData });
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
