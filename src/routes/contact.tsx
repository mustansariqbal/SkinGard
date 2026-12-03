import { SUPPORT_EMAIL } from "@/lib/cms/model";
import { CmsText, useSiteSettings } from "@/components/cms/published-content";
import { cmsRoute } from "@/lib/cms/route";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Mail, MessageSquare, ShieldCheck } from "lucide-react";
import { InfoPage } from "@/components/skin/info-page";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/contact")({
  ...cmsRoute("/contact", "Contact Us — SkinGrad", "Contact SkinGrad about the experience, your scan history, privacy or feedback."),
  component: ContactPage,
});
function ContactPage() {
  const email = useSiteSettings().supportEmail || SUPPORT_EMAIL;
  return <InfoPage eyebrow={<CmsText field="eyebrow">{"SkinGrad / Contact"}</CmsText>} title={<CmsText field="title">{"Contact us"}</CmsText>} intro={<CmsText field="intro">{"Questions, feedback or a fresh perspective? We would love to hear from you."}</CmsText>}>
    <section className="mx-auto grid max-w-7xl gap-12 px-5 py-14 md:grid-cols-2 lg:gap-24 lg:px-8">
      <div><Mail size={30} className="text-primary" /><h2 className="mt-5 font-serif text-3xl font-medium"><CmsText field="let-s-talk">Let’s talk.</CmsText></h2><a href={`mailto:${email}`} className="mt-5 block break-all font-serif text-2xl text-primary underline-offset-4 hover:underline">{email}</a><Button asChild className="mt-6"><a href={`mailto:${email}?subject=SkinGrad%20enquiry`}><CmsText field="email-us">Email us</CmsText> <ArrowUpRight /></a></Button><p className="mt-5 text-sm leading-6 text-muted-foreground"><CmsText field="please-do-not-send-passwords-payment">Please do not send passwords, payment details or sensitive medical information. SkinGrad provides cosmetic guidance, not medical support.</CmsText></p>
        <div className="mt-9 space-y-6 border-t border-border pt-8"><div className="flex gap-4"><MessageSquare className="shrink-0 text-primary" size={21} /><div><h3 className="font-medium"><CmsText field="experience-feedback">Experience & feedback</CmsText></h3><p className="mt-1 text-sm leading-6 text-muted-foreground"><CmsText field="tell-us-what-felt-useful-what">Tell us what felt useful, what was unclear, or what you would like to see next.</CmsText></p></div></div><div className="flex gap-4"><ShieldCheck className="shrink-0 text-primary" size={21} /><div><h3 className="font-medium"><CmsText field="privacy-your-information">Privacy & your information</CmsText></h3><Link to="/privacy" className="mt-2 inline-flex items-center gap-2 text-sm text-primary"><CmsText field="read-our-privacy-policy">Read our Privacy Policy</CmsText> <ArrowUpRight size={15} /></Link></div></div></div>
      </div>
      <div><p className="label-mono text-primary"><CmsText field="common-questions">Common questions</CmsText></p><Link to="/faq" className="mt-2 inline-flex items-center gap-2 text-sm text-primary underline-offset-4 hover:underline"><CmsText field="read-all-faqs">Read all FAQs</CmsText> <ArrowUpRight size={15} /></Link><Accordion type="single" collapsible className="mt-5">
        <AccordionItem value="results"><AccordionTrigger><CmsText field="are-my-scores-real-skin-measurements">Are my scores real skin measurements?</CmsText></AccordionTrigger><AccordionContent className="leading-7 text-muted-foreground"><CmsText field="not-yet-skingrad-currently-generates-demonstration">Not yet. SkinGrad currently generates demonstration scores. Multispectral views are illustrations, not captured UV or subsurface findings.</CmsText></AccordionContent></AccordionItem>
        <AccordionItem value="history"><AccordionTrigger><CmsText field="where-can-i-find-or-delete">Where can I find or delete my scans?</CmsText></AccordionTrigger><AccordionContent className="leading-7 text-muted-foreground"><CmsText field="open">Open</CmsText> <Link to="/progress" className="text-primary underline underline-offset-4"><CmsText field="my-scans">My scans</CmsText></Link> <CmsText field="to-review-or-delete-individual-scans">to review or delete individual scans. Guest scans stay on the device where they were created; account scans are saved in Lovable Cloud.</CmsText></AccordionContent></AccordionItem>
        <AccordionItem value="care"><AccordionTrigger><CmsText field="can-skingrad-help-with-a-medical">Can SkinGrad help with a medical concern?</CmsText></AccordionTrigger><AccordionContent className="leading-7 text-muted-foreground"><CmsText field="skingrad-is-for-cosmetic-guidance-only">SkinGrad is for cosmetic guidance only. For a medical concern or persistent skin reaction, contact a qualified healthcare professional.</CmsText></AccordionContent></AccordionItem>
        <AccordionItem value="products"><AccordionTrigger><CmsText field="how-are-products-matched">How are products matched?</CmsText></AccordionTrigger><AccordionContent className="leading-7 text-muted-foreground"><CmsText field="matches-connect-demonstration-skin-signals-with">Matches connect demonstration skin signals with ingredients in our catalogue. Check current ingredient lists and manufacturer warnings before using a product.</CmsText> <Link to="/products" className="text-primary underline underline-offset-4"><CmsText field="explore-the-catalogue">Explore the catalogue</CmsText></Link>.</AccordionContent></AccordionItem>
      </Accordion></div>
    </section>
  </InfoPage>;
}
