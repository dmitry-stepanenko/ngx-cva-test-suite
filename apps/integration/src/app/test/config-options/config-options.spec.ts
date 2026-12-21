import { Component } from '@angular/core';
import { ComponentFixture } from '@angular/core/testing';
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

// A method setup: the suite calls it with the config as "this", as before.
const methodSetupConfig = {
    ...mockConfig(RequiresSetupComponent, { name: 'additionalSetup as a method using "this"' }),
    readyFlag: true,
    additionalSetup(fixture: ComponentFixture<RequiresSetupComponent>) {
        fixture.componentInstance.ready = this.readyFlag;
    },
};
runValueAccessorTests(methodSetupConfig);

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
