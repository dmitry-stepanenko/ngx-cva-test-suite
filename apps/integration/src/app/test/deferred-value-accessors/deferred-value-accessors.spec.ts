import { ChangeDetectionStrategy, ChangeDetectorRef, Component, forwardRef } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { runValueAccessorTests } from 'ngx-cva-test-suite';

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

runValueAccessorTests({
    name: 'CVA deferring onChange with a timer',
    component: TimerDeferredComponent,
    testModuleMetadata: { declarations: [TimerDeferredComponent] },
    supportsOnBlur: false,
    internalValueChangeSetter: (fixture, value) => fixture.componentInstance.setValueInternally(value),
    getComponentValue: (fixture) => fixture.componentInstance.value,
});

runValueAccessorTests({
    name: 'CVA deferring onChange with a promise',
    component: PromiseDeferredComponent,
    testModuleMetadata: { declarations: [PromiseDeferredComponent] },
    supportsOnBlur: false,
    internalValueChangeSetter: (fixture, value) => fixture.componentInstance.setValueInternally(value),
    getComponentValue: (fixture) => fixture.componentInstance.value,
});
