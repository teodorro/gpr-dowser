// Minimal typings for the parts of jsfive we use (the package ships none)
declare module 'jsfive' {
  export class Group {
    readonly keys: string[];
    readonly attrs: Record<string, unknown>;
    get(path: string): Group | Dataset | null;
  }

  export class File extends Group {
    constructor(buffer: ArrayBuffer, filename?: string);
  }

  export class Dataset {
    readonly shape: number[];
    readonly dtype: unknown;
    /** Flat, row-major. */
    readonly value: ArrayLike<number>;
  }
}
