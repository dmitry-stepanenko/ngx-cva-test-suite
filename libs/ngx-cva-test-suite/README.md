# ngx-cva-test-suite

## Standardise your custom UI form components with ControlValueAccessor Test Suite

`ngx-cva-test-suite` provides an extensive set of test cases, ensuring your custom controls behave as intended. Package is designed and tested to work properly with **Jest**, **Jasmine** and **Vitest** test runners. Vitest has one setup requirement (see [Vitest setup](#vitest-setup)). Projects that do not load `zone.js/testing` can use `runZonelessValueAccessorTests` (see [Without zone.js](#without-zonejs)).

It provides various configurations, that allows even the most non-standard components to be properly tested.

Among the main features:

- ensures the correct amount of calls for the `onChange` function _(incorrect usage may result in extra emissions of `valueChanges` of formControl)_
- ensures correct triggering of `onTouched` function _(is needed for `touched` state of the control and `updateOn: 'blur'` [strategy](https://angular.io/api/forms/AbstractControl#updateOn) to function properly)_
- ensures that no extra emissions are present when control is disabled
- checks for control to be resettable using `AbstractControl.reset()`

In the repository you can also [find few simple CVA components](https://github.com/dmitry-stepanenko/ngx-cva-test-suite/tree/master/apps/integration/src/app/controls), that are configured properly along with `ngx-cva-test-suite` setup for them.

## Installation

```
npm i ngx-cva-test-suite --save-dev
```

## Vitest setup

Run Vitest with `globals: true` (Angular's own Vitest builder already does):

```ts
// vitest.config.ts
export default defineConfig({
    test: { globals: true },
});
```

This suite calls `describe`, `it`, `beforeEach` and `expect` as globals. With `globals: false` those names do not exist, and the suite fails on its first `describe`.

`runValueAccessorTests` needs `fakeAsync`, which Vitest does not support by itself. This includes Angular's own Vitest builder (`@angular/build:unit-test`), where it fails with `Expected to be running in 'ProxyZone', but it was not found`. There are two options:

- Use `runZonelessValueAccessorTests` (see [Without zone.js](#without-zonejs)).
- Import `@analogjs/vitest-angular/setup-zone` in a Vitest setup file, which adds `fakeAsync` support. With Angular's builder, the build's `polyfills` must also contain `zone.js` and `zone.js/testing`.

## Without zone.js

`runValueAccessorTests` runs its tests in `fakeAsync`, which needs `zone.js/testing`. If your project does not load it, for example a zoneless app, use `runZonelessValueAccessorTests`. It takes the same config:

```typescript
import { runZonelessValueAccessorTests } from 'ngx-cva-test-suite';

runZonelessValueAccessorTests({
    component: ComboboxComponent,
    // ...the same config as for runValueAccessorTests
});
```

The tests are the same. What changes is how they wait:

- `customDelay` is waited in real time. No fake clock flushes pending timers, so `customDelay` must cover any delay before your component calls `onChange`, such as a `debounceTime`.
- If the test runner's fake timers are installed (`vi.useFakeTimers()`, Jest's modern fake timers or `jasmine.clock().install()`), the suite advances them instead of waiting, also while a returned Promise is pending. It does not do so for `additionalSetup` that uses `done` in Jest or Jasmine: return a Promise there.
- Callbacks must not call `tick()` or `flush()`. If `internalValueChangeSetter` starts async work, return its Promise and the suite awaits it.
- Tests that expect no `onChange` wait one more `customDelay` at the end, and fail if a late call arrives. Calls later than that are not caught.
- If `customDelay` is over 500ms, each test gets a timeout of 5 seconds (in Jasmine, your configured timeout) plus five times `customDelay`. Otherwise your project's own timeout applies.

With the default `customDelay` of 100ms, the waits add up to about 1.2 seconds per component. If your component does not defer anything, a smaller `customDelay` is safe.

Whether your project can drop `zone.js/testing` also depends on your Angular version. On Angular 12, `TestBed` itself calls `resetFakeAsyncZone()` in a global `beforeEach`, which needs it.

## Simple Usage

```typescript
import { runValueAccessorTests } from 'ngx-cva-test-suite';

runValueAccessorTests({
    component: ComboboxComponent,
    testModuleMetadata: {
        declarations: [ComboboxComponent],
    },
    supportsOnBlur: true,
    nativeControlSelector: 'input.combobox-input',
    internalValueChangeSetter: (fixture, value) => {
        fixture.componentInstance.setValue(value, true);
    },
    getComponentValue: (fixture) => fixture.componentInstance.value,
});
```

Full details can be found on [GitHub repo's README](https://github.com/dmitry-stepanenko/ngx-cva-test-suite#readme)
