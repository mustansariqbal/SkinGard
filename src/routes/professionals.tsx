import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/skin/site-chrome";
import { ProfessionalsSection } from "@/components/skin/professionals";

import { WhiteLabelPreview } from "@/components/skin/white-label-preview";

export const Route = createFileRoute("/professionals")({
  head: () => ({ meta: [
    { title: "SkinGrad for Professionals — White-label skin consultations" },
    { name: "description", content: "Explore SkinGrad for spas, salons and beauty brands: branded skin consultations, ingredient-led recommendations and a personalised demo." },
    { property: "og:title", content: "SkinGrad for Professionals" },
    { property: "og:description", content: "Your brand. SkinGrad intelligence. Explore white-label cosmetic skin consultations and request a demo." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: ProfessionalsPage,
});

function ProfessionalsPage() {
  return <div className="min-h-screen"><SiteHeader /><main><ProfessionalsSection /><WhiteLabelPreview /></main><SiteFooter /></div>;
}