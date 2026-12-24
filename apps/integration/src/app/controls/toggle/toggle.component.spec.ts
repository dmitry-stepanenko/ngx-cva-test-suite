import { FormsModule } from '@angular/forms';
import { runValueAccessorTests, runZonelessValueAccessorTests } from 'ngx-cva-test-suite';
import { ToggleComponent } from './toggle.component';

[runValueAccessorTests, runZonelessValueAccessorTests].forEach((runTests) => {
    runTests({
        component: ToggleComponent,
        testModuleMetadata: {
            declarations: [ToggleComponent],
            imports: [FormsModule],
        },
        supportsOnBlur: true,
        nativeControlSelector: 'input.toggle__input',
        internalValueChangeSetter: (fixture, value) => {
            fixture.componentInstance.setValue(value, true);
        },
        getComponentValue: (fixture) => fixture.componentInstance.value,
        getValues: () => [true, false, true],
        resetCustomValue: { value: false },
    });
});
