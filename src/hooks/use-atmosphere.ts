import { useEffect, useState } from "react";

export function useAtmosphere() {
  const [heavyEffects, setHeavy] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const cores = navigator.hardwareConcurrency ?? 8;
    setHeavy(!reduce && !coarse && cores >= 4);
  }, []);

  return { heavyEffects };
}
