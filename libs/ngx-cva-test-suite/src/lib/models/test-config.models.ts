import { Type } from '@angular/core';
import { ControlValueAccessor } from '@angular/forms';
import { ComponentFixture, TestModuleMetadata } from '@angular/core/testing';
import { TestRunnerType } from './test-runner.models';

export type CVAComponentType = Required<ControlValueAccessor>;

export enum CVATestSteps {
    MethodsAreDefined = 1,
    InitializationIsDoneProperly,
    ValueSetExternally,
    ResetHandledProperly,
    SettingDisabledState,
    ValueChangedInternally,
    OnBlurSupport,
}

// Not CVAComponentType: "setDisabledState()" is optional, see "disabledStateNotSupported".
export interface CVATestConfig<T extends ControlValueAccessor, H = T> {
    /**
     * All the metadata required for this test to run. Under the hood calls `TestBed.configureTestingModule` with provided config.
     * Standalone components go into `imports`, not `declarations`.
     */
    testModuleMetadata: TestModuleMetadata;
    /**
     * Is used in a root `describe` statement of the test suite.
     *
     * Should be the name of the component, that is being tested. By default will use the name of testing component.
     *
     */
    name?: string;
    /**
     * Allows to define custom wrapper template for this set of tests. Is useful if CVA cannot be tested in complete isolation.
     */
    hostTemplate?: HostTemplate<T, H>;
    /** Component, that is being tested */
    component: Type<T>;
    /**
     * Function to get the value of a component in a runtime. Is used to ensure component applies provided value correctly.
     *
     * Set to `null` if you want to skip this check.
     *
     * @example
     * ```typescript
     *  getComponentValue: (fixture) => fixture.componentInstance.getValue()
     * ```
     */
    getComponentValue: ((fixture: ComponentFixture<H>) => any) | null;
    /**
     * This is related to the ability to track blur events in order to set `updateOn: 'blur'` when used in reactive form.
     *
     * If set to true, component will be tested to not call `onTouched` event when value changed.
     * Instead of this, it will be expected to trigger this function
     * by html blur event using native control (see `nativeControlSelector` in this config).
     */
    supportsOnBlur: boolean;
    /**
     * CSS selector for the element, that should dispatch `blur` event. Required and used only if `supportsOnBlur` is set to true.
     * The suite dispatches `blur` on the matching element, and a bubbling `focusout` if `blur` does not call `onTouched`.
     * Elements inside the component are searched first. If none matches, the component's host element is used when it matches:
     * select it by a class or attribute, as by default `TestBed` renders it as a `div`.
     *
     * @example
     * ```html
     * <input class="combobox-input" />
     * ```
     * For the CVA with HTML as above the following should be provided:
     *
     * ```typescript
     * nativeControlSelector: 'input.combobox-input'
     * ```
     */
    nativeControlSelector?: string;
    /**
     * Tests the approach that is used to set value in the component, when the change is internal
     * (e.g. by clicking on an option of the select or typing in the input field).
     * When value is set, "onChange" (and "onTouched" depending on the "blur" behavior) methods are expected to be invoked
     *
     * Set to `null` if you want to skip this check.
     *
     * @example
     * ```html
     * <input (input)="onSearchChange($event.target.value)" />
     * ```
     * for html above provide:
     *
     * ```typescript
     * internalValueChangeSetter: (fixture, value) => {
     *   fixture.componentInstance.onSearchChange(value);
     * }
     * ```
     *
     * In `runValueAccessorTests` it runs inside `fakeAsync`, so it may call `tick()`. After it, the suite calls `flush()`
     * and waits `customDelay`. A returned Promise settles only through fake timers and zone microtasks,
     * not through native `async`/`await` or real I/O.
     * In `runZonelessValueAccessorTests` a returned Promise is awaited, and `tick()` is not available.
     */ // TODO: revisit this description
    internalValueChangeSetter: ((fixture: ComponentFixture<H>, value: any) => void | Promise<void>) | null;
    /**
     * Gives an ability to add any additional logic for the setup process.
     * It is called before each test, before the suite's first `fixture.detectChanges()`.
     *
     * Either declare `done` and call it when the setup is finished, or return a Promise. A setup without `done`
     * that returns nothing is treated as synchronous. `done` is the test runner's own callback,
     * or the suite's in Vitest, which has none. A setup that declares it finishes when it calls `done`.
     * A thrown error or a rejected Promise fails the test. If the Promise rejects after `done` was called, the runner decides.
     */
    additionalSetup?: (fixture: ComponentFixture<H>, done: (error?: unknown) => void) => void;
    /**
     * After setting the value, each test waits for the given amount of time before going further with checks. Defaults to 100ms.
     *
     * `runValueAccessorTests` waits with `fakeAsync`'s `tick()`, so it costs no real time.
     * `runZonelessValueAccessorTests` waits in real time, or advances the test runner's fake timers if they are installed.
     */
    customDelay?: number;
    /**
     * Customizer for plain values. By default will use ['a', 'b', 'c']
     *
     * This test suite applies up to 3 different values on the component. If strings are not supported in your component,
     * replace it with whatever is needed. It's recommended to __NOT__ use consecutive same values (like ~`[1, 1, 1]`~)
     *
     * It is called for every use, to compare against a fresh copy: this catches a component that mutates a value it was given.
     * So it must return equal, newly created values on every call: use fixed dates, not `new Date()`.
     * Values that differ on every call, such as random ids, fail with a clear error.
     *
     * @example
     * ```
     * getValues: () => [1, 2, 3]
     * // or
     * getValues: () => [true, false, true]
     * ```
     */
    getValues?: () => [any, any, any];
    /**
     * Component will be tested for correct behavior, when `FormControl`'s `reset()` method is called.
     * After simulating this call, it will check if value of the component is reset internally.
     *
     * If your component is not supposed to work with `null` as a value, specify what you're expecting to have as a value internally
     */
    resetCustomValue?: { value: any };
    /**
     * Set this to true, if component cannot be disabled.
     *
     * If set to true, `ControlValueAccessor.setDisabledState()` function will not be checked for existence and correct behavior.
     */
    disabledStateNotSupported?: boolean;
    /** Test suite will automatically detect whether it's Jest or Jasmine environment. If needed, this can be overridden */
    testRunnerType?: TestRunnerType;
    /** List of steps to be excluded from execution. Cannot be specified along with `includeSteps` */
    excludeSteps?: CVATestSteps[];
    /** List of steps to be included in execution. Cannot be specified along with `excludeSteps`*/
    includeSteps?: CVATestSteps[];
}

export interface HostTemplate<T, H> {
    /**
     * Wrapper, that hosts testing component. For example, to test `app-select-component` the following wrapper is used
     *
     * ```typescript
     * @Component({
     *   selector: 'app-test-component-wrapper',
     *   template: `
     *   <app-select label="Label Value">
     *     <app-select-item [value]="1" label="Opt 1"></app-select-item>
     *     <app-select-item [value]="2" label="Opt 2"></app-select-item>
     *     <app-select-item [value]="3" label="Opt 3"></app-select-item>
     *   </app-select>
     * `,
     * })
     * class TestWrapperComponent {}
     * ```
     */
    hostComponent: Type<any>;
    /**
     * Getter for the actual component that is being tested
     *
     * Using the hostComponent above, the following function should be used:
     * `(fixture) => fixture.debugElement.children[0].componentInstance;`
     */
    getTestingComponent: (fixture: ComponentFixture<H>) => T;
}
