export enum TestRunnerType {
    Jasmine = 1,
    Jest = 2,
    Vitest = 3,
}

/** A Jest or Jasmine spy. Structural, so the published types do not depend on either runner's typings. */
export type CompatibleSpy = (...args: any[]) => any;
