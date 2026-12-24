import { ChangeDetectionStrategy, Component, OnDestroy, Type } from '@angular/core';
import { CVATestConfig, CVATestSteps, runValueAccessorTests, runZonelessValueAccessorTests } from 'ngx-cva-test-suite';
import { CounterControlComponent } from './../../controls/counter/counter.component';
import { mockConfig, mockMetadata, MockValueAccessorComponent } from '../support/mock-value-accessor';
import {
    checkCVATestStepToFail,
    EXTRA_CALL,
    MISSING_CALL,
    UNEXPECTED_CALLS,
    WRONG_CALL_ARGS,
    WRONG_VALUE,
} from './test-failure-helpers';

const counterMetadata = {
    standalone: false,
    selector: 'lib-counter',
    template: `
        <button (click)="down()" [disabled]="disabled">Down</button>
        {{ value }}
        <button (click)="up()" [disabled]="disabled">Up</button>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
};

@Component(counterMetadata)
class CounterMock1Component extends CounterControlComponent {
    writeValue(value: number) {
        this.setValue(value, true);
    }
}

@Component(counterMetadata)
class CounterMock2Component extends CounterControlComponent {
    writeValue(value: number) {
        this.onChange(value);
        this.setValue(value, false);
    }
}

@Component(counterMetadata)
class CounterMock3Component extends CounterControlComponent {
    setValue(value: number) {
        if (value) {
            super.setValue(value, true);
        }
    }
}

@Component(mockMetadata(() => IgnoresWrittenValueComponent))
class IgnoresWrittenValueComponent extends MockValueAccessorComponent {
    writeValue() {
        // the value never reaches the component
    }
}

@Component(mockMetadata(() => ChangesOnRegisterComponent))
class ChangesOnRegisterComponent extends MockValueAccessorComponent {
    registerOnChange(fn: (value: unknown) => void) {
        super.registerOnChange(fn);
        fn(this.value);
    }
}

@Component(mockMetadata(() => TouchesOnWriteComponent))
class TouchesOnWriteComponent extends MockValueAccessorComponent {
    writeValue(value: unknown) {
        super.writeValue(value);
        this.onTouched();
    }
}

// After the last check of "value set externally", but within its final wait for late calls.
const LATE_ON_CHANGE_MS = 250;

@Component(mockMetadata(() => LateChangeOnWriteComponent))
class LateChangeOnWriteComponent extends MockValueAccessorComponent {
    writeValue(value: unknown) {
        super.writeValue(value);
        setTimeout(() => this.onChange(value), LATE_ON_CHANGE_MS);
    }
}

@Component(mockMetadata(() => IntervalChangeOnWriteComponent))
class IntervalChangeOnWriteComponent extends MockValueAccessorComponent implements OnDestroy {
    private interval?: ReturnType<typeof setInterval>;

    writeValue(value: unknown) {
        super.writeValue(value);
        this.interval ??= setInterval(() => this.onChange(this.value), LATE_ON_CHANGE_MS);
    }

    ngOnDestroy() {
        clearInterval(this.interval);
    }
}

@Component(mockMetadata(() => IgnoresNullComponent))
class IgnoresNullComponent extends MockValueAccessorComponent {
    writeValue(value: unknown) {
        if (value !== null) {
            super.writeValue(value);
        }
    }
}

@Component(mockMetadata(() => ChangesOnResetComponent))
class ChangesOnResetComponent extends MockValueAccessorComponent {
    writeValue(value: unknown) {
        super.writeValue(value);
        if (value === null) {
            this.onChange(value);
        }
    }
}

@Component(mockMetadata(() => ChangesOnDisableComponent))
class ChangesOnDisableComponent extends MockValueAccessorComponent {
    setDisabledState(isDisabled: boolean) {
        super.setDisabledState(isDisabled);
        this.onChange(this.value);
    }
}

@Component(mockMetadata(() => TouchesOnDisableComponent))
class TouchesOnDisableComponent extends MockValueAccessorComponent {
    setDisabledState(isDisabled: boolean) {
        super.setDisabledState(isDisabled);
        this.onTouched();
    }
}

@Component(mockMetadata(() => IgnoresWriteWhileDisabledComponent))
class IgnoresWriteWhileDisabledComponent extends MockValueAccessorComponent {
    writeValue(value: unknown) {
        if (!this.disabled) {
            super.writeValue(value);
        }
    }
}

@Component(mockMetadata(() => SilentInternalChangeComponent))
class SilentInternalChangeComponent extends MockValueAccessorComponent {
    setValueInternally(value: unknown) {
        this.value = value;
    }
}

@Component(mockMetadata(() => StaleInternalChangeComponent))
class StaleInternalChangeComponent extends MockValueAccessorComponent {
    setValueInternally(value: unknown) {
        this.onChange(this.value);
        this.value = value;
    }
}

@Component(mockMetadata(() => RepeatedInternalChangeComponent))
class RepeatedInternalChangeComponent extends MockValueAccessorComponent {
    setValueInternally(value: unknown) {
        super.setValueInternally(value);
        this.onChange(value);
    }
}

@Component(mockMetadata(() => UnappliedInternalChangeComponent))
class UnappliedInternalChangeComponent extends MockValueAccessorComponent {
    setValueInternally(value: unknown) {
        this.onChange(value);
    }
}

@Component(mockMetadata(() => TouchesOnInternalChangeComponent))
class TouchesOnInternalChangeComponent extends MockValueAccessorComponent {
    setValueInternally(value: unknown) {
        super.setValueInternally(value);
        this.onTouched();
    }
}

@Component(mockMetadata(() => NoTouchOnBlurComponent, `<input class="native" />`))
class NoTouchOnBlurComponent extends MockValueAccessorComponent {}

@Component(
    mockMetadata(() => TouchOnFocusComponent, `<input class="native" (focus)="onTouched()" (blur)="onTouched()" />`)
)
class TouchOnFocusComponent extends MockValueAccessorComponent {}

@Component(mockMetadata(() => NoSetDisabledStateComponent))
class NoSetDisabledStateComponent extends MockValueAccessorComponent {
    constructor() {
        super();
        (this as any).setDisabledState = undefined;
    }
}

@Component(mockMetadata(() => NoRegisterOnTouchedComponent))
class NoRegisterOnTouchedComponent extends MockValueAccessorComponent {
    constructor() {
        super();
        (this as any).registerOnTouched = undefined;
    }
}

/** Sorts the array it is given in place, changing the form's own value behind its back. */
@Component(mockMetadata(() => MutatesWrittenValueComponent))
class MutatesWrittenValueComponent extends MockValueAccessorComponent {
    writeValue(value: unknown) {
        if (Array.isArray(value)) {
            value.sort();
        }
        super.writeValue(value);
    }
}

/** The runner's own "done" may also have "fail", which the config does not type. */
function asDoneCallback(done: (error?: unknown) => void) {
    return done as ((error?: unknown) => void) & { fail: (error?: unknown) => void };
}

/** A "getValues()" returning new values on every call. */
function unstableValues(): () => [string, string, string] {
    let call = 0;
    return () => {
        call++;
        return [`a${call}`, `b${call}`, `c${call}`];
    };
}

interface ExpectedFailure {
    component: Type<MockValueAccessorComponent>;
    step: CVATestSteps;
    error: RegExp;
    overrides?: Partial<CVATestConfig<MockValueAccessorComponent>>;
}

const expectedFailures: ExpectedFailure[] = [
    {
        component: NoSetDisabledStateComponent,
        step: CVATestSteps.MethodsAreDefined,
        error: /does not implement "setDisabledState\(\)"\. If the component cannot be disabled/,
    },
    {
        component: NoRegisterOnTouchedComponent,
        step: CVATestSteps.MethodsAreDefined,
        error: /does not implement "registerOnTouched\(\)"\.$/,
    },
    // other steps report the missing method the same way, instead of failing on a spy or a call
    {
        component: NoSetDisabledStateComponent,
        step: CVATestSteps.InitializationIsDoneProperly,
        error: /does not implement "setDisabledState\(\)"/,
    },
    { component: IgnoresWrittenValueComponent, step: CVATestSteps.InitializationIsDoneProperly, error: WRONG_VALUE },
    { component: ChangesOnRegisterComponent, step: CVATestSteps.InitializationIsDoneProperly, error: UNEXPECTED_CALLS },
    { component: IgnoresWrittenValueComponent, step: CVATestSteps.ValueSetExternally, error: WRONG_VALUE },
    { component: TouchesOnWriteComponent, step: CVATestSteps.ValueSetExternally, error: UNEXPECTED_CALLS },
    { component: LateChangeOnWriteComponent, step: CVATestSteps.ValueSetExternally, error: UNEXPECTED_CALLS },
    { component: IntervalChangeOnWriteComponent, step: CVATestSteps.ValueSetExternally, error: UNEXPECTED_CALLS },
    { component: IgnoresNullComponent, step: CVATestSteps.ResetHandledProperly, error: WRONG_VALUE },
    { component: ChangesOnResetComponent, step: CVATestSteps.ResetHandledProperly, error: UNEXPECTED_CALLS },
    { component: ChangesOnDisableComponent, step: CVATestSteps.SettingDisabledState, error: UNEXPECTED_CALLS },
    { component: TouchesOnDisableComponent, step: CVATestSteps.SettingDisabledState, error: UNEXPECTED_CALLS },
    { component: IgnoresWriteWhileDisabledComponent, step: CVATestSteps.SettingDisabledState, error: WRONG_VALUE },
    { component: SilentInternalChangeComponent, step: CVATestSteps.ValueChangedInternally, error: WRONG_CALL_ARGS },
    { component: StaleInternalChangeComponent, step: CVATestSteps.ValueChangedInternally, error: WRONG_CALL_ARGS },
    { component: RepeatedInternalChangeComponent, step: CVATestSteps.ValueChangedInternally, error: EXTRA_CALL },
    { component: UnappliedInternalChangeComponent, step: CVATestSteps.ValueChangedInternally, error: WRONG_VALUE },
    { component: TouchesOnInternalChangeComponent, step: CVATestSteps.ValueChangedInternally, error: UNEXPECTED_CALLS },
    {
        // without blur support, an internal change must also call "onTouched"
        component: MockValueAccessorComponent,
        step: CVATestSteps.ValueChangedInternally,
        error: MISSING_CALL,
        overrides: { name: 'MockValueAccessorComponent without blur support', supportsOnBlur: false },
    },
    { component: NoTouchOnBlurComponent, step: CVATestSteps.OnBlurSupport, error: MISSING_CALL },
    { component: TouchOnFocusComponent, step: CVATestSteps.OnBlurSupport, error: UNEXPECTED_CALLS },
    {
        component: MockValueAccessorComponent,
        step: CVATestSteps.InitializationIsDoneProperly,
        error: /async setup failed/,
        overrides: {
            name: 'MockValueAccessorComponent with a rejecting additionalSetup',
            additionalSetup: async () => {
                throw new Error('async setup failed');
            },
        },
    },
    {
        component: MockValueAccessorComponent,
        step: CVATestSteps.InitializationIsDoneProperly,
        error: /async setup declaring done failed/,
        overrides: {
            name: 'MockValueAccessorComponent with a rejecting additionalSetup that declares "done"',
            additionalSetup: async (fixture, done) => {
                await Promise.resolve();
                if (fixture) {
                    throw new Error('async setup declaring done failed');
                }
                done();
            },
        },
    },
    // jest-circus's "done" has no "fail": it takes the error itself, and a falsy one as success.
    ...[new Error('rejected without done.fail'), undefined, null, ''].map((reason) => ({
        component: MockValueAccessorComponent,
        step: CVATestSteps.InitializationIsDoneProperly,
        error: reason ? /rejected without done\.fail/ : new RegExp(`"additionalSetup" rejected with "${reason}"`),
        overrides: {
            name: `MockValueAccessorComponent with an additionalSetup rejecting with "${reason}" when done has no fail`,
            additionalSetup: (_fixture: unknown, done: () => void) => {
                delete (done as Partial<ReturnType<typeof asDoneCallback>>).fail;
                return Promise.reject(reason);
            },
        },
    })),
    {
        component: MockValueAccessorComponent,
        step: CVATestSteps.InitializationIsDoneProperly,
        error: /done called with an error/,
        overrides: {
            name: 'MockValueAccessorComponent with an additionalSetup calling done(error)',
            additionalSetup: (_fixture, done) => {
                setTimeout(() => done(new Error('done called with an error')));
            },
        },
    },
    {
        component: MockValueAccessorComponent,
        step: CVATestSteps.InitializationIsDoneProperly,
        error: /done\.fail called/,
        overrides: {
            name: 'MockValueAccessorComponent with an additionalSetup calling done.fail()',
            additionalSetup: (_fixture, done) => {
                setTimeout(() => asDoneCallback(done).fail(new Error('done.fail called')));
            },
        },
    },
    {
        component: MockValueAccessorComponent,
        step: CVATestSteps.InitializationIsDoneProperly,
        error: /^not an error object$/,
        overrides: {
            name: 'MockValueAccessorComponent with an additionalSetup calling done() with a string',
            additionalSetup: (_fixture, done) => {
                setTimeout(() => done('not an error object'));
            },
        },
    },
    {
        component: MockValueAccessorComponent,
        step: CVATestSteps.InitializationIsDoneProperly,
        error: /^\[object Object\]$/,
        overrides: {
            name: 'MockValueAccessorComponent with an additionalSetup calling done() with a plain object',
            additionalSetup: (_fixture, done) => {
                setTimeout(() => done({ code: 42 }));
            },
        },
    },
    {
        component: MockValueAccessorComponent,
        step: CVATestSteps.InitializationIsDoneProperly,
        error: /sync setup failed/,
        overrides: {
            name: 'MockValueAccessorComponent with a throwing additionalSetup',
            additionalSetup: () => {
                throw new Error('sync setup failed');
            },
        },
    },
    {
        component: MockValueAccessorComponent,
        step: CVATestSteps.InitializationIsDoneProperly,
        error: /setup failed after done/,
        overrides: {
            name: 'MockValueAccessorComponent with an additionalSetup throwing after done()',
            additionalSetup: (fixture, done) => {
                done();
                if (fixture) {
                    throw new Error('setup failed after done');
                }
            },
        },
    },
    {
        component: MutatesWrittenValueComponent,
        step: CVATestSteps.ValueSetExternally,
        error: WRONG_VALUE,
        overrides: {
            getValues: () => [
                ['b', 'a'],
                ['d', 'c'],
                ['f', 'e'],
            ],
        },
    },
    {
        component: MockValueAccessorComponent,
        step: CVATestSteps.OnBlurSupport,
        error: /Could not find control by provided nativeControlSelector: "input\.missing"/,
        overrides: { name: 'MockValueAccessorComponent with a wrong selector', nativeControlSelector: 'input.missing' },
    },
    // Each step that compares values names the first one it compares.
    ...(
        [
            [CVATestSteps.InitializationIsDoneProperly, 0],
            [CVATestSteps.ValueSetExternally, 1],
            [CVATestSteps.ResetHandledProperly, 0],
            [CVATestSteps.SettingDisabledState, 1],
            [CVATestSteps.ValueChangedInternally, 1],
        ] as const
    ).map(([step, index]) => ({
        component: MockValueAccessorComponent,
        step,
        error: new RegExp(`"getValues\\(\\)" must return equal values on every call, but value ${index} differs`),
        overrides: {
            name: 'MockValueAccessorComponent with getValues() returning new values on each call',
            getValues: unstableValues(),
        },
    })),
];

// "new Date()" follows fake time, so calls differ only after a "tick()" and the "getValues()" check misses it.
const fakeTimeFailures: ExpectedFailure[] = [
    CVATestSteps.ValueSetExternally,
    CVATestSteps.SettingDisabledState,
    CVATestSteps.ValueChangedInternally,
].map((step) => ({
    component: MockValueAccessorComponent,
    step,
    error: WRONG_VALUE,
    overrides: {
        name: 'MockValueAccessorComponent with getValues() returning new Date() objects',
        getValues: (): [string, Date, Date] => ['a', new Date(), new Date()],
    },
}));

describe('Catching issues', () => {
    // Every expected failure below uses a variant of this mock, so the mock itself must pass.
    runValueAccessorTests(mockConfig(MockValueAccessorComponent));
    runZonelessValueAccessorTests(mockConfig(MockValueAccessorComponent));

    if (typeof jasmine !== 'undefined') {
        // Expected failures can only be checked in Jest, see "checkCVATestStepToFail".
        return;
    }

    for (const runTests of [runValueAccessorTests, runZonelessValueAccessorTests]) {
        const counterOverrides = { getValues: () => [0, 1, 2] as [number, number, number] };
        for (const component of [CounterMock1Component, CounterMock2Component, CounterMock3Component]) {
            checkCVATestStepToFail(
                component,
                CVATestSteps.ValueSetExternally,
                counterOverrides,
                UNEXPECTED_CALLS,
                runTests
            );
        }
        for (const { component, step, error, overrides } of expectedFailures) {
            checkCVATestStepToFail(component, step, { ...mockConfig(component), ...overrides }, error, runTests);
        }
    }
    for (const { component, step, error, overrides } of fakeTimeFailures) {
        checkCVATestStepToFail(component, step, { ...mockConfig(component), ...overrides }, error);
    }
});
