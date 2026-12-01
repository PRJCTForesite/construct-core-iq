import type { ReactNode } from "react";
import { LEGAL_LAST_UPDATED } from "@/content/legal";

export function LegalDocument({
  eyebrow,
  title,
  summary,
  children,
}: {
  eyebrow: string;
  title: string;
  summary: string;
  children: ReactNode;
}) {
  return (
    <>
      <section className="border-b border-border bg-primary text-primary-foreground">
        <div className="container-page py-16 md:py-20">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-azure">{eyebrow}</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-tight md:text-5xl">{title}</h1>
          <p className="mt-5 text-sm text-primary-foreground/65">Last updated: {LEGAL_LAST_UPDATED}</p>
        </div>
      </section>
      <article className="container-page max-w-4xl py-14 md:py-20">
        <p className="border-l-2 border-azure bg-surface px-5 py-4 text-base leading-relaxed text-secondary-foreground">
          {summary}
        </p>
        <div className="mt-12 space-y-10">{children}</div>
      </article>
    </>
  );
}

export function LegalSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-28 border-b border-border pb-10 last:border-b-0 last:pb-0">
      <h2 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h2>
      <div className="mt-4 space-y-4 text-base leading-relaxed text-secondary-foreground [&_a]:font-medium [&_a]:text-azure [&_a]:underline [&_a]:underline-offset-4 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6">
        {children}
      </div>
    </section>
  );
}
