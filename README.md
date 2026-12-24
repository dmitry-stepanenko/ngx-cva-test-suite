# ngx-cva-test-suite

## Standardise your custom UI form components with ControlValueAccessor Test Suite

<a href="https://www.npmjs.com/ngx-cva-test-suite">
    <img src="https://img.shields.io/npm/v/ngx-cva-test-suite.svg?logo=npm&logoColor=fff&label=NPM+package&color=limegreen" alt="NPM package" />
</a>

`ngx-cva-test-suite` provides an extensive set of test cases, ensuring your custom controls behave as intended. Package is designed and tested to work properly with **Jest**, **Jasmine** and **Vitest** test runners. Vitest has one setup requirement (see [Vitest setup](#vitest-setup)). Projects that do not load `zone.js/testing` can use `runZonelessValueAccessorTests` (see [Without zone.js](#without-zonejs)).

It provides various configurations, that allows even the most non-standard components to be properly tested.

Among the main features:

- ensures the correct amount of calls for the `onChange` function _(incorrect usage may result in extra emissions of `valueChanges` of formControl)_
- ensures correct triggering of `onTouched` function _(is needed for `touched` state of the control and `updateOn: 'blur'` [strategy](https://angular.io/api/forms/AbstractControl#updateOn) to function properly)_
- ensures that no extra emissions are present when control is disabled
- checks for control to be resettable using `AbstractControl.reset()`

In the repository you can also [find few simple CVA components](apps/integration/src/app/controls), that are configured properly along with `ngx-cva-test-suite` setup for them.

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

This suite calls `describe`, `it`, `beforeEach` and `expect` as globals, the same way Jest and Jasmine provide them. With `globals: false` those names do not exist, and the suite fails on its first `describe`. Turning globals on also provides `vi`, which the suite uses to create spies.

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

See [config](#config) below for the details on each property.

```typescript
import { runValueAccessorTests } from 'ngx-cva-test-suite';
import { ComboboxComponent } from './combobox.component';

runValueAccessorTests({
    /** Component, that is being tested */
    component: ComboboxComponent,
    /**
     * All the metadata required for this test to run.
     * Under the hood calls TestBed.configureTestingModule with provided config.
     */
    testModuleMetadata: {
        declarations: [ComboboxComponent],
    },
    /** Whether component is able to track "onBlur" events separately */
    supportsOnBlur: true,
    /**
     * CSS selector for the element, that should dispatch `blur` event.
     * Required and used only if `supportsOnBlur` is set to true.
     */
    nativeControlSelector: 'input.combobox-input',
    /**
     * Tests the correctness of an approach that is used to set value in the component,
     * when the change is internal. It's optional and can be omitted by passing "null"
     */
    internalValueChangeSetter: (fixture, value) => {
        fixture.componentInstance.setValue(value, true);
    },
    /** Function to get the value of a component in a runtime. */
    getComponentValue: (fixture) => fixture.componentInstance.value,
});
```

## Using host template

This type of configuration might become handy, if your CVA component relies on projected content or specific layout to function correctly. A good example of such would be a select component, that gets its options as projected content.

```typescript
import { runValueAccessorTests } from 'ngx-cva-test-suite';
import { Component, ViewChild } from '@angular/core';

import { AppSelectComponent, AppSelectModule } from './app-select';

@Component({
    template: `
        <app-select>
            <app-select-option [value]="1">Opt 1</app-select-option>
            <app-select-option [value]="2">Opt 2</app-select-option>
            <app-select-option [value]="3">Opt 3</app-select-option>
        </app-select>
    `,
})
export class SelectWrapperComponent {
    @ViewChild(AppSelectComponent) ctrl: AppSelectComponent;
}

runValueAccessorTests<AppSelectComponent, SelectWrapperComponent>({
    // <= if host template is used, it should be marked explicitly as a type
    component: AppSelectComponent, // <= using actual AppSelectComponent as a test target
    testModuleMetadata: {
        declarations: [SelectWrapperComponent],
        imports: [AppSelectModule], // <= importing the module for app-select
    },
    hostTemplate: {
        // specify that "AppSelectComponent" should not be tested directly
        hostComponent: SelectWrapperComponent,
        // specify the way to access "AppSelectComponent" from the host template
        getTestingComponent: (fixture) => fixture.componentInstance.ctrl,
    },
    supportsOnBlur: false,
    internalValueChangeSetter: (fixture, value) => {
        // "setValue" is a function that is being called
        // when user selects any "app-select-option"
        fixture.componentInstance.ctrl.setValue(value, true);
    },
    getComponentValue: (fixture) => fixture.componentInstance.ctrl.value,
    getValues: () => [1, 2, 3], // <= setting the same values as select options in host template
});
```

## Config

### interface CVATestConfig<T extends ControlValueAccessor, H = T>

#### testModuleMetadata: TestModuleMetadata

All the metadata required for this test to run. Under the hood calls `TestBed.configureTestingModule` with provided config.
Standalone components go into `imports`, not `declarations`.

#### name?: string

Is used in a root `describe` statement of the test suite.

Should be the name of the component, that is being tested. By default will use the name of testing component.

#### hostTemplate?: HostTemplate<T, H>

Allows to define custom wrapper template for this set of tests. Is useful if CVA cannot be tested in complete isolation.

See details [below](#interface-hosttemplatet-h)

#### component: Type<T>

Component, that is being tested

#### getComponentValue: ((fixture: ComponentFixture<H>) => any) | null

Function to get the value of a component in a runtime. Is used to ensure component applies provided value correctly.
Set to `null` if you want to skip this check.

Example usage:

```typescript
// supposed your component has "getValue()" method
getComponentValue: (fixture) => fixture.componentInstance.getValue();
```

#### supportsOnBlur: boolean

This is related to the ability to track blur events in order to set `updateOn: 'blur'` when used in reactive form.

If set to true, component will be tested to not call `onTouched` event when value changed.
Instead of this, it will be expected to trigger this function
by html blur event using native control (see `nativeControlSelector` in this config).

#### nativeControlSelector?: string

CSS selector for the element, that should dispatch `blur` event. Required and used only if `supportsOnBlur` is set to true.
The suite dispatches `blur` on the element matching this selector. If that does not call `onTouched`, it also dispatches a bubbling `focusout`, which composite controls often listen to instead.

Elements inside the component are searched first. If none matches, the component's host element is used when it matches, e.g. one with `tabindex` and a `blur` host listener. Select it by a class or attribute it sets on itself: by default `TestBed` renders that element as a `div`, so its tag name may not match.

Example:

```html
<input class="combobox-input" />
```

For the CVA with HTML as above the following should be provided:

```typescript
nativeControlSelector: 'input.combobox-input';
```

#### internalValueChangeSetter: ((fixture: ComponentFixture<H>, value: any) => void | Promise<void>) | null

Tests the approach that is used to set value in the component, when the change is internal
(e.g. by clicking on an option of the select or typing in the input field).
When value is set, "onChange" (and "onTouched" depending on the "blur" behavior) methods are expected to be invoked

In `runValueAccessorTests` it runs inside `fakeAsync`, so it may call `tick()`. After it, the suite calls `flush()` and waits `customDelay`. A returned Promise settles only through fake timers and zone microtasks, not through native `async`/`await` or real I/O. In `runZonelessValueAccessorTests` a returned Promise is awaited, and `tick()` is not available.

Set to `null` if you want to skip this check.

Example:
if in your component you have something like this in html

```html
<input (input)="onSearchChange($event.target.value)" />
```

then provide here

```typescript
internalValueChangeSetter: (fixture, value) => {
    fixture.componentInstance.onSearchChange(value);
};
```

#### additionalSetup?: (fixture: ComponentFixture<H>, done: (error?: unknown) => void) => void

Gives an ability to add any additional logic for the setup process.
It is called before each test, before the suite's first `fixture.detectChanges()`.

Either declare `done` and call it when the setup is finished, or return a Promise. A setup without `done` that returns nothing is treated as synchronous. `done` is the test runner's own callback, or the suite's in Vitest, which has none. A setup that declares it finishes when it calls `done`.

A thrown error or a rejected Promise fails the test. If the Promise rejects after `done` was called, the runner decides.

#### customDelay?: number

After setting the value, each test waits for the given amount of time before going further with checks. Defaults to 100ms. `runValueAccessorTests` waits with `fakeAsync`'s `tick()`, so it costs no real time. In `runZonelessValueAccessorTests` this is a real wait (see [Without zone.js](#without-zonejs)).

#### getValues?: () => [any, any, any]

Customizer for plain values. By default will use ['a', 'b', 'c']

This test suite applies up to 3 different values on the component. If strings are not supported in your component,
replace it with whatever is needed. It's recommended to **NOT** use consecutive same values (like ~`[1, 1, 1]`~)

It is called for every use, to compare against a fresh copy: this catches a component that mutates a value it was given. So it must return equal, newly created values on every call: use fixed dates, not `new Date()`. Values that differ on every call, such as random ids, fail with a clear error.

Example:

```
getValues: () => [1, 2, 3]
// or
getValues: () => [true, false, true]
```

#### resetCustomValue?: { value: any }

Component will be tested for correct behavior, when `FormControl`'s `reset()` method is called.
After simulating this call, it will check if value of the component is reset internally.

If your component is not supposed to work with `null` as a value, specify what you're expecting to have as a value internally

#### disabledStateNotSupported?: boolean

Set this to true, if component cannot be disabled. The component then does not need to implement `setDisabledState()`.

If set to true, `ControlValueAccessor.setDisabledState()` function will not be checked for existence and correct behavior.

#### testRunnerType?: TestRunnerType

Test suite will automatically detect whether it's Vitest, Jest or Jasmine environment. If needed, this can be overridden

#### excludeSteps?: CVATestSteps[];

List of steps to be excluded from execution. Cannot be specified along with `includeSteps`

#### includeSteps?: CVATestSteps[];

List of steps to be included in execution. Cannot be specified along with `excludeSteps`

### interface HostTemplate<T, H>

#### hostComponent: Type<any>

Wrapper, that hosts testing component. For example, to test `app-select-component` the following wrapper is used

```typescript
@Component({
    selector: 'app-test-component-wrapper',
    template: `
        <app-select label="Label Value" #ctrl>
            <app-select-option [value]="1" label="Opt 1"></app-select-option>
            <app-select-option [value]="2" label="Opt 2"></app-select-option>
            <app-select-option [value]="3" label="Opt 3"></app-select-option>
        </app-select>
    `,
})
class TestWrapperComponent {
    @ViewChild('ctrl') ctrl: AppSelectComponent;
}
```

#### getTestingComponent: (fixture: ComponentFixture<H>) => T

Getter for the actual component that is being tested

Using the hostComponent above, the following function should be used:
`(fixture) => fixture.componentInstance.ctrl;`
