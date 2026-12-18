import { useEffect, useState } from 'react';

/**
 * Current server time in ms (device clock + offset), re-rendering on every whole second
 * while `live` is true, and once a minute otherwise.
 */
export function useServerNow(offsetMs: number, live: boolean): number {
  const [now, setNow] = useState(() => Date.now() + offsetMs);

  useEffect(() => {
    const step = live ? 1000 : 60_000;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const next = Date.now() + offsetMs;
      setNow(next);
      // Align to the next boundary so the seconds change in step with the real clock.
      timer = setTimeout(tick, step - (next % step) + 5);
    };
    tick();
    return () => clearTimeout(timer);
  }, [offsetMs, live]);

  return now;
}
