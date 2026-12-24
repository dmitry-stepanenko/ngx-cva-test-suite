import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ControlValueAccessor } from '@angular/forms';
import { CVATestConfig, CVAComponentType, CVATestSteps } from './models/test-config.models';
import { By } from '@angular/platform-browser';
import { CompatibleSpy } from './models/test-runner.models';
import { TestRunnerResolver } from './utils/test-runner-resolver';

/**
 * `ngx-cva-test-suite` provides extensive set of test cases, ensuring your custom controls behave as intended.
 *
 * @param config shared tests config.
 * See docs for the each property for details
 *
 * @usage
 * in your component's spec file:
 * ```typescript
 * import { runValueAccessorTests } from 'ngx-cva-test-suite';
 *
 * runValueAccessorTests({
 *     component: ComboboxComponent,
 *     testModuleMetadata: {
 *         declarations: [ComboboxComponent],
 *     },
 *     supportsOnBlur: true,
 *     nativeControlSelector: 'input.combobox-input',
 *     internalValueChangeSetter: (fixture, value) => {
 *         fixture.componentInstance.setValue(value, true);
 *     },
 *     getComponentValue: (fixture) => fixture.componentInstance.value,
 * });
 *
 * ```
 */
export function runValueAccessorTests<T extends ControlValueAccessor, H = T>(config: CVATestConfig<T, H>) {
    validateConfig(config);

    describe(`${tryGetName(config)} value accessor tests`, () => {
        const getValuesFn = typeof config.getValues === 'function' ? config.getValues : getValues;
        const testRunnerResolver = new TestRunnerResolver(config.testRunnerType);

        const includedSteps = resolveSteps(config);
        const requiredMethods: (keyof CVAComponentType)[] = ['registerOnChange', 'registerOnTouched', 'writeValue'];
        if (!config.disabledStateNotSupported) {
            requiredMethods.push('setDisabledState');
        }

        let componentInstance: CVAComponentType;
        let fixture: ComponentFixture<H>;

        let registerOnChangeSpy: CompatibleSpy;
        let registerOnTouchedSpy: CompatibleSpy;
        let writeValueSpy: CompatibleSpy;
        let onChangeSpy: CompatibleSpy;
        let onTouchedSpy: CompatibleSpy;
        let setDisabledStateSpy: CompatibleSpy;

        // Not "waitForAsync": with a recent zone.js it never finishes after a "fakeAsync" test failed in Jest.
        beforeEach(async () => {
            TestBed.configureTestingModule(config.testModuleMetadata);
            await TestBed.compileComponents();
        });

        beforeEach(() => {
            if (config.hostTemplate) {
                fixture = TestBed.createComponent(config.hostTemplate.hostComponent);
            } else {
                // if there's no host template specified, component will be tested directly.
                // in this case fixture will be based on actual component
                fixture = TestBed.createComponent(config.component as any);
            }
        });

        if (typeof config.additionalSetup === 'function') {
            if (config.additionalSetup.length >= 2) {
                // The runner's own "done": errors, "done.fail" and repeated calls behave as that runner defines.
                beforeEach((done) => {
                    const result: unknown = config.additionalSetup!(fixture, done);
                    if (isPromiseLike(result)) {
                        // a rejecting setup would only time out; jest-circus's "done" has no "fail", it takes the error
                        const doneFn = done as unknown as { (error: unknown): void; fail?: (error: unknown) => void };
                        result.then(undefined, (error: unknown) => {
                            // a falsy argument would count as success
                            const reason = error || new Error(`"additionalSetup" rejected with "${error}"`);
                            doneFn.fail ? doneFn.fail(reason) : doneFn(reason);
                        });
                    }
                });
            } else {
                beforeEach(() => {
                    const result: unknown = config.additionalSetup!(fixture, () => undefined);
                    // any other returned value was ignored before, so it is not handed to the runner
                    return isPromiseLike(result) ? result : undefined;
                });
            }
        }

        beforeEach(async () => {
            // defining componentInstance after "additionalSetup",
            // because "detectChanges()" should not be called before it
            fixture.detectChanges();
            await fixture.whenStable();
            componentInstance = config.hostTemplate
                ? config.hostTemplate.getTestingComponent(fixture)
                : (fixture.componentInstance as any);
            if (!componentInstance) {
                throw new Error(`Could not resolve component instance${config.hostTemplate && ' from "hostTemplate"'}`);
            }
        });

        beforeEach(() => {
            onChangeSpy = testRunnerResolver.createSpy('onChangeSpy');
            onTouchedSpy = testRunnerResolver.createSpy('onTouchedSpy');

            registerOnChangeSpy = spyOnIfDefined('registerOnChange');
            registerOnTouchedSpy = spyOnIfDefined('registerOnTouched');
            writeValueSpy = spyOnIfDefined('writeValue');
            setDisabledStateSpy = spyOnIfDefined('setDisabledState');
        });

        // A missing method is reported by "expectMethodsDefined", which names it, not by a spy that cannot be created.
        function spyOnIfDefined(method: keyof CVAComponentType): CompatibleSpy {
            return typeof componentInstance[method] === 'function'
                ? testRunnerResolver.spyOn(componentInstance, method)
                : (undefined as unknown as CompatibleSpy);
        }

        function expectMethodsDefined(): void {
            const missing = requiredMethods.filter((method) => typeof componentInstance[method] !== 'function');
            if (missing.length > 0) {
                const hint = missing.includes('setDisabledState')
                    ? ' If the component cannot be disabled, set "disabledStateNotSupported" to true.'
                    : '';
                throw new Error(
                    `The component does not implement ${missing.map((method) => `"${method}()"`).join(', ')}.${hint}`
                );
            }
        }

        function setupPlainValues() {
            expectMethodsDefined();
            componentInstance.registerOnChange(onChangeSpy);
            componentInstance.registerOnTouched(onTouchedSpy);
            componentInstance.writeValue(getValuesFn()[0]);
            fixture.detectChanges();
        }

        // Only the values a step compares: an unstable one would fail that step anyway, just less clearly.
        function expectStableValues(...indices: number[]): void {
            for (const index of indices) {
                testRunnerResolver.expectToEqualWithContext(
                    getValuesFn()[index],
                    getValuesFn()[index],
                    `"getValues()" must return equal values on every call, but value ${index} differs: ` +
                        'the suite calls it for every use, to compare against a fresh copy.'
                );
            }
        }

        function findNativeControl(selector: string): EventTarget | undefined {
            const inner: EventTarget | undefined = fixture.debugElement.query(By.css(selector))?.nativeElement;
            if (inner) {
                return inner;
            }
            // the control may be the component's host element, e.g. with tabindex and a "blur" host listener
            const root: Element = fixture.debugElement.nativeElement;
            return root.matches(selector) ? root : undefined;
        }

        function expectComponentValueToEqual(expected: any, context?: string): void {
            if (typeof config.getComponentValue === 'function') {
                try {
                    expect(config.getComponentValue(fixture)).toEqual(expected);
                } catch (error) {
                    context && console.error(context);
                    throw error;
                }
            }
        }

        if (includedSteps.has(CVATestSteps.MethodsAreDefined)) {
            it('valueAccessor methods are defined', () => {
                setupPlainValues();
                expect(componentInstance.registerOnChange).toBeDefined();
                expect(componentInstance.registerOnTouched).toBeDefined();
                expect(componentInstance.writeValue).toBeDefined();
                if (!config.disabledStateNotSupported) {
                    expect(componentInstance.setDisabledState).toBeDefined();
                }
            });
        }

        if (includedSteps.has(CVATestSteps.InitializationIsDoneProperly)) {
            it('valueAccessor initialization is done properly', () => {
                // When component is initialised, tests the amount of times each method is called
                if (typeof config.getComponentValue === 'function') {
                    expectStableValues(0);
                }
                setupPlainValues();
                expect(registerOnChangeSpy).toHaveBeenCalledTimes(1);
                expect(registerOnTouchedSpy).toHaveBeenCalledTimes(1);
                expect(writeValueSpy).toHaveBeenCalledTimes(1);
                expect(onChangeSpy).toHaveBeenCalledTimes(0);
                expect(onTouchedSpy).toHaveBeenCalledTimes(0);
                if (setDisabledStateSpy) {
                    expect(setDisabledStateSpy).toHaveBeenCalledTimes(0);
                }
                expectComponentValueToEqual(getValuesFn()[0]);
            });
        }

        if (includedSteps.has(CVATestSteps.ValueSetExternally)) {
            it('value set externally', async () => {
                // Tests how much times each method should be called
                // when value is set externally (e.g. when used in the reactive form, form will call "writeValue")
                // expecting the "writeValue" to not cause any "onChange" or "onTouched" function calls
                expectStableValues(1, 2);
                setupPlainValues();
                expect(writeValueSpy).toHaveBeenCalledTimes(1);
                expect(onChangeSpy).toHaveBeenCalledTimes(0);
                expect(onTouchedSpy).toHaveBeenCalledTimes(0);
                componentInstance.writeValue(getValuesFn()[1]);
                await waitForDelay(config);
                expectComponentValueToEqual(getValuesFn()[1]);
                expect(writeValueSpy).toHaveBeenCalledTimes(2);
                testRunnerResolver.expectToHaveBeenNthCalledWith(writeValueSpy, 2, [getValuesFn()[1]]);
                expect(onChangeSpy).toHaveBeenCalledTimes(0);
                expect(onTouchedSpy).toHaveBeenCalledTimes(0);
                componentInstance.writeValue(getValuesFn()[2]);
                await waitForDelay(config);
                expectComponentValueToEqual(getValuesFn()[2]);
                expect(writeValueSpy).toHaveBeenCalledTimes(3);
                testRunnerResolver.expectToHaveBeenNthCalledWith(writeValueSpy, 3, [getValuesFn()[2]]);
                expect(onChangeSpy).toHaveBeenCalledTimes(0);
                expect(onTouchedSpy).toHaveBeenCalledTimes(0);
            });
        }

        if (includedSteps.has(CVATestSteps.ResetHandledProperly)) {
            it("form control's reset() is handled properly", async () => {
                if (typeof config.getComponentValue === 'function') {
                    expectStableValues(0);
                }
                setupPlainValues();
                expect(writeValueSpy).toHaveBeenCalledTimes(1);
                expect(onChangeSpy).toHaveBeenCalledTimes(0);
                expect(onTouchedSpy).toHaveBeenCalledTimes(0);
                expectComponentValueToEqual(getValuesFn()[0]);
                componentInstance.writeValue(null);
                await waitForDelay(config);
                expect(writeValueSpy).toHaveBeenCalledTimes(2);
                testRunnerResolver.expectToHaveBeenNthCalledWith(writeValueSpy, 2, [null]);
                expect(onChangeSpy).toHaveBeenCalledTimes(0);
                expect(onTouchedSpy).toHaveBeenCalledTimes(0);
                const context =
                    'Component\'s value after calling "control.reset()" didn\'t meet the expectations.\n' +
                    'If component is expected to get specific value, when nullish one is applied, provide it as "resetCustomValue" in test config.';
                expectComponentValueToEqual(config.resetCustomValue ? config.resetCustomValue.value : null, context);
            });
        }

        if (includedSteps.has(CVATestSteps.SettingDisabledState)) {
            it('setting the disabled state does not trigger "onChange" or "onTouched"', async () => {
                // Tests if setting disabled state doesn't call the "onChange" or "onTouched"
                expectStableValues(1, 2);
                setupPlainValues();
                componentInstance.setDisabledState(true);
                await waitForDelay(config);
                componentInstance.writeValue(getValuesFn()[1]);
                expectComponentValueToEqual(getValuesFn()[1]);
                testRunnerResolver.expectToHaveBeenNthCalledWith(writeValueSpy, 2, [getValuesFn()[1]]);
                expect(setDisabledStateSpy).toHaveBeenCalledTimes(1);
                expect(onChangeSpy).toHaveBeenCalledTimes(0);
                expect(onTouchedSpy).toHaveBeenCalledTimes(0);
                await waitForDelay(config);
                componentInstance.setDisabledState(false);
                await waitForDelay(config);
                componentInstance.writeValue(getValuesFn()[2]);
                await waitForDelay(config);
                expectComponentValueToEqual(getValuesFn()[2]);
                testRunnerResolver.expectToHaveBeenNthCalledWith(writeValueSpy, 3, [getValuesFn()[2]]);
                expect(setDisabledStateSpy).toHaveBeenCalledTimes(2);
                expect(onChangeSpy).toHaveBeenCalledTimes(0);
                expect(onTouchedSpy).toHaveBeenCalledTimes(0);
            });
        }

        if (includedSteps.has(CVATestSteps.ValueChangedInternally)) {
            it('value changed internally', async () => {
                // Tests the approach that is used to set value in the component, when the change is internal
                // E.g. option of a select is clicked or user typed in the input.
                // When value is set, "onChange" (and "onTouched" depending on the "blur" behavior) methods are expected to be invoked
                expectStableValues(1);
                setupPlainValues();
                expect(writeValueSpy).toHaveBeenCalledTimes(1);
                expect(onChangeSpy).toHaveBeenCalledTimes(0);
                expect(onTouchedSpy).toHaveBeenCalledTimes(0);
                // "internalValueChangeSetter" may return a Promise, so await it.
                await config.internalValueChangeSetter!(fixture, getValuesFn()[1]);
                await waitForDelay(config);
                expectComponentValueToEqual(getValuesFn()[1]);
                testRunnerResolver.expectToHaveBeenNthCalledWith(onChangeSpy, 1, [getValuesFn()[1]]);
                expect(onTouchedSpy).toHaveBeenCalledTimes(config.supportsOnBlur ? 0 : 1);
            });
        }

        if (includedSteps.has(CVATestSteps.OnBlurSupport)) {
            it('should emit onTouched event, when "blur" event has been dispatched', async () => {
                setupPlainValues();
                // "validateConfig" ensures the selector is set when "supportsOnBlur" is
                const nativeControl = findNativeControl(config.nativeControlSelector!);
                if (!nativeControl) {
                    throw new Error(
                        `Could not find control by provided nativeControlSelector: "${config.nativeControlSelector}"`
                    );
                }
                expect(onTouchedSpy).toHaveBeenCalledTimes(0);
                const focusEvent = new Event('focus');
                nativeControl.dispatchEvent(focusEvent);
                expect(onTouchedSpy).toHaveBeenCalledTimes(0);

                await waitForDelay(config);

                const blurEvent = new Event('blur');
                nativeControl.dispatchEvent(blurEvent);
                if (testRunnerResolver.getCallCount(onTouchedSpy) === 0) {
                    // composite controls often listen to "focusout", which bubbles, instead of "blur"
                    nativeControl.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
                }
                expect(onTouchedSpy).toHaveBeenCalledTimes(1);
            });
        }
    });
}

/**
 * Waits in real time, because the component may emit onChange from a timer.
 * A fake clock is not used, so the suite also runs without zone.js/testing.
 */
function waitForDelay(config: CVATestConfig<any>): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, config.customDelay ?? 100));
}

function getValues(): [string, string, string] {
    return ['a', 'b', 'c'];
}

function validateConfig(config: CVATestConfig<any>) {
    if (config.supportsOnBlur && typeof config.nativeControlSelector !== 'string') {
        throw new Error('Expected "nativeControlSelector" to be defined, if "supportsOnBlur" is set to true.');
    }
    if (config.includeSteps && config.excludeSteps) {
        throw new Error('Either "includeSteps" or "excludeSteps" can be specified, not both.');
    }
    if (resolveSteps(config).size === 0) {
        throw new Error(
            'No step left to test. "ValueChangedInternally" needs "internalValueChangeSetter", ' +
                '"OnBlurSupport" needs "supportsOnBlur", and "SettingDisabledState" needs "disabledStateNotSupported" unset.'
        );
    }
}

/** Steps that register a test: included by the config, and supported by its options. */
function resolveSteps(config: CVATestConfig<any>): Set<CVATestSteps> {
    const steps = new Set<CVATestSteps>(
        config.includeSteps ?? (Object.values(CVATestSteps).filter((v) => !isNaN(v as any)) as CVATestSteps[])
    );
    config.excludeSteps?.forEach((step) => steps.delete(step));
    if (config.disabledStateNotSupported) {
        steps.delete(CVATestSteps.SettingDisabledState);
    }
    if (typeof config.internalValueChangeSetter !== 'function') {
        steps.delete(CVATestSteps.ValueChangedInternally);
    }
    if (!config.supportsOnBlur) {
        steps.delete(CVATestSteps.OnBlurSupport);
    }
    return steps;
}

// Uses the class name: constructing the component here would run its constructor outside TestBed.
function tryGetName(config: CVATestConfig<any>): string {
    if (typeof config.name === 'string') {
        return config.name;
    }
    return config.component?.name || 'Unnamed CVA';
}

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
    return typeof (value as PromiseLike<unknown> | undefined)?.then === 'function';
}
