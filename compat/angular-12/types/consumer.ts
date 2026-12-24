import { ComponentFixture } from '@angular/core/testing';
import { DefaultValueAccessor } from '@angular/forms';
import { CVATestConfig, CVATestSteps, HostTemplate, runValueAccessorTests, TestRunnerType } from 'ngx-cva-test-suite';

const config: CVATestConfig<DefaultValueAccessor> = {
    component: DefaultValueAccessor,
    testModuleMetadata: { declarations: [DefaultValueAccessor] },
    supportsOnBlur: true,
    nativeControlSelector: 'input',
    internalValueChangeSetter: (fixture: ComponentFixture<DefaultValueAccessor>, value) =>
        fixture.componentInstance.onChange(value),
    getComponentValue: null,
    additionalSetup: (_fixture, done) => done(),
    includeSteps: [CVATestSteps.ValueSetExternally],
    testRunnerType: TestRunnerType.Jest,
};
runValueAccessorTests(config);
export type Host = HostTemplate<DefaultValueAccessor, unknown>;
