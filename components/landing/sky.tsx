/**
 * The night sky behind the hero and final CTA: a glowing vortex, stars and a moon.
 * Stars are placed with the prototype's seeded generator, on the server, so the
 * layout is identical on every load and ships no JavaScript.
 */

/** Render once per page; the vortex in each <Sky> points at this symbol. */
export function VortexDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <defs>
        <symbol id="vortex" viewBox="0 0 1000 900">
          <defs>
            <radialGradient id="vortex-hole" cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor="#020A05" />
              <stop offset=".55" stopColor="#03110A" stopOpacity=".9" />
              <stop offset="1" stopColor="#03110A" stopOpacity="0" />
            </radialGradient>
            <filter id="vortex-soft" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="7" />
            </filter>
            <filter id="vortex-softer" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="18" />
            </filter>
          </defs>
          <g transform="translate(560 430) rotate(-28)" fill="none">
            <ellipse rx="470" ry="330" stroke="#1E7A3F" strokeOpacity=".55" strokeWidth="70" filter="url(#vortex-softer)" />
            <ellipse rx="400" ry="280" stroke="#2FB35B" strokeOpacity=".5" strokeWidth="40" filter="url(#vortex-soft)" />
            <ellipse rx="340" ry="238" stroke="#7BEA98" strokeOpacity=".45" strokeWidth="10" filter="url(#vortex-soft)" />
            <ellipse rx="300" ry="208" stroke="#B9F7C6" strokeOpacity=".35" strokeWidth="2" />
            <ellipse rx="262" ry="182" stroke="#5FD982" strokeOpacity=".5" strokeWidth="22" filter="url(#vortex-soft)" />
            <ellipse rx="215" ry="150" stroke="#C9FAD2" strokeOpacity=".25" strokeWidth="1.5" strokeDasharray="2 9" />
            <ellipse rx="180" ry="126" stroke="#2A9E52" strokeOpacity=".6" strokeWidth="30" filter="url(#vortex-soft)" />
            <ellipse rx="140" ry="98" stroke="#9BF0B0" strokeOpacity=".3" strokeWidth="1.5" />
            <ellipse rx="170" ry="120" fill="url(#vortex-hole)" />
            <path d="M-520 40 C -300 -260, 260 -330, 520 -60" stroke="#C9FAD2" strokeOpacity=".22" strokeWidth="1.5" />
            <path d="M-480 140 C -220 -120, 300 -200, 500 40" stroke="#C9FAD2" strokeOpacity=".14" strokeWidth="1" />
          </g>
        </symbol>
      </defs>
    </svg>
  );
}

type Star = { left: string; top: string; opacity: number; big: boolean };

function makeStars(count: number): Star[] {
  let seed = count * 7;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  return Array.from({ length: count }, () => {
    const left = `${rnd() * 100}%`;
    const top = `${rnd() * 70}%`;
    const z = rnd();
    return { left, top, opacity: Number((0.25 + z * 0.6).toFixed(2)), big: z > 0.9 };
  });
}

export function Moon({ className }: { className: string }) {
  return (
    <div
      className={`bg-moon absolute rounded-full shadow-[0_0_50px_12px_rgba(240,222,140,.32)] ${className}`}
    />
  );
}

export function Sky({
  stars,
  vortexClassName,
  moonClassName,
}: {
  stars: number;
  vortexClassName: string;
  moonClassName: string;
}) {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      <svg className={`absolute ${vortexClassName}`}>
        <use href="#vortex" />
      </svg>
      <div>
        {makeStars(stars).map((star, i) => (
          <i
            key={i}
            className={`absolute rounded-full bg-[#E9FFE9] ${star.big ? "size-[3px]" : "size-[2px]"}`}
            style={{ left: star.left, top: star.top, opacity: star.opacity }}
          />
        ))}
      </div>
      <Moon className={moonClassName} />
    </div>
  );
}
