import { LOGO } from "@/lib/brand-assets";
import { BRAND } from "@/lib/brand";

/**
 * The ToriPulse horizontal lockup. Use variant="light" on dark backgrounds.
 * Size it with Tailwind height classes (e.g. h-9 md:h-11); width/height attributes reserve the right space.
 */
export function Logo({ variant = "dark", height = 40, className = "", priority = false }: { variant?: "dark" | "light"; height?: number; className?: string; priority?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={variant === "light" ? LOGO.horizontal.light : LOGO.horizontal.src} alt={`${BRAND.name} – ${BRAND.tagline}`} width={Math.round(height * LOGO.horizontal.ratio)} height={height} className={`w-auto ${className}`} {...(priority ? { fetchPriority: "high" as const } : {})} />
  );
}
