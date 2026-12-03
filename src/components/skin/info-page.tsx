import type { ReactNode } from "react";
import { CmsSections, useSiteSettings } from "@/components/cms/published-content";
import { SUPPORT_EMAIL } from "@/lib/cms/model";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { SiteHeader, SiteFooter } from "./site-chrome";

export interface ReadingSection {
  id: string;
  title: ReactNode;
  content: ReactNode;
}

export function InfoPage({ eyebrow, title, intro, children }: { eyebrow: ReactNode; title: ReactNode; intro: ReactNode; children: ReactNode }) {
  return <div className="min-h-screen"><SiteHeader /><main>
    <header className="border-b border-border">
      <div className="mx-auto max-w-7xl px-5 py-16 sm:py-20 lg:px-8">
        <p className="label-mono text-primary">{eyebrow}</p>
        <h1 className="mt-5 font-serif text-4xl font-medium leading-tight sm:text-6xl">{title}</h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">{intro}</p>
      </div>
    </header>
    {children}
    <CmsSections />
  </main><SiteFooter /></div>;
}

export function LegalPage({ title, intro, sections }: { title: ReactNode; intro: ReactNode; sections: ReadingSection[] }) {
  const { supportEmail } = useSiteSettings();
  return <InfoPage eyebrow="SkinGrad / Legal" title={title} intro={intro}>
    <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-20 lg:px-8">
      <aside><nav aria-label="On this page" className="space-y-3 lg:sticky lg:top-28">
        <p className="label-mono mb-5 text-muted-foreground">On this page</p>
        {sections.map((section, i) => <a key={section.id} href={`#${section.id}`} className="flex gap-3 text-sm leading-relaxed text-muted-foreground hover:text-primary"><span className="font-mono text-xs">{String(i + 1).padStart(2, "0")}</span>{section.title}</a>)}
      </nav></aside>
      <article className="min-w-0 max-w-3xl">
        <div className="mb-10 border-l-2 border-primary bg-secondary/50 p-5 text-sm leading-relaxed">
          <p className="font-medium">Draft for review · 2 December 2026</p>
          <p className="mt-2 text-muted-foreground">Operator: SkinGard · Contact: {supportEmail || SUPPORT_EMAIL}. The operator’s country, full legal details and applicable jurisdiction still need confirmation. This draft describes the current SkinGrad prototype and needs legal review before finalisation.</p>
        </div>
        <div className="space-y-10">{sections.map((section, i) => <section key={section.id} id={section.id} className="scroll-mt-28 border-b border-border pb-10 last:border-0">
          <h2 className="mb-5 font-serif text-2xl font-medium"><span className="mr-3 font-mono text-sm text-primary">{String(i + 1).padStart(2, "0")}</span>{section.title}</h2>
          <div className="space-y-4 text-base leading-7 text-muted-foreground [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">{section.content}</div>
        </section>)}</div>
        <Link to="/contact" className="mt-8 inline-flex items-center gap-2 text-sm font-medium text-primary">Questions? Contact us <ArrowUpRight size={16} /></Link>
      </article>
    </div>
  </InfoPage>;
}
