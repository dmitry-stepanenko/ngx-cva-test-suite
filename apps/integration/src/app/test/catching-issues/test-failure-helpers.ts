import { Type } from '@angular/core';
import { CVATestConfig, CVATestSteps, runValueAccessorTests } from 'ngx-cva-test-suite';

/** A spy that should not have been called was called. */
export const UNEXPECTED_CALLS = /Expected number of calls: 0\s+Received number of calls: [1-9]/;
/** A spy that should have been called once was not called. */
export const MISSING_CALL = /Expected number of calls: 1\s+Received number of calls: 0/;
/** The component's value differs from the expected one. */
export const WRONG_VALUE = /\.toEqual\(/;
/** "onChange" was not called with the expected value. */
export const WRONG_CALL_ARGS = /\.toHaveBeenNthCalledWith\(/;
/** fakeAsync ended with timers the component left behind. */
export const PENDING_TIMERS = /timer\(s\) still in the queue/;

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
    let registered = 0;
    // A failing setup hook fails the test before its body runs, so the hook's error counts as the test's.
    let setupFailed = false;
    let setupError: unknown;
    // @ts-expect-error replaces the global "beforeEach" while the suite registers its hooks
    beforeEach = (hook: Hook, timeout?: number) =>
        beforeEachRef(async () => {
            if (setupFailed) {
                // later hooks would only fail on the broken setup
                return;
            }
            try {
                await runHook(hook);
            } catch (e) {
                setupFailed = true;
                setupError = e;
            }
        }, timeout);
    // @ts-expect-error replaces the global "it" while the suite registers its test
    it = (name: string, callback: () => unknown, timeout?: number) => {
        registered++;
        const expectFailure = async () => {
            let failed = setupFailed;
            let error = setupError;
            if (!failed) {
                try {
                    await callback();
                } catch (e) {
                    failed = true;
                    error = e;
                }
            }
            if (!failed) {
                throw new Error(`Expected "${name}" to fail, but it passed`);
            }
            expect(errorMessage(error)).toMatch(expectedError);
        };
        return itRef(name, expectFailure, timeout);
    };
    try {
        runTests({ ...getValueAccessorTestsConfig(component, step), ...configOverrides });
    } finally {
        it = itRef;
        beforeEach = beforeEachRef;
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
    // e.g. waitForAsync, which reports errors through "done.fail"
    return new Promise((resolve, reject) =>
        hook(Object.assign((error?: unknown) => (error ? reject(error) : resolve(undefined)), { fail: reject }))
    );
}

function errorMessage(error: unknown): string {
    const message = error instanceof Error ? error.message : String(error);
    return message.replace(ANSI_ESCAPES, '');
}
