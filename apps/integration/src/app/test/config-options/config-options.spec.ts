import { Component } from '@angular/core';
import { ControlValueAccessor } from '@angular/forms';
import { CVATestSteps, runValueAccessorTests } from 'ngx-cva-test-suite';
import { mockConfig, mockMetadata, MockValueAccessorComponent } from '../support/mock-value-accessor';

/** Ignores values until "additionalSetup" marks it ready, so the tests pass only if the setup ran first. */
@Component(mockMetadata(() => RequiresSetupComponent))
class RequiresSetupComponent extends MockValueAccessorComponent {
    ready = false;

    writeValue(value: unknown) {
        if (this.ready) {
            super.writeValue(value);
        }
    }
}

@Component(mockMetadata(() => NoBlurHandlerComponent, `<input class="native" />`))
class NoBlurHandlerComponent extends MockValueAccessorComponent {}

@Component(mockMetadata(() => ChangesOnDisableComponent))
class ChangesOnDisableComponent extends MockValueAccessorComponent {
    setDisabledState(isDisabled: boolean) {
        super.setDisabledState(isDisabled);
        this.onChange(this.value);
    }
}

runValueAccessorTests(
    mockConfig(RequiresSetupComponent, {
        name: 'additionalSetup without "done"',
        additionalSetup: (fixture) => {
            fixture.componentInstance.ready = true;
        },
    })
);

runValueAccessorTests(
    mockConfig(RequiresSetupComponent, {
        name: 'additionalSetup calling "done" later',
        additionalSetup: (fixture, done) => {
            setTimeout(() => {
                fixture.componentInstance.ready = true;
                done();
            }, 20);
        },
    })
);

// Would fail the blur step if it ran.
runValueAccessorTests(
    mockConfig(NoBlurHandlerComponent, { name: 'excludeSteps', excludeSteps: [CVATestSteps.OnBlurSupport] })
);

// Would fail the disabled state step if it ran.
runValueAccessorTests(
    mockConfig(ChangesOnDisableComponent, { name: 'disabledStateNotSupported', disabledStateNotSupported: true })
);

/** Implements ControlValueAccessor without the optional "setDisabledState()". */
@Component({ selector: 'lib-no-disabled-state', template: '' })
class NoDisabledStateComponent implements ControlValueAccessor {
    value: unknown = null;

    registerOnChange(): void {
        // never changes internally
    }

    registerOnTouched(): void {
        // never touched
    }

    writeValue(value: unknown): void {
        this.value = value;
    }
}

// Typed without casts: the config accepts a component that cannot be disabled.
runValueAccessorTests({
    name: 'disabledStateNotSupported without "setDisabledState()"',
    component: NoDisabledStateComponent,
    testModuleMetadata: { declarations: [NoDisabledStateComponent] },
    supportsOnBlur: false,
    internalValueChangeSetter: null,
    getComponentValue: (fixture) => fixture.componentInstance.value,
    disabledStateNotSupported: true,
});

describe('config validation', () => {
    it('requires "nativeControlSelector" when "supportsOnBlur" is set', () => {
        const config = mockConfig(MockValueAccessorComponent, { nativeControlSelector: undefined });
        expect(() => runValueAccessorTests(config)).toThrowError(/nativeControlSelector/);
    });

    it('rejects "includeSteps" together with "excludeSteps"', () => {
        const config = mockConfig(MockValueAccessorComponent, {
            includeSteps: [CVATestSteps.ValueSetExternally],
            excludeSteps: [CVATestSteps.OnBlurSupport],
        });
        expect(() => runValueAccessorTests(config)).toThrowError(/includeSteps/);
    });

    it('rejects a config that leaves no step to test', () => {
        const config = mockConfig(MockValueAccessorComponent, {
            includeSteps: [CVATestSteps.ValueChangedInternally],
            internalValueChangeSetter: null,
        });
        expect(() => runValueAccessorTests(config)).toThrowError(/No step left to test/);
    });
});
