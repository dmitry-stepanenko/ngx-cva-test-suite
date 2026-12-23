export enum TestRunnerType {
    Jasmine = 1,
    Jest = 2,
}

/** A Jest or Jasmine spy. Structural, so the published types do not depend on either runner's typings. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type CompatibleSpy = (...args: any[]) => any;
