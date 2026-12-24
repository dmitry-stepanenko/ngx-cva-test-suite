import { TestRunnerType } from '../models/test-runner.models';
import { TestRunnerResolver } from './test-runner-resolver';

// The resolver reads "vi" as a global, so the tests put a fake one there.
const globalRef = globalThis as any;

describe('TestRunnerResolver', () => {
    afterEach(() => {
        // A leak here would change the detected runner for every later test.
        delete process.env.VITEST;
        delete globalRef.vi;
    });

    describe('runner detection', () => {
        it('detects Jest when no Vitest marker is present', () => {
            expect(new TestRunnerResolver().testRunnerType).toBe(TestRunnerType.Jest);
        });

        it('detects Vitest from the VITEST env variable', () => {
            process.env.VITEST = 'true';
            expect(new TestRunnerResolver().testRunnerType).toBe(TestRunnerType.Vitest);
        });

        it('detects Vitest from the "vi" global', () => {
            globalRef.vi = {};
            expect(new TestRunnerResolver().testRunnerType).toBe(TestRunnerType.Vitest);
        });

        it('prefers Vitest when a setup aliases "jest" to "vi"', () => {
            // Some projects moving to Vitest set globalThis.jest = vi.
            globalRef.vi = {};
            expect(typeof jest).not.toBe('undefined');
            expect(new TestRunnerResolver().testRunnerType).toBe(TestRunnerType.Vitest);
        });

        it('honours an explicitly forced type', () => {
            expect(new TestRunnerResolver(TestRunnerType.Jasmine).testRunnerType).toBe(TestRunnerType.Jasmine);
        });
    });

    describe('Vitest spies', () => {
        it('creates spies through "vi"', () => {
            const spy = {} as any;
            globalRef.vi = { fn: () => spy };
            expect(new TestRunnerResolver(TestRunnerType.Vitest).createSpy('name')).toBe(spy);
        });

        it('spies on a method through "vi"', () => {
            const spy = {} as any;
            const target = { method: () => undefined };
            globalRef.vi = { spyOn: () => spy };
            expect(new TestRunnerResolver(TestRunnerType.Vitest).spyOn(target, 'method')).toBe(spy);
        });
    });

    describe('advanceFakeTimers', () => {
        afterEach(() => jest.useRealTimers());

        it('reports real Jest timers, so the suite waits in real time', async () => {
            expect(await new TestRunnerResolver(TestRunnerType.Jest).advanceFakeTimers(100)).toBe(false);
        });

        it('advances Jest modern fake timers', async () => {
            jest.useFakeTimers();
            const callback = jest.fn();
            setTimeout(callback, 100);
            expect(await new TestRunnerResolver(TestRunnerType.Jest).advanceFakeTimers(100)).toBe(true);
            expect(callback).toHaveBeenCalledTimes(1);
        });

        it('reports real timers when the project fakes others but not "setTimeout"', async () => {
            jest.useFakeTimers({ doNotFake: ['setTimeout'] });
            expect(await new TestRunnerResolver(TestRunnerType.Jest).advanceFakeTimers(100)).toBe(false);
        });

        it('reports real Vitest timers', async () => {
            globalRef.vi = {};
            expect(await new TestRunnerResolver(TestRunnerType.Vitest).advanceFakeTimers(100)).toBe(false);
        });

        it('advances Vitest fake timers', async () => {
            jest.useFakeTimers();
            const advanceTimersByTimeAsync = jest.fn(() => Promise.resolve());
            globalRef.vi = { advanceTimersByTimeAsync };
            expect(await new TestRunnerResolver(TestRunnerType.Vitest).advanceFakeTimers(100)).toBe(true);
            expect(advanceTimersByTimeAsync).toHaveBeenCalledWith(100);
        });
    });

    describe('expectToHaveBeenNthCalledWith', () => {
        // A Vitest mock has no "calls.argsFor", so the Jasmine branch would crash on it.
        it('uses the matcher for Vitest, not the Jasmine fallback', () => {
            const spy = jest.fn();
            spy('a');
            new TestRunnerResolver(TestRunnerType.Vitest).expectToHaveBeenNthCalledWith(spy as any, 1, ['a']);
        });

        it('still uses the matcher for Jest', () => {
            const spy = jest.fn();
            spy('a');
            new TestRunnerResolver(TestRunnerType.Jest).expectToHaveBeenNthCalledWith(spy as any, 1, ['a']);
        });

        it.each([TestRunnerType.Jest, TestRunnerType.Vitest])('rejects calls after the nth one (runner %s)', (type) => {
            const spy = jest.fn();
            spy('a');
            spy('a');
            expect(() => new TestRunnerResolver(type).expectToHaveBeenNthCalledWith(spy as any, 1, ['a'])).toThrow(
                /Expected number of calls: .*1/
            );
        });
    });
});
