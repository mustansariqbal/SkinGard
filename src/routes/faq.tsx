import { useCmsPage, useSiteSettings } from "@/components/cms/published-content";
import { SUPPORT_EMAIL } from "@/lib/cms/model";
import { CmsText } from "@/components/cms/published-content";
import { cmsRoute, settingsFromMatches } from "@/lib/cms/route";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { InfoPage } from "@/components/skin/info-page";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

type Faq = { q: string; a: string };
type FaqCategory = { id: string; title: string; blurb: string; items: Faq[] };

const CATEGORIES: FaqCategory[] = [
  {
    id: "getting-started",
    title: "Getting started",
    blurb: "What SkinGrad is, what you need and what it costs.",
    items: [
      {
        q: "What is SkinGrad?",
        a: "SkinGrad is an experimental cosmetic skin-guidance experience. You take a photo of your face, the app walks you through a guided scan, and you receive a SkinGrad Score with a breakdown of twelve appearance signals and ingredient-matched product suggestions.",
      },
      {
        q: "Do I need special equipment?",
        a: "No. A phone camera or a webcam in your browser is enough for the current prototype. The multispectral views shown in the explorer are illustrative layers, not captures from your camera. Measuring subsurface signals would need compatible hardware, such as a multispectral skin detector, and a validated analysis provider.",
      },
      {
        q: "Do I need an account?",
        a: "No. You can run a scan as a guest and your history stays on the device you used. Creating an account saves scans to your account so you can review them from anywhere, and it lets you choose whether anonymous insight records are stored.",
      },
      {
        q: "Is it free?",
        a: "The prototype is free to try. No payment details are requested and nothing is charged. Product links lead to brand catalogue pages, where each brand sets its own prices.",
      },
    ],
  },
  {
    id: "scans-and-results",
    title: "Scans and results",
    blurb: "How a scan works and what the numbers mean.",
    items: [
      {
        q: "Are my scores real skin measurements?",
        a: "Not yet. SkinGrad currently generates demonstration scores. The multispectral views are illustrations, not captured UV, near-infrared or subsurface findings, and no accuracy claim is made for them.",
      },
      {
        q: "How long does a scan take?",
        a: "A guided scan takes under a minute: you line your face up with the oval guide, hold still while the lighting and position are checked, then the sequence runs through quality, calibration, signal and score steps before your results appear.",
      },
      {
        q: "What are the twelve signals?",
        a: "Hydration, texture, tone, radiance, pores, fine lines, redness, blemish, pigmentation, spots, oil balance and clarity. Each one has a score, a plain-language interpretation, the facial regions it relates to, the imaging mode it would need, a confidence label and suggested ingredient categories.",
      },
      {
        q: "Why do my results change between scans?",
        a: "Lighting, distance, angle, camera quality and expression all affect how skin looks in a photo. Scan in similar light, keep the same distance and use a neutral expression so comparisons between visits mean something. Each scan keeps its quality notes so you can see what changed.",
      },
      {
        q: "Can I compare scans over time?",
        a: "Yes. My scans shows a date scrubber, a before-and-after view and a signal-by-signal comparison. Signals that were not captured in an older scan stay unmeasured rather than receiving an invented value.",
      },
    ],
  },
  {
    id: "products-and-recommendations",
    title: "Products and recommendations",
    blurb: "How matches are made and what you can do with them.",
    items: [
      {
        q: "How are products matched?",
        a: "Matches connect your skin signals with ingredients in the catalogue. Each suggestion explains why it appeared, which ingredient categories support it, and warns you when two products repeat the same active so you can avoid layering duplicates.",
      },
      {
        q: "Does SkinGrad sell products?",
        a: "No. SkinGrad is a guidance and matching experience. Product cards point to the brand or retailer, and any purchase happens on their site under their own terms.",
      },
      {
        q: "Are any results sponsored?",
        a: "Sponsored placements are labelled as sponsored wherever they appear. Unlabelled suggestions come from ingredient matching only.",
      },
      {
        q: "Can I save products and build a routine?",
        a: "Yes. You can save products, compare them side by side, and drag items into a morning and evening routine in the routine builder. Favourites sync to your account when signed in. Guest favourites stay on the browser you used.",
      },
    ],
  },
  {
    id: "privacy-and-data",
    title: "Privacy and your data",
    blurb: "What is stored, where, and how to remove it.",
    items: [
      {
        q: "Where are my photos stored?",
        a: "Guest scans, including thumbnails and demonstration results, stay in your browser's local storage on the device you used. Signed-in scans are stored in Lovable Cloud with your account. The current analysis provider is simulated and does not send your full photo to an external skin-analysis service.",
      },
      {
        q: "What are anonymous scan insights?",
        a: "If you turn on the insights option in your profile, the app stores a separate record of your overall score and signal values so trends can be understood in aggregate. That record contains no photo, no thumbnail and no user ID, so it cannot be traced back to your account. Turning the option on is never required to sign up or run a scan.",
      },
      {
        q: "How do I delete my scans?",
        a: "Open My scans and delete individual scans. Guest history is limited to the most recent 30 scans on the device, and clearing your browser storage removes guest records there.",
      },
      {
        q: "How do I close my account or change consent?",
        a: "Email hello@skingard.com and the operator will handle access, correction, deletion, account removal or changes to your insights-consent choice. A self-service account-deletion screen is not available in the prototype yet.",
      },
    ],
  },
  {
    id: "professionals-and-support",
    title: "Professionals and support",
    blurb: "Spas, salons and clinics, plus where to get help.",
    items: [
      {
        q: "What is the white-label option?",
        a: "Spas, salons and clinics can present the experience under their own business name, logo and primary colour. The live preview on the professionals page shows how branding changes a sample report and consultation screen; preview changes stay in your session and do not alter any business or client data.",
      },
      {
        q: "How do I request a demo?",
        a: "Visit the professionals page to request a demo. Include your business name, work email and a short note about how you would use SkinGrad.",
      },
      {
        q: "Can SkinGrad help with a medical concern?",
        a: "No. SkinGrad gives cosmetic guidance only. It does not diagnose acne, melasma, sensitivity, disease or any other medical condition, and it does not claim to detect heavy metals. For a medical concern or a persistent skin reaction, speak to a qualified healthcare professional.",
      },
      {
        q: "Which devices and browsers work?",
        a: "Any modern browser on a phone, tablet or computer. Camera access needs your browser's permission, and uploading a photo is always available as an alternative if the camera is unavailable.",
      },
    ],
  },
];

function editedCategories(copy: Record<string, string>, email: string) {
  return CATEGORIES.map((category) => ({
    ...category,
    title: copy[`${category.id}-title`] || category.title,
    blurb: copy[`${category.id}-blurb`] || category.blurb,
    items: category.items.map((item, index) => {
      const key = `${category.id}-${index + 1}`;
      return {
        q: copy[`${key}-q`] || item.q,
        a: (copy[`${key}-a`] || item.a).replaceAll(SUPPORT_EMAIL, () => email),
      };
    }),
  }));
}

const faqCms = cmsRoute("/faq",
      "FAQs — SkinGrad",
      "Answers about SkinGrad scans, the twelve appearance signals, product matching, where your photos are stored and the white-label option for spas and salons.");
const faqCmsRoute = {
  ...faqCms,
  head: (context: Parameters<typeof faqCms.head>[0]) => {
    const email = settingsFromMatches(context.matches).supportEmail || SUPPORT_EMAIL;
    const categories = editedCategories(context.loaderData?.copy ?? {}, email);
    const faq = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: categories.flatMap(({ items }) =>
        items.map(({ q, a }) => ({
          "@type": "Question",
          name: q,
          acceptedAnswer: { "@type": "Answer", text: a },
        })),
      ),
    };
    return {
      ...faqCms.head(context),
      scripts: [{ type: "application/ld+json", children: JSON.stringify(faq).replaceAll("<", "\\u003c") }],
    };
  },
};

export const Route = createFileRoute("/faq")({
  ...faqCmsRoute,
  component: FaqPage,
});

function FaqPage() {
  const categories = editedCategories(useCmsPage().copy, useSiteSettings().supportEmail || SUPPORT_EMAIL);
  return (
    <InfoPage
      eyebrow={<CmsText field="eyebrow">{"SkinGrad / FAQs"}</CmsText>}
      title={<CmsText field="title">{"Frequently asked questions"}</CmsText>}
      intro={<CmsText field="intro">{"Everything about how a scan works, what the scores mean, how products are matched and what happens to your photos. If something is missing, the contact page is one click away."}</CmsText>}
    >
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-20 lg:px-8">
        <aside>
          <nav aria-label="On this page" className="space-y-3 lg:sticky lg:top-28">
            <p className="label-mono mb-5 text-muted-foreground"><CmsText field="on-this-page">On this page</CmsText></p>
            {categories.map((category, i) => (
              <a key={category.id} href={`#${category.id}`} className="flex gap-3 text-sm leading-relaxed text-muted-foreground hover:text-primary">
                <span className="font-mono text-xs">{String(i + 1).padStart(2, "0")}</span>
                {category.title}
              </a>
            ))}
          </nav>
        </aside>

        <article className="min-w-0 max-w-3xl">
          <div className="mb-10 border-l-2 border-primary bg-secondary/50 p-5 text-sm leading-relaxed">
            <p className="font-medium"><CmsText field="prototype-notice">Prototype notice</CmsText></p>
            <p className="mt-2 text-muted-foreground">
              <CmsText field="skingrad-is-an-experimental-cosmetic-guidance">SkinGrad is an experimental cosmetic guidance experience. Scores shown today are demonstration values, not measured skin findings, and nothing here is medical advice.</CmsText>
            </p>
          </div>

          <div className="space-y-12">
            {categories.map((category, i) => (
              <section key={category.id} id={category.id} className="scroll-mt-28 border-b border-border pb-12 last:border-0">
                <h2 className="font-serif text-2xl font-medium">
                  <span className="mr-3 font-mono text-sm text-primary">{String(i + 1).padStart(2, "0")}</span>
                  {category.title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{category.blurb}</p>
                <Accordion type="single" collapsible className="mt-5">
                  {category.items.map((item, j) => (
                    <AccordionItem key={item.q} value={`${category.id}-${j}`}>
                      <AccordionTrigger>{item.q}</AccordionTrigger>
                      <AccordionContent className="leading-7 text-muted-foreground">{item.a}</AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </section>
            ))}
          </div>

          <div className="mt-12 flex flex-wrap gap-x-8 gap-y-3 border-t border-border pt-8 text-sm">
            <Link to="/contact" className="inline-flex items-center gap-2 font-medium text-primary">
              <CmsText field="still-have-questions-contact-us">Still have questions? Contact us</CmsText> <ArrowUpRight size={16} />
            </Link>
            <Link to="/progress" className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary">
              <CmsText field="my-scans">My scans</CmsText> <ArrowUpRight size={16} />
            </Link>
            <Link to="/products" className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary">
              <CmsText field="ingredients-care">Ingredients &amp; care</CmsText> <ArrowUpRight size={16} />
            </Link>
            <Link to="/professionals" className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary">
              <CmsText field="for-professionals">For professionals</CmsText> <ArrowUpRight size={16} />
            </Link>
          </div>
        </article>
      </div>
    </InfoPage>
  );
}
