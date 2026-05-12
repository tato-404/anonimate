import { useEffect } from "react";

export function NightMode() {
  useEffect(() => {
    const apply = () => {
      const h = new Date().getHours();
      const isNight = h >= 0 && h < 5;
      document.documentElement.classList.toggle("night-mode", isNight);
    };
    apply();
    const id = setInterval(apply, 60_000);
    return () => clearInterval(id);
  }, []);
  return null;
}
