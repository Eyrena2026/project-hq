export function runBackHandlers(handlers: readonly (() => boolean)[]): boolean {
 for (const handler of handlers) {
  if (handler()) return true;
 }
 return false;
}
