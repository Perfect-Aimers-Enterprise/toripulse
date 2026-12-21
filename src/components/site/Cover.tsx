import { optimizedUrl, srcSet } from "@/lib/images";

/** Responsive Cloudinary image with a branded placeholder when an article has none. */
export function Cover({ src, alt, sizes, priority, className = "" }: { src?: string | null; alt?: string | null; sizes: string; priority?: boolean; className?: string }) {
  if (!src) return <div aria-hidden className={`flex items-center justify-center bg-tp-green/10 text-3xl font-extrabold text-tp-green ${className}`}>T</div>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={optimizedUrl(src, 800)} srcSet={srcSet(src)} sizes={sizes} alt={alt ?? ""} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} decoding="async" className={`object-cover ${className}`} />
  );
}
