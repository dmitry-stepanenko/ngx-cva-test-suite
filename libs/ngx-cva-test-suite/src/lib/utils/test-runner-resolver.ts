import { CompatibleSpy, TestRunnerType } from '../models/test-runner.models';

declare const jest: any;
declare const vi: any;
declare const process: any;

// Typed locally: projects may type-check this file with Jest's typings.
interface JasmineContextMatchers {
    withContext(context: string): { toEqual(expected: unknown): void };
}

/** Default test timeout of Jest and Vitest, which expose no getter for the configured one. */
const DEFAULT_TIMEOUT = 5000;

// Captured before any spec installs "jasmine.clock()", which replaces the global.
const setTimeoutAtLoad = typeof setTimeout === 'function' ? setTimeout : undefined;

export class TestRunnerResolver {
    readonly testRunnerType: TestRunnerType;

    constructor(forceType?: TestRunnerType) {
        this.testRunnerType = forceType ?? this.getTestRunnerType();
    }

    /**
     * @param name name of the spy. Will be used only in jasmine
     */
    createSpy(name: string): CompatibleSpy {
        switch (this.testRunnerType) {
            case TestRunnerType.Jasmine:
                return jasmine.createSpy(name);

            case TestRunnerType.Jest:
                return jest.fn();

            case TestRunnerType.Vitest:
                return vi.fn();
        }
    }

    spyOn<T, K extends keyof T = keyof T>(object: T, method: T[K] extends Function ? K : never): CompatibleSpy {
        switch (this.testRunnerType) {
            case TestRunnerType.Jasmine:
                return spyOn(object, method).and.callThrough();

            case TestRunnerType.Jest:
                return jest.spyOn(object, method);

            case TestRunnerType.Vitest:
                return vi.spyOn(object, method);
        }
    }

    /**
     * Ensure that the nth call of a mock function is its last one so far, and has specific arguments.
     *
     * Jasmine doesn't have the "toHaveBeenNthCalledWith" matcher.
     * This function replaces it for Jasmine and calls existing "toHaveBeenNthCalledWith" for Jest and Vitest.
     * @param spyFn spy to be checked
     * @param nthCall call number to be checked. Starts from 1.
     * @param params list of params nthCall should be invoked with
     * @param testRunnerType whether it's Jest or Jasmine
     */
    expectToHaveBeenNthCalledWith(spyFn: CompatibleSpy, nthCall: number, params: any[]) {
        if (this.testRunnerType === TestRunnerType.Jest || this.testRunnerType === TestRunnerType.Vitest) {
            (<any>expect(spyFn)).toHaveBeenNthCalledWith(nthCall, ...params);
            expect(spyFn).toHaveBeenCalledTimes(nthCall);
        } else {
            const nthCallArgs = (spyFn as jasmine.Spy).calls.argsFor(nthCall - 1);
            expect(spyFn).toHaveBeenCalledTimes(nthCall);
            expect(nthCallArgs).toEqual(params);
        }
    }

    /** Like "toEqual", with "context" in the failure message. */
    expectToEqualWithContext(actual: unknown, expected: unknown, context: string): void {
        // Decided by the matcher, not the runner: jest-jasmine2 defines "jasmine" but uses Jest's "expect".
        const expectation = expect(actual) as unknown as Partial<JasmineContextMatchers>;
        if (typeof expectation.withContext === 'function') {
            expectation.withContext(context).toEqual(expected);
            return;
        }
        try {
            expect(actual).toEqual(expected);
        } catch (error) {
            if (error instanceof Error) {
                error.message = `${context}\n\n${error.message}`;
            }
            throw error;
        }
    }

    getCallCount(spyFn: CompatibleSpy): number {
        return this.testRunnerType === TestRunnerType.Jasmine
            ? (spyFn as jasmine.Spy).calls.count()
            : (spyFn as unknown as { mock: { calls: unknown[] } }).mock.calls.length;
    }

    /**
     * Advances the runner's fake timers by the given time, if the project installed them.
     * @returns false when timers are real, so the caller has to wait in real time
     */
    async advanceFakeTimers(ms: number): Promise<boolean> {
        switch (this.testRunnerType) {
            case TestRunnerType.Vitest:
                if (!isSetTimeoutFaked()) {
                    return false;
                }
                await (vi.advanceTimersByTimeAsync
                    ? vi.advanceTimersByTimeAsync(ms)
                    : advanceInSteps(ms, (step) => vi.advanceTimersByTime(step)));
                return true;

            case TestRunnerType.Jest:
                if (!isSetTimeoutFaked()) {
                    return false;
                }
                await (jest.advanceTimersByTimeAsync
                    ? jest.advanceTimersByTimeAsync(ms)
                    : advanceInSteps(ms, (step) => jest.advanceTimersByTime(step)));
                return true;

            case TestRunnerType.Jasmine:
                if (setTimeout === setTimeoutAtLoad) {
                    return false;
                }
                await advanceInSteps(ms, (step) => jasmine.clock().tick(step));
                return true;
        }
    }

    getDefaultTimeout(): number {
        return this.testRunnerType === TestRunnerType.Jasmine ? jasmine.DEFAULT_TIMEOUT_INTERVAL : DEFAULT_TIMEOUT;
    }

    private getTestRunnerType(): TestRunnerType {
        // Check Vitest first. Some setups alias "jest" to "vi", so the Jest check would match too.
        if ((typeof process !== 'undefined' && process.env?.VITEST) || typeof vi !== 'undefined') {
            return TestRunnerType.Vitest;
        }
        if (typeof jasmine !== 'undefined') {
            return TestRunnerType.Jasmine;
        }
        if (typeof jest !== 'undefined') {
            return TestRunnerType.Jest;
        }

        throw new Error('Could not identify test environment. Expected to get either "vitest", "jest" or "jasmine"');
    }
}

/** Both runners use @sinonjs/fake-timers, which tags the functions it replaces. Projects may fake only some, like "Date". */
function isSetTimeoutFaked(): boolean {
    return !!(setTimeout as any).clock;
}

/** For synchronous clocks: Promise callbacks, which may set further timers, run only between the steps. */
async function advanceInSteps(ms: number, advance: (ms: number) => void): Promise<void> {
    advance(0);
    for (let time = 0; time < ms; time++) {
        await Promise.resolve();
        advance(1);
    }
}
