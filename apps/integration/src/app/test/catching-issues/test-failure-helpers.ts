import { Type } from '@angular/core';
import { CVATestConfig, CVATestSteps, runValueAccessorTests } from 'ngx-cva-test-suite';

/** A spy that should not have been called was called. */
export const UNEXPECTED_CALLS = /Expected number of calls: 0\s+Received number of calls: [1-9]/;
/** A spy that should have been called once was not called. */
export const MISSING_CALL = /Expected number of calls: 1\s+Received number of calls: 0/;
/** A spy that should have been called once was called again. */
export const EXTRA_CALL = /Expected number of calls: 1\s+Received number of calls: 2/;
/** The component's value differs from the expected one. Anchored, so the "getValues()" error does not match. */
export const WRONG_VALUE = /^expect\(received\)\.toEqual\(/;
/** "onChange" was not called with the expected value. */
export const WRONG_CALL_ARGS = /\.toHaveBeenNthCalledWith\(/;

// Jest colours matcher messages in some terminals.
// eslint-disable-next-line no-control-regex
const ANSI_ESCAPES = /\u001b\[[0-9;]*m/g;

const getValueAccessorTestsConfig = (component: Type<any>, step: CVATestSteps): CVATestConfig<any> => ({
    component,
    testModuleMetadata: {
        declarations: [component],
    },
    supportsOnBlur: false,
    internalValueChangeSetter: null,
    getComponentValue: (fixture) => fixture.componentInstance.value,
    includeSteps: [step],
});

/**
 * Registers the suite's test for one step and passes only if that test fails with the expected error.
 * Jest only: a failed Jasmine expectation is recorded on the spec instead of thrown, so it cannot be caught here.
 */
export const checkCVATestStepToFail = (
    component: Type<any>,
    step: CVATestSteps,
    configOverrides: Partial<CVATestConfig<any>>,
    expectedError: RegExp,
    runTests: typeof runValueAccessorTests = runValueAccessorTests
): void => {
    const itRef = it;
    const beforeEachRef = beforeEach;
    const afterEachRef = afterEach;
    let registered = 0;
    let testName = '';
    // The first error of the test, from its setup hooks, its body or its teardown hooks.
    let failure: { error: unknown } | undefined;
    const record = (error: unknown) => {
        failure ??= { error };
    };
    let registrationFailure: { error: unknown } | undefined;

    describe(`${CVATestSteps[step]} expected to fail`, () => {
        // @ts-expect-error replaces the global "beforeEach" while the suite registers its hooks
        beforeEach = (hook: Hook, timeout?: number) =>
            beforeEachRef(async () => {
                if (failure) {
                    // later hooks would only fail on the broken setup
                    return;
                }
                try {
                    await runHook(hook);
                } catch (e) {
                    record(e);
                }
            }, timeout);
        // @ts-expect-error replaces the global "afterEach" while the suite registers its hooks
        afterEach = (hook: Hook, timeout?: number) =>
            afterEachRef(async () => {
                try {
                    await runHook(hook);
                } catch (e) {
                    record(e);
                }
            }, timeout);
        // @ts-expect-error replaces the global "it" while the suite registers its test
        it = (name: string, callback: () => unknown, timeout?: number) => {
            registered++;
            testName = name;
            return itRef(
                name,
                async () => {
                    if (failure) {
                        return;
                    }
                    try {
                        await callback();
                    } catch (e) {
                        record(e);
                    }
                },
                timeout
            );
        };
        try {
            runTests({ ...getValueAccessorTestsConfig(component, step), ...configOverrides });
        } catch (error) {
            // rethrown after this block, so the runner does not stay inside an unfinished describe
            registrationFailure = { error };
        } finally {
            it = itRef;
            beforeEach = beforeEachRef;
            afterEach = afterEachRef;
        }
        if (registered === 1) {
            // In this outer block, so it runs after the suite's own afterEach hooks.
            afterEachRef(() => {
                const recorded = failure;
                failure = undefined;
                if (!recorded) {
                    throw new Error(`Expected "${testName}" to fail, but it passed`);
                }
                expect(errorMessage(recorded.error)).toMatch(expectedError);
            });
        }
    });

    if (registrationFailure) {
        throw registrationFailure.error;
    }
    if (registered !== 1) {
        throw new Error(`Expected step ${CVATestSteps[step]} to register one test, but it registered ${registered}`);
    }
};

type Hook = (done?: DoneCallback) => unknown;
type DoneCallback = ((error?: unknown) => void) & { fail: (error?: unknown) => void };

function runHook(hook: Hook): Promise<unknown> {
    if (hook.length === 0) {
        return Promise.resolve(hook());
    }
    return new Promise((resolve, reject) => {
        // settles in a microtask, as in jest-circus, so an error thrown right after "done()" still fails the hook
        const done = (error?: unknown) => {
            Promise.resolve().then(() => (error ? reject(error) : resolve(undefined)));
        };
        // e.g. waitForAsync reports errors through "done.fail"
        hook(Object.assign(done, { fail: reject }));
    });
}

function errorMessage(error: unknown): string {
    const message = error instanceof Error ? error.message : String(error);
    return message.replace(ANSI_ESCAPES, '');
}
