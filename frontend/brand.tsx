import Link from "next/link";
import { Sparkles } from "lucide-react";

/**
 * Small square brand mark used inside chat bubbles / previews.
 * The full header wordmark lives in <Brand /> and uses public/jaiye-logo.png
 * as an alpha mask so it follows the current text colour (light/dark theme).
 */
export function BrandMark({
  size = 15,
  className = "lp-mark",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <span className={className}>
      <Sparkles size={size} />
    </span>
  );
}

export function Brand({ href = "/welcome" }: { href?: string }) {
  return (
    <Link href={href} className="lp-brand" aria-label="Jaiye — home">
      <span className="brand-logo" aria-hidden />
      <span className="sr-only">Jaiye</span>
    </Link>
  );
}
