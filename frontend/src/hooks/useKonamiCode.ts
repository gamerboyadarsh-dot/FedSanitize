import { useEffect, useState } from "react";
import { playOverdriveSound } from "../utils/soundEffects";

const KONAMI_SEQUENCE = [
  "ArrowUp",
  "ArrowUp",
  "ArrowDown",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowLeft",
  "ArrowRight",
  "b",
  "a",
];

export function useKonamiCode(onTrigger?: () => void) {
  const [isOverdrive, setIsOverdrive] = useState(false);

  useEffect(() => {
    let index = 0;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing inside input / textarea
      const tag = (document.activeElement?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea") return;

      const expectedKey = KONAMI_SEQUENCE[index];
      if (e.key.toLowerCase() === expectedKey.toLowerCase()) {
        index++;
        if (index === KONAMI_SEQUENCE.length) {
          index = 0;
          setIsOverdrive(true);
          playOverdriveSound();
          if (onTrigger) onTrigger();

          // Reset overdrive after 12 seconds
          setTimeout(() => {
            setIsOverdrive(false);
          }, 12000);
        }
      } else {
        index = 0;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onTrigger]);

  return { isOverdrive, setIsOverdrive };
}
