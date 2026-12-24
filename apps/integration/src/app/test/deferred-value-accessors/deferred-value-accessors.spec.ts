import { ChangeDetectionStrategy, ChangeDetectorRef, Component, forwardRef } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { CVATestConfig, runValueAccessorTests, runZonelessValueAccessorTests } from 'ngx-cva-test-suite';

// Shorter than the suite's default wait of 100ms.
const DEFER_MS = 50;

@Component({
    standalone: false,
    selector: 'lib-timer-deferred',
    template: `{{ value }}`,
    changeDetection: ChangeDetectionStrategy.OnPush,
    providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => TimerDeferredComponent), multi: true }],
})
class TimerDeferredComponent implements ControlValueAccessor {
    disabled = false;
    value: string | null = null;

    private onTouched: () => void;
    private onChange: (value: string | null) => void;

    constructor(private _cdr: ChangeDetectorRef) {}

    registerOnChange(fn: (value: string | null) => void) {
        this.onChange = fn;
    }

    registerOnTouched(fn: () => void) {
        this.onTouched = fn;
    }

    setDisabledState(isDisabled: boolean) {
        this.disabled = isDisabled;
    }

    writeValue(value: string | null) {
        this.value = value;
        this._cdr.markForCheck();
    }

    /** Emits onChange from a real timer. This is the case "customDelay" exists for. */
    setValueInternally(value: string | null) {
        setTimeout(() => {
            this.value = value;
            this._cdr.markForCheck();
            this.onChange(value);
            this.onTouched();
        }, DEFER_MS);
    }
}

@Component({
    standalone: false,
    selector: 'lib-promise-deferred',
    template: `{{ value }}`,
    changeDetection: ChangeDetectionStrategy.OnPush,
    providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => PromiseDeferredComponent), multi: true }],
})
class PromiseDeferredComponent implements ControlValueAccessor {
    disabled = false;
    value: string | null = null;

    private onTouched: () => void;
    private onChange: (value: string | null) => void;

    constructor(private _cdr: ChangeDetectorRef) {}

    registerOnChange(fn: (value: string | null) => void) {
        this.onChange = fn;
    }

    registerOnTouched(fn: () => void) {
        this.onTouched = fn;
    }

    setDisabledState(isDisabled: boolean) {
        this.disabled = isDisabled;
    }

    writeValue(value: string | null) {
        this.value = value;
        this._cdr.markForCheck();
    }

    /** Emits onChange from a promise chain, not a timer. */
    setValueInternally(value: string | null) {
        return Promise.resolve().then(() => {
            this.value = value;
            this._cdr.markForCheck();
            this.onChange(value);
            this.onTouched();
        });
    }
}

const timerDeferredConfig: CVATestConfig<TimerDeferredComponent> = {
    name: 'CVA deferring onChange with a timer',
    component: TimerDeferredComponent,
    testModuleMetadata: { declarations: [TimerDeferredComponent] },
    supportsOnBlur: false,
    internalValueChangeSetter: (fixture, value) => fixture.componentInstance.setValueInternally(value),
    getComponentValue: (fixture) => fixture.componentInstance.value,
};

const promiseDeferredConfig: CVATestConfig<PromiseDeferredComponent> = {
    name: 'CVA deferring onChange with a promise',
    component: PromiseDeferredComponent,
    testModuleMetadata: { declarations: [PromiseDeferredComponent] },
    supportsOnBlur: false,
    internalValueChangeSetter: (fixture, value) => fixture.componentInstance.setValueInternally(value),
    getComponentValue: (fixture) => fixture.componentInstance.value,
};

[runValueAccessorTests, runZonelessValueAccessorTests].forEach((runTests) => {
    runTests(timerDeferredConfig);
    runTests(promiseDeferredConfig);
});

// The zoneless suite must advance the runner's fake clock: its own setTimeout would never fire.
describe("with the runner's fake timers installed", () => {
    beforeEach(() => {
        if (typeof jest !== 'undefined') {
            jest.useFakeTimers();
        } else {
            jasmine.clock().install();
        }
    });

    afterEach(() => {
        if (typeof jest !== 'undefined') {
            jest.useRealTimers();
        } else {
            jasmine.clock().uninstall();
        }
    });

    runZonelessValueAccessorTests({ ...timerDeferredConfig, name: `${timerDeferredConfig.name}, on fake timers` });
});
