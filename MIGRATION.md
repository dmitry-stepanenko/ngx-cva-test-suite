# Migrating to 3.0

Version 3.0 removes the Zone.js testing helpers from this suite. `runValueAccessorTests` no longer
wraps its tests in `fakeAsync`, and no longer calls `tick`, `flush` or `waitForAsync`. Tests now wait
for real results instead of driving a fake clock.

The reason is that a library of test helpers should not decide whether your project loads
`zone.js/testing`. Before 3.0, a project that did not load it failed at collection time with
`zone-testing.js is needed for the fakeAsync() test helper`, even though its own specs contained no
`fakeAsync`.

The config object is unchanged. Every property keeps its name, type and meaning.

## Breaking change 1: no `tick()` or `flush()` inside your callbacks

This is the one that affects most projects.

Your callbacks used to run inside a `fakeAsync` zone, so they could drive your component's timers
with `tick()`. They now run in a normal `async` test, and `tick()` throws
`The code should be running in the fakeAsync zone to call this function`.

Two callbacks are affected, because they are the two that run inside the tests:

-   `internalValueChangeSetter`
-   `getComponentValue`

`additionalSetup` and `hostTemplate.getTestingComponent` are not affected. They already ran outside
`fakeAsync`.

Before:

```ts
runValueAccessorTests({
    // ...
    internalValueChangeSetter: (fixture, value) => {
        fixture.componentInstance.setValue(value, true);
        tick(300);
    },
});
```

After, let the suite do the waiting:

```ts
runValueAccessorTests({
    // ...
    internalValueChangeSetter: (fixture, value) => {
        fixture.componentInstance.setValue(value, true);
    },
    // The suite waits this long after setting a value. Defaults to 100.
    customDelay: 300,
});
```

If your setter returns a Promise, you no longer need to flush it. The suite awaits the returned
value:

```ts
internalValueChangeSetter: (fixture, value) => fixture.componentInstance.setValueAsync(value),
```

## Breaking change 2: the suite's tests are now async

Each `it` the suite creates returns a Promise. A failing test now rejects instead of throwing
synchronously.

This only matters if you wrap `it` or `beforeEach` yourself, for example in a helper that checks that
a test fails. Such a helper has to await the callback:

```ts
// Before
const wrapped = function () {
    try {
        callback();
    } catch {
        /* ... */
    }
};

// After
const wrapped = async function () {
    try {
        await callback();
    } catch {
        /* ... */
    }
};
```

## Breaking change 3: waits cost real time

`customDelay` used to be free, because `tick()` moved a fake clock. It is now a real wait.

With the default of 100ms, expect about 0.9 seconds per component when tests run one after another.
The suite waits up to nine times per component, and the disabled state test alone waits four times.
Test runners that parallelise across files hide most of this.

If your component does not defer anything, a smaller `customDelay` is safe:

```ts
customDelay: 10,
```

## New: Vitest support

`TestRunnerType` has a third member, `Vitest`, and the suite detects Vitest automatically.

Vitest must run with `globals: true`:

```ts
// vitest.config.ts
export default defineConfig({
    test: { globals: true },
});
```

The suite calls `describe`, `it`, `beforeEach` and `expect` as globals. With `globals: false` those
names do not exist, and the suite fails on its first `describe`. Turning globals on also provides
`vi`, which the suite uses to create spies.

## What this does and does not promise

The suite itself no longer needs `zone.js/testing`. Whether your project still needs it depends on
your Angular version, not on this package. On Angular 12, `@angular/core/testing` registers a global
`beforeEach` that calls `resetFakeAsyncZone()`, which throws without `zone.js/testing`. That hook is
outside this library and this change cannot remove it.

## Checklist

1. Search your specs for `tick(`, `flush(` and `fakeAsync` inside `internalValueChangeSetter` and
   `getComponentValue`. Remove them and set `customDelay` instead.
2. If you wrap `it` or `beforeEach`, make the wrapper `async` and await the callback.
3. On Vitest, set `globals: true`.
4. Run your suite and check how much slower it got. Lower `customDelay` if the default is more than
   your component needs.
