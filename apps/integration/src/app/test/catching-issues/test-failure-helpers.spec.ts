import { CVATestSteps } from 'ngx-cva-test-suite';
import { mockConfig, MockValueAccessorComponent } from '../support/mock-value-accessor';
import { checkCVATestStepToFail, UNEXPECTED_CALLS } from './test-failure-helpers';

describe('checkCVATestStepToFail', () => {
    // Assertions register through the original "it", so a leaked replacement cannot intercept and invert them.
    const originalIt = it;
    const originalBeforeEach = beforeEach;
    const originalAfterEach = afterEach;

    let itDuringZeroTests: unknown;
    let beforeEachDuringZeroTests: unknown;
    let afterEachDuringZeroTests: unknown;
    let zeroTestsError: unknown;
    try {
        checkCVATestStepToFail(
            MockValueAccessorComponent,
            CVATestSteps.ValueSetExternally,
            mockConfig(MockValueAccessorComponent),
            UNEXPECTED_CALLS,
            // registers nothing: the suite itself cannot, Jest rejects its hooks in a describe without tests
            () => {
                itDuringZeroTests = it;
                beforeEachDuringZeroTests = beforeEach;
                afterEachDuringZeroTests = afterEach;
            }
        );
    } catch (error) {
        zeroTestsError = error;
    }
    const itAfterZeroTests = it;
    const beforeEachAfterZeroTests = beforeEach;
    const afterEachAfterZeroTests = afterEach;

    let itDuringRegistrationError: unknown;
    let beforeEachDuringRegistrationError: unknown;
    let afterEachDuringRegistrationError: unknown;
    let registrationError: unknown;
    try {
        checkCVATestStepToFail(
            MockValueAccessorComponent,
            CVATestSteps.ValueSetExternally,
            mockConfig(MockValueAccessorComponent),
            UNEXPECTED_CALLS,
            () => {
                itDuringRegistrationError = it;
                beforeEachDuringRegistrationError = beforeEach;
                afterEachDuringRegistrationError = afterEach;
                throw new Error('registration failed');
            }
        );
    } catch (error) {
        registrationError = error;
    }
    const itAfterRegistrationError = it;
    const beforeEachAfterRegistrationError = beforeEach;
    const afterEachAfterRegistrationError = afterEach;

    // Keeps a leak from reaching other specs, which share the global in Karma.
    it = originalIt;
    beforeEach = originalBeforeEach;
    afterEach = originalAfterEach;

    originalIt('reports a step that registers no test, and restores the globals', () => {
        expect(itDuringZeroTests).not.toBe(originalIt);
        expect(String(zeroTestsError)).toMatch(/to register one test, but it registered 0/);
        expect(itAfterZeroTests).toBe(originalIt);
        expect(beforeEachDuringZeroTests).not.toBe(originalBeforeEach);
        expect(beforeEachAfterZeroTests).toBe(originalBeforeEach);
        expect(afterEachDuringZeroTests).not.toBe(originalAfterEach);
        expect(afterEachAfterZeroTests).toBe(originalAfterEach);
    });

    originalIt('restores the globals when registering the test throws', () => {
        expect(itDuringRegistrationError).not.toBe(originalIt);
        expect(String(registrationError)).toMatch(/registration failed/);
        expect(itAfterRegistrationError).toBe(originalIt);
        expect(beforeEachDuringRegistrationError).not.toBe(originalBeforeEach);
        expect(beforeEachAfterRegistrationError).toBe(originalBeforeEach);
        expect(afterEachDuringRegistrationError).not.toBe(originalAfterEach);
        expect(afterEachAfterRegistrationError).toBe(originalAfterEach);
    });
});
