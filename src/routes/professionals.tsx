import { CmsSections } from "@/components/cms/published-content";
import { cmsRoute } from "@/lib/cms/route";
import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/skin/site-chrome";
import { ProfessionalsSection } from "@/components/skin/professionals";

import { WhiteLabelPreview } from "@/components/skin/white-label-preview";

export const Route = createFileRoute("/professionals")({
  ...cmsRoute("/professionals", "SkinGrad for Professionals — White-label skin consultations", "Explore SkinGrad for spas, salons and beauty brands: branded skin consultations, ingredient-led recommendations and a personalised demo.", "SkinGrad for Professionals", "Your brand. SkinGrad intelligence. Explore white-label cosmetic skin consultations and request a demo."),
  component: ProfessionalsPage,
});

function ProfessionalsPage() {
  return <div className="min-h-screen"><SiteHeader /><main><ProfessionalsSection /><WhiteLabelPreview /><CmsSections customHero /></main><SiteFooter /></div>;
}