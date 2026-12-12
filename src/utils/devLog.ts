export function logDevWarning(scope: string, error: unknown): void {
  if (__DEV__) {
    console.warn(`[LeafLog:${scope}]`, error);
  }
}
