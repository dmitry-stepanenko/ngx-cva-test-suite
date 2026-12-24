import { Component, forwardRef, Type } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { CVATestConfig } from 'ngx-cva-test-suite';

export const MOCK_TEMPLATE = `<input class="native" (blur)="onTouched()" />`;

/** Metadata for the mock and its broken variants. Each variant registers itself as the value accessor. */
export function mockMetadata(component: () => Type<unknown>, template = MOCK_TEMPLATE): Component {
    return {
        standalone: false,
        selector: 'lib-mock-value-accessor',
        template,
        providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(component), multi: true }],
    };
}

/** A correct value accessor. Broken variants extend it and override one method. */
@Component(mockMetadata(() => MockValueAccessorComponent))
export class MockValueAccessorComponent implements ControlValueAccessor {
    value: unknown = null;
    disabled = false;

    onChange: (value: unknown) => void = () => undefined;
    onTouched: () => void = () => undefined;

    registerOnChange(fn: (value: unknown) => void) {
        this.onChange = fn;
    }

    registerOnTouched(fn: () => void) {
        this.onTouched = fn;
    }

    writeValue(value: unknown) {
        this.value = value;
    }

    setDisabledState(isDisabled: boolean) {
        this.disabled = isDisabled;
    }

    /** A change made by the user, such as typing. Touch is reported on blur only. */
    setValueInternally(value: unknown): void | Promise<void> {
        this.value = value;
        this.onChange(value);
    }
}

export function mockConfig<C extends MockValueAccessorComponent>(
    component: Type<C>,
    overrides: Partial<CVATestConfig<C>> = {}
): CVATestConfig<C> {
    return {
        component,
        testModuleMetadata: { declarations: [component] },
        supportsOnBlur: true,
        nativeControlSelector: 'input.native',
        internalValueChangeSetter: (fixture, value) => fixture.componentInstance.setValueInternally(value),
        getComponentValue: (fixture) => fixture.componentInstance.value,
        ...overrides,
    };
}
