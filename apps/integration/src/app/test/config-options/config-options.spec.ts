import { Component, HostBinding, HostListener } from '@angular/core';
import { ComponentFixture } from '@angular/core/testing';
import { ControlValueAccessor } from '@angular/forms';
import { CVATestConfig, CVATestSteps, runValueAccessorTests } from 'ngx-cva-test-suite';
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

// Its Promise resolves at once, but the setup only finishes when "done" is called.
runValueAccessorTests(
    mockConfig(RequiresSetupComponent, {
        name: 'async additionalSetup calling "done" later',
        additionalSetup: async (fixture, done) => {
            setTimeout(() => {
                fixture.componentInstance.ready = true;
                done();
            }, 20);
        },
    })
);

// Returns the assigned value: compiles only while the setup's return type stays "void".
runValueAccessorTests(
    mockConfig(RequiresSetupComponent, {
        name: 'additionalSetup returning a value that is not a Promise',
        additionalSetup: (fixture) => (fixture.componentInstance.ready = true),
    })
);

runValueAccessorTests(
    mockConfig(RequiresSetupComponent, {
        name: 'additionalSetup returning a Promise',
        additionalSetup: async (fixture) => {
            await new Promise((resolve) => setTimeout(resolve, 20));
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
@Component({ standalone: false, selector: 'lib-no-disabled-state', template: '' })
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

// A method setup: the suite calls it with the config as "this", as before.
const methodSetupConfig = {
    ...mockConfig(RequiresSetupComponent, { name: 'additionalSetup as a method using "this"' }),
    readyFlag: true,
    additionalSetup(fixture: ComponentFixture<RequiresSetupComponent>) {
        fixture.componentInstance.ready = this.readyFlag;
    },
};
runValueAccessorTests(methodSetupConfig);

// A method setup declaring "done" also gets the config as "this".
const methodSetupWithDoneConfig = {
    ...mockConfig(RequiresSetupComponent, { name: 'additionalSetup as a method using "this" and "done"' }),
    readyFlag: true,
    additionalSetup(fixture: ComponentFixture<RequiresSetupComponent>, done: () => void) {
        fixture.componentInstance.ready = this.readyFlag;
        done();
    },
};
runValueAccessorTests(methodSetupWithDoneConfig);

/** Resets to "undefined" instead of "null". */
@Component(mockMetadata(() => ResetsToUndefinedComponent))
class ResetsToUndefinedComponent extends MockValueAccessorComponent {
    writeValue(value: unknown) {
        super.writeValue(value ?? undefined);
    }
}

runValueAccessorTests(
    mockConfig(ResetsToUndefinedComponent, {
        name: 'resetCustomValue of undefined',
        resetCustomValue: { value: undefined },
    })
);

/** The host element is the control: it is focusable and reports touch on its own blur. */
@Component(mockMetadata(() => FocusableHostComponent, ''))
class FocusableHostComponent extends MockValueAccessorComponent {
    @HostBinding('class.focusable-host') readonly hostClass = true;
    @HostBinding('attr.tabindex') readonly tabindex = 0;

    @HostListener('blur')
    onHostBlur() {
        this.onTouched();
    }
}

runValueAccessorTests(
    mockConfig(FocusableHostComponent, { name: 'blur on the host element', nativeControlSelector: '.focusable-host' })
);

/** Reports touch on "focusout", which bubbles from the inner input, and ignores "blur". */
@Component(mockMetadata(() => FocusoutComponent, `<input class="native" />`))
class FocusoutComponent extends MockValueAccessorComponent {
    @HostListener('focusout')
    onFocusout() {
        this.onTouched();
    }
}

runValueAccessorTests(mockConfig(FocusoutComponent, { name: 'touch reported on focusout' }));

/** The control is an inner div, so a selector that also matches the root div must still pick it. */
@Component(mockMetadata(() => InnerDivComponent, `<div class="field" tabindex="0" (blur)="onTouched()"></div>`))
class InnerDivComponent extends MockValueAccessorComponent {}

runValueAccessorTests(
    mockConfig(InnerDivComponent, {
        name: 'selector matching the root and an inner element',
        nativeControlSelector: 'div',
    })
);

/** Reports touch on both "blur" and "focusout": the fallback must not add a second call. */
@Component(mockMetadata(() => BlurAndFocusoutComponent))
class BlurAndFocusoutComponent extends MockValueAccessorComponent {
    @HostListener('focusout')
    onFocusout() {
        this.onTouched();
    }
}

runValueAccessorTests(mockConfig(BlurAndFocusoutComponent, { name: 'touch reported on blur and focusout' }));

// Value 0 differs on every call, but without "getComponentValue" no step compares it, so the suite must pass.
runValueAccessorTests(
    mockConfig(MockValueAccessorComponent, {
        name: 'getValues() with an unstable value that no step compares',
        getComponentValue: undefined,
        getValues: () => [{ id: Math.random() }, 'b', 'c'],
    })
);

let constructions = 0;

@Component(mockMetadata(() => CountsConstructionsComponent))
class CountsConstructionsComponent extends MockValueAccessorComponent {
    constructor() {
        super();
        constructions++;
    }
}

describe('suite name', () => {
    runValueAccessorTests(mockConfig(CountsConstructionsComponent, { includeSteps: [CVATestSteps.MethodsAreDefined] }));
    const constructionsAtRegistration = constructions;

    it('comes from the class, without constructing the component', () => {
        expect(constructionsAtRegistration).toBe(0);
    });
});

/** Reads the message itself: Jest 30 has no "toThrowError", and Jasmine's "toThrow" does not match messages. */
function configError(config: CVATestConfig<MockValueAccessorComponent>): string {
    try {
        runValueAccessorTests(config);
    } catch (error) {
        return (error as Error).message;
    }
    return '';
}

describe('config validation', () => {
    it('requires "nativeControlSelector" when "supportsOnBlur" is set', () => {
        const config = mockConfig(MockValueAccessorComponent, { nativeControlSelector: undefined });
        expect(configError(config)).toMatch(/nativeControlSelector/);
    });

    it('rejects "includeSteps" together with "excludeSteps"', () => {
        const config = mockConfig(MockValueAccessorComponent, {
            includeSteps: [CVATestSteps.ValueSetExternally],
            excludeSteps: [CVATestSteps.OnBlurSupport],
        });
        expect(configError(config)).toMatch(/includeSteps/);
    });

    it('rejects a config that leaves no step to test', () => {
        const config = mockConfig(MockValueAccessorComponent, {
            includeSteps: [CVATestSteps.ValueChangedInternally],
            internalValueChangeSetter: null,
        });
        expect(configError(config)).toMatch(/No step left to test/);
    });
});
