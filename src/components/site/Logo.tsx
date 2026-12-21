import { Link } from "@tanstack/react-router";
import logo from "@/assets/foresite-logo-transparent.png";
import logoDark from "@/assets/foresite-logo-transparent-dark.png";
import { BRAND } from "@/content/site";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string; tone?: "dark" | "light" }) {
  return (
    <Link to="/" className={cn("flex min-h-11 items-center", className)} aria-label={`${BRAND} home`}>
      <img src={logo} alt={`${BRAND} - Combined Construction Systems`} width={190} height={40} className="h-auto w-[190px] max-w-full dark:hidden" />
      <img src={logoDark} alt={`${BRAND} - Combined Construction Systems`} width={190} height={40} className="hidden h-auto w-[190px] max-w-full dark:block" />
    </Link>
  );
}
