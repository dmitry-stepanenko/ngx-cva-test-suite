import { Component, VERSION } from '@angular/core';
import { tick } from '@angular/core/testing';
import { CVATestSteps, runValueAccessorTests } from 'ngx-cva-test-suite';
import { mockConfig, mockMetadata, MockValueAccessorComponent } from '../support/mock-value-accessor';

// Pins how runValueAccessorTests waits. With the default "customDelay" of 100ms.

@Component(mockMetadata(() => DeferredChangeComponent))
class DeferredChangeComponent extends MockValueAccessorComponent {
    setValueAfter(value: unknown, ms: number) {
        setTimeout(() => super.setValueInternally(value), ms);
    }
}

@Component(mockMetadata(() => PromiseChangeComponent))
class PromiseChangeComponent extends MockValueAccessorComponent {
    setValueInternally(value: unknown) {
        return Promise.resolve().then(() => super.setValueInternally(value));
    }
}

@Component(mockMetadata(() => DeferredWriteComponent))
class DeferredWriteComponent extends MockValueAccessorComponent {
    writeValue(value: unknown) {
        setTimeout(() => super.writeValue(value), 50);
    }
}

@Component(mockMetadata(() => PollingComponent))
class PollingComponent extends MockValueAccessorComponent {
    writeValue(value: unknown) {
        super.writeValue(value);
        this.poll();
    }

    private poll() {
        setTimeout(() => this.poll(), 200);
    }
}

runValueAccessorTests(
    mockConfig(DeferredChangeComponent, {
        name: 'onChange deferred within customDelay',
        internalValueChangeSetter: (fixture, value) => fixture.componentInstance.setValueAfter(value, 50),
    })
);

runValueAccessorTests(
    mockConfig(DeferredChangeComponent, {
        name: 'onChange deferred beyond customDelay',
        internalValueChangeSetter: (fixture, value) => fixture.componentInstance.setValueAfter(value, 300),
    })
);

runValueAccessorTests(
    mockConfig(DeferredChangeComponent, {
        name: 'internalValueChangeSetter calling tick()',
        internalValueChangeSetter: (fixture, value) => {
            fixture.componentInstance.setValueAfter(value, 300);
            tick(300);
        },
    })
);

runValueAccessorTests(mockConfig(PromiseChangeComponent, { name: 'internalValueChangeSetter returning a Promise' }));

// Only this step waits between writing a value and reading it back.
runValueAccessorTests(
    mockConfig(DeferredWriteComponent, {
        name: 'writeValue applied after a timer within customDelay',
        includeSteps: [CVATestSteps.ValueSetExternally],
    })
);

// Exceeds the runner's default timeout if the waits cost real time.
runValueAccessorTests(mockConfig(MockValueAccessorComponent, { name: 'customDelay of 10s', customDelay: 10_000 }));

// Before Angular 19, "fakeAsync" itself fails a test that leaves a timer pending.
if (Number(VERSION.major) >= 19) {
    runValueAccessorTests(
        mockConfig(PollingComponent, {
            name: 'polling with a timer that never stops',
            // the suite calls "flush()" after "internalValueChangeSetter", which throws on such a timer
            excludeSteps: [CVATestSteps.ValueChangedInternally],
        })
    );
}
