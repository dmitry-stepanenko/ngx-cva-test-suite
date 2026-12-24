import { runValueAccessorTests, runZonelessValueAccessorTests } from 'ngx-cva-test-suite';
import { ComboboxComponent } from './combobox.component';

[runValueAccessorTests, runZonelessValueAccessorTests].forEach((runTests) => {
    runTests({
        component: ComboboxComponent,
        testModuleMetadata: {
            declarations: [ComboboxComponent],
        },
        supportsOnBlur: true,
        nativeControlSelector: 'input.combobox-input',
        internalValueChangeSetter: (fixture, value) => {
            fixture.componentInstance.setValue(value, true);
        },
        getComponentValue: (fixture) => fixture.componentInstance.value,
    });
});
