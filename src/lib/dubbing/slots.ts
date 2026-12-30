/** Bir vaqtda ko'pi bilan `max` ta ish: ortig'i navbat kutadi. */
export function createSlots(max: number) {
  let running = 0;
  const waiting: Array<() => void> = [];
  return async function withSlot<T>(run: () => Promise<T>): Promise<T> {
    if (running < max) running++;
    else await new Promise<void>((resolve) => waiting.push(resolve));
    try {
      return await run();
    } finally {
      const next = waiting.shift();
      if (next) next(); // joy navbatdagiga o'tadi
      else running--;
    }
  };
}
