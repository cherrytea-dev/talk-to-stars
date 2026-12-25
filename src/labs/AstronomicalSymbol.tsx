const symbolSource = "https://science.nasa.gov/resource/solar-system-symbols/";

// NASA's Solar System Symbols chart. Each path is the corresponding monochrome fallback.
const symbols: Record<string, readonly [string, string]> = {
  sun: ["☉", "M12 3a9 9 0 1 0 .01 0 M12 11a1 1 0 1 0 .01 0"],
  moon: ["☽", "M8 3a9.5 9.5 0 1 1 0 18A12 12 0 0 0 8 3Z"],
  mercury: ["☿", "M7 2a5 5 0 0 0 10 0 M12 7a5 5 0 1 0 .01 0 M12 17v6 M8 20h8"],
  venus: ["♀", "M12 2a6 6 0 1 0 .01 0 M12 14v9 M8 19h8"],
  earth: ["⊕", "M12 3a9 9 0 1 0 .01 0 M12 3v18 M3 12h18"],
  mars: ["♂", "M9 10a6 6 0 1 0 .01 0 M13 11l8-8 M15 3h6v6"],
  jupiter: ["♃", "M6 4c6-3 7 4-2 11h15 M15 2v20"],
  saturn: ["♄", "M7 2v15 M3 6h9 M7 14c5-9 13-7 9 1s-1 8 3 5"],
};

const supported = new Map<string, boolean>();
function hasGlyph(glyph: string) {
  if (!supported.has(glyph)) {
    const canvas = typeof document === "undefined" ? null : document.createElement("canvas");
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return false;
    canvas.width = canvas.height = 32;
    context.font = "24px serif";
    const pixels = (char: string) => {
      context.clearRect(0, 0, 32, 32);
      context.fillText(char, 1, 25);
      return context.getImageData(0, 0, 32, 32).data;
    };
    const missing = pixels("\u{10ffff}");
    supported.set(
      glyph,
      pixels(glyph).some((value, i) => value !== missing[i]),
    );
  }
  return supported.get(glyph);
}

export function AstronomicalSymbol({ objectId, name }: { objectId: string; name: string }) {
  const entry = symbols[objectId];
  if (!entry) return null;
  const [glyph, path] = entry;
  return (
    <a
      className="astronomical-symbol"
      href={symbolSource}
      target="_blank"
      rel="noreferrer"
      aria-label={`Astronomical symbol for ${name} (NASA)`}
    >
      {hasGlyph(glyph) ? (
        <span aria-hidden="true">{glyph}</span>
      ) : (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          aria-hidden="true"
        >
          <path d={path} />
        </svg>
      )}
      Astronomical symbol
    </a>
  );
}
