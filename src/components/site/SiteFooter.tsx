import { Link } from "@tanstack/react-router";
import mark from "@/assets/foresite-mark-transparent.png";
import { BRAND, POSITIONING } from "@/content/site";
import { CONTACT_EMAIL, CONTACT_PHONE, CONTACT_PHONE_LINK } from "@/content/beta-registration";

const SOCIAL_LINKS = [
  { label: "LinkedIn", href: "https://www.linkedin.com/in/jordan-messina-673b59450/" },
  { label: "Facebook", href: "https://www.facebook.com/profile.php?id=61596615092809" },
  { label: "Instagram", href: "https://www.instagram.com/foresite.os/" },
] as const;

const COLUMNS = [
  {
    heading: "Product",
    links: [
      { label: "Features", to: "/features" },
      { label: "Industries", to: "/industries" },
      { label: "Pricing", to: "/pricing" },
      { label: "Download", to: "/download" },
    ],
  },
  {
    heading: "Company",
    links: [
      { label: "About", to: "/about" },
      { label: "Contact", to: "/contact" },
      { label: "Privacy Policy", to: "/privacy" },
      { label: "Terms of Service", to: "/terms" },
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-primary text-primary-foreground">
      <div className="container-page grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <img src={mark} alt="" width={32} height={32} loading="lazy" className="h-8 w-8 rounded-md" />
            <span className="text-[1.0625rem] font-semibold tracking-tight">{BRAND}</span>
          </div>
          <p className="mt-4 max-w-xs text-sm text-primary-foreground/65">
            {POSITIONING} for modern construction businesses and project delivery teams.
          </p>
          <nav aria-label="Social profiles" className="mt-4 flex flex-wrap gap-x-4">
            {SOCIAL_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${link.label} (opens in a new tab)`}
                className="inline-flex min-h-11 items-center text-sm text-primary-foreground/80 transition-colors hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-foreground"
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>

        {COLUMNS.map((column) => (
          <div key={column.heading}>
            <h3 className="text-xs font-semibold uppercase tracking-widest text-primary-foreground/50">
              {column.heading}
            </h3>
            <ul className="mt-4 space-y-2.5">
              {column.links.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="text-sm text-primary-foreground/80 transition-colors hover:text-primary-foreground"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-widest text-primary-foreground/50">Platform</h3>
          <ul className="mt-4 space-y-2.5">
            <li>
              <Link
                to="/contact"
                className="text-sm text-primary-foreground/80 transition-colors hover:text-primary-foreground"
              >
                Apply for Beta Access
              </Link>
            </li>
            <li>
              <Link
                to="/contact"
                search={{ enquiry: 'demo' }}
                className="text-sm text-primary-foreground/80 transition-colors hover:text-primary-foreground"
              >
                Book a Demo
              </Link>
            </li>
            <li><a className="break-all text-sm text-primary-foreground/80" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></li>
            <li><a className="text-sm text-primary-foreground/80" href={CONTACT_PHONE_LINK}>{CONTACT_PHONE}</a></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-primary-foreground/10">
        <div className="container-page flex flex-col gap-2 py-6 text-xs text-primary-foreground/50 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {BRAND}. All rights reserved.
          </p>
          <p>{POSITIONING}</p>
        </div>
      </div>
    </footer>
  );
}
