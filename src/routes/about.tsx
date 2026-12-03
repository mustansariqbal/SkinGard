import { CmsSections, CmsText, useCmsPage } from "@/components/cms/published-content";
import { cmsRoute } from "@/lib/cms/route";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Fingerprint, FlaskConical, Sparkles } from "lucide-react";
import { SiteHeader, SiteFooter } from "@/components/skin/site-chrome";
import { Button } from "@/components/ui/button";
import portrait from "@/assets/skin-intelligence.jpg";

export const Route = createFileRoute("/about")({
  ...cmsRoute("/about", "About SkinGrad — Skin understanding, thoughtfully designed", "Meet SkinGrad: an experimental beauty-tech experience connecting skin appearance, ingredient understanding and thoughtful skincare."),
  component: AboutPage,
});
function AboutPage() {
  const { heroImage, copy } = useCmsPage();
  return <div className="min-h-screen"><SiteHeader /><main>
    <section className="relative isolate flex min-h-[440px] items-end overflow-hidden bg-ink sm:min-h-[510px]">
      <img src={heroImage.url || portrait} alt={heroImage.url ? heroImage.alt : "SkinGrad skin portrait"} style={heroImage.url ? { objectPosition: heroImage.position } : undefined} referrerPolicy="no-referrer" className="absolute inset-0 -z-20 h-full w-full object-cover object-center" />
      <div className="absolute inset-0 -z-10 bg-ink/65" />
      <div className="mx-auto w-full max-w-7xl px-5 py-14 text-bone lg:px-8">
        <p className="label-mono"><CmsText field="about-us">About us</CmsText></p><h1 className="mt-5 font-serif text-5xl font-medium sm:text-7xl"><CmsText field="skingrad">SkinGrad</CmsText></h1>
        <p className="mt-5 max-w-xl text-xl leading-relaxed"><CmsText field="skin-understanding-ingredient-clarity-care-that">Skin understanding. Ingredient clarity. Care that feels considered.</CmsText></p>
        <Button asChild className="mt-8"><Link to="/scan"><CmsText field="explore-your-skin">Explore your skin</CmsText> <ArrowUpRight /></Link></Button>
      </div>
    </section>
    <section className="mx-auto grid max-w-7xl gap-8 px-5 py-16 md:grid-cols-[1fr_2fr] lg:px-8">
      <p className="label-mono text-primary"><CmsText field="our-purpose">Our purpose</CmsText></p><div className="max-w-3xl"><h2 className="font-serif text-3xl font-medium sm:text-4xl"><CmsText field="more-understanding">More understanding.</CmsText><br /><CmsText field="less-guesswork">Less guesswork.</CmsText></h2><p className="mt-6 text-lg leading-8 text-muted-foreground"><CmsText field="skincare-can-be-a-maze-of">Skincare can be a maze of promises, unfamiliar ingredients and endless choice. SkinGrad is exploring a clearer connection between how skin looks, the ingredients in your routine and the care you choose.</CmsText></p><p className="mt-4 leading-7 text-muted-foreground"><CmsText field="our-ambition-is-ai-based-cosmetic">Our ambition is AI-based cosmetic skin analysis with useful, understandable product matches. Today’s experience is an interactive prototype: scores are simulated, specialist light views are illustrative, and no medical diagnosis is offered.</CmsText></p></div>
    </section>
    <section className="border-y border-border bg-surface"><div className="mx-auto max-w-7xl px-5 py-14 lg:px-8"><p className="label-mono text-primary"><CmsText field="what-matters-to-us">What matters to us</CmsText></p><div className="mt-9 grid gap-9 md:grid-cols-3">
      {[{ icon: Sparkles, title: "Real skin, not perfection", text: "Texture, pores and variation are part of skin. We focus on appearance and care, not labels like bad or damaged." }, { icon: FlaskConical, title: "Clarity over claims", text: "Ingredients deserve explanations. Demonstrations deserve labels. Future analysis needs validation, not inflated promises." }, { icon: Fingerprint, title: "Personal by choice", text: "Guest scans stay on your device. Accounts make history available, and anonymous scan insights require an explicit opt-in." }].map(({ icon: Icon, title, text }, i) => <div key={title}><Icon className="text-primary" size={26} /><h3 className="mt-5 font-serif text-xl font-semibold">{copy[`value-${i + 1}-title`] || title}</h3><p className="mt-3 leading-7 text-muted-foreground">{copy[`value-${i + 1}-body`] || text}</p></div>)}
    </div></div></section>
    <section className="mx-auto flex max-w-7xl flex-col justify-between gap-7 px-5 py-16 sm:flex-row sm:items-center lg:px-8"><div><p className="label-mono text-primary"><CmsText field="a-conversation-not-a-verdict">A conversation, not a verdict</CmsText></p><h2 className="mt-4 font-serif text-3xl font-medium"><CmsText field="help-shape-what-comes-next">Help shape what comes next.</CmsText></h2></div><Button asChild variant="outline"><Link to="/contact"><CmsText field="get-in-touch">Get in touch</CmsText> <ArrowUpRight /></Link></Button></section>
  <CmsSections customHero /></main><SiteFooter /></div>;
}
