import { Component } from '@angular/core';
import { CVATestSteps, runZonelessValueAccessorTests } from 'ngx-cva-test-suite';
import { describe, vi } from 'vitest';
import { mockConfig, mockMetadata, MockValueAccessorComponent } from './support/mock-value-accessor';

const DEFER_MS = 20;
// Past the step's own two waits of 100ms, so only the extra wait at its end can catch the call.
const LATE_MS = 250;

/** Emits onChange from a timer, so the suite has to wait for it. */
@Component(mockMetadata(() => DeferredComponent))
class DeferredComponent extends MockValueAccessorComponent {
    override setValueInternally(value: unknown) {
        setTimeout(() => super.setValueInternally(value), DEFER_MS);
    }
}

/** Ignores written values until "additionalSetup" has finished. */
@Component(mockMetadata(() => NeedsSetupComponent))
class NeedsSetupComponent extends MockValueAccessorComponent {
    ready = false;

    override writeValue(value: unknown) {
        if (this.ready) {
            super.writeValue(value);
        }
    }
}

@Component(mockMetadata(() => LateOnChangeComponent))
class LateOnChangeComponent extends MockValueAccessorComponent {
    override writeValue(value: unknown) {
        super.writeValue(value);
        setTimeout(() => this.onChange(value), LATE_MS);
    }
}

it('runs without zone.js', () => {
    expect('Zone' in globalThis).toBe(false);
});

runZonelessValueAccessorTests(mockConfig(MockValueAccessorComponent));
runZonelessValueAccessorTests(mockConfig(DeferredComponent));

runZonelessValueAccessorTests(
    mockConfig(NeedsSetupComponent, {
        name: 'additionalSetup that calls done later',
        additionalSetup: (fixture, done) => {
            setTimeout(() => {
                fixture.componentInstance.ready = true;
                done();
            }, DEFER_MS);
        },
    })
);

runZonelessValueAccessorTests(
    mockConfig(NeedsSetupComponent, {
        name: 'additionalSetup that returns a Promise',
        additionalSetup: async (fixture) => {
            await new Promise((resolve) => setTimeout(resolve, DEFER_MS));
            fixture.componentInstance.ready = true;
        },
    })
);

describe("with Vitest's fake timers installed", () => {
    beforeEach(() => {
        // "queueMicrotask" is not faked by default, and Angular's "whenStable()" relies on it
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'queueMicrotask'] });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    runZonelessValueAccessorTests(mockConfig(DeferredComponent, { name: 'deferred onChange on fake timers' }));
});

// Each one breaks a case that passes above. Vitest passes the option on to the suite's own tests.
describe('expected failures', { fails: true }, () => {
    const includeSteps = [CVATestSteps.ValueSetExternally];

    runZonelessValueAccessorTests(mockConfig(LateOnChangeComponent, { includeSteps }));

    runZonelessValueAccessorTests(
        mockConfig(MockValueAccessorComponent, {
            name: 'additionalSetup that calls done with an error',
            includeSteps,
            additionalSetup: (_fixture, done: (error?: unknown) => void) => done(new Error('setup failed')),
        })
    );

    runZonelessValueAccessorTests(
        mockConfig(MockValueAccessorComponent, {
            name: 'additionalSetup that returns a rejected Promise',
            includeSteps,
            additionalSetup: () => Promise.reject(new Error('setup failed')),
        })
    );
});
