import { Link } from "@tanstack/react-router";
import logoMark from "@/assets/alphaminds-logo.png";

function LogoMark({ className }: { className?: string }) {
  return (
    <img src={logoMark} alt="" aria-hidden="true" className={`object-contain ${className ?? ""}`} />
  );
}

export function Logo({
  withText = true,
  size = "md",
  to = "/",
  onDark = false,
}: {
  withText?: boolean;
  size?: "sm" | "md" | "lg";
  to?: string;
  onDark?: boolean;
}) {
  const mark = { sm: "h-7 w-7", md: "h-8 w-8", lg: "h-10 w-10" }[size];
  const text = { sm: "text-base", md: "text-lg", lg: "text-2xl" }[size];
  return (
    <Link
      to={to}
      className={`inline-flex items-center gap-2 group ${onDark ? "text-white" : "text-text-primary"}`}
      aria-label="The Commons"
    >
      <LogoMark
        className={`${mark} shrink-0 transition-transform group-hover:scale-105 ${onDark ? "brightness-0 invert" : ""}`}
      />
      {withText && (
        <span className={`${text} font-display font-semibold tracking-tight`}>The Commons</span>
      )}
    </Link>
  );
}
