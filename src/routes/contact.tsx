import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Mail, MessageSquare, ShieldCheck } from "lucide-react";
import { InfoPage } from "@/components/skin/info-page";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { pageHead } from "@/lib/skin/page-head";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/contact")({
  head: () => pageHead("/contact", "Contact Us — SkinGrad", "Contact SkinGrad about the experience, your scan history, privacy or feedback."),
  component: ContactPage,
});
function ContactPage() {
  return <InfoPage eyebrow="SkinGrad / Contact" title="Contact us" intro="Questions, feedback or a fresh perspective? We would love to hear from you.">
    <section className="mx-auto grid max-w-7xl gap-12 px-5 py-14 md:grid-cols-2 lg:gap-24 lg:px-8">
      <div><Mail size={30} className="text-primary" /><h2 className="mt-5 font-serif text-3xl font-medium">Let’s talk.</h2><a href="mailto:hello@skingard.com" className="mt-5 block break-all font-serif text-2xl text-primary underline-offset-4 hover:underline">hello@skingard.com</a><Button asChild className="mt-6"><a href="mailto:hello@skingard.com?subject=SkinGrad%20enquiry">Email us <ArrowUpRight /></a></Button><p className="mt-5 text-sm leading-6 text-muted-foreground">Please do not send passwords, payment details or sensitive medical information. SkinGrad provides cosmetic guidance, not medical support.</p>
        <div className="mt-9 space-y-6 border-t border-border pt-8"><div className="flex gap-4"><MessageSquare className="shrink-0 text-primary" size={21} /><div><h3 className="font-medium">Experience & feedback</h3><p className="mt-1 text-sm leading-6 text-muted-foreground">Tell us what felt useful, what was unclear, or what you would like to see next.</p></div></div><div className="flex gap-4"><ShieldCheck className="shrink-0 text-primary" size={21} /><div><h3 className="font-medium">Privacy & your information</h3><Link to="/privacy" className="mt-2 inline-flex items-center gap-2 text-sm text-primary">Read our Privacy Policy <ArrowUpRight size={15} /></Link></div></div></div>
      </div>
      <div><p className="label-mono text-primary">Common questions</p><Link to="/faq" className="mt-2 inline-flex items-center gap-2 text-sm text-primary underline-offset-4 hover:underline">Read all FAQs <ArrowUpRight size={15} /></Link><Accordion type="single" collapsible className="mt-5">
        <AccordionItem value="results"><AccordionTrigger>Are my scores real skin measurements?</AccordionTrigger><AccordionContent className="leading-7 text-muted-foreground">Not yet. SkinGrad currently generates demonstration scores. Multispectral views are illustrations, not captured UV or subsurface findings.</AccordionContent></AccordionItem>
        <AccordionItem value="history"><AccordionTrigger>Where can I find or delete my scans?</AccordionTrigger><AccordionContent className="leading-7 text-muted-foreground">Open <Link to="/progress" className="text-primary underline underline-offset-4">My scans</Link> to review or delete individual scans. Guest scans stay on the device where they were created; account scans are saved in Lovable Cloud.</AccordionContent></AccordionItem>
        <AccordionItem value="care"><AccordionTrigger>Can SkinGrad help with a medical concern?</AccordionTrigger><AccordionContent className="leading-7 text-muted-foreground">SkinGrad is for cosmetic guidance only. For a medical concern or persistent skin reaction, contact a qualified healthcare professional.</AccordionContent></AccordionItem>
        <AccordionItem value="products"><AccordionTrigger>How are products matched?</AccordionTrigger><AccordionContent className="leading-7 text-muted-foreground">Matches connect demonstration skin signals with ingredients in our catalogue. Check current ingredient lists and manufacturer warnings before using a product. <Link to="/products" className="text-primary underline underline-offset-4">Explore the catalogue</Link>.</AccordionContent></AccordionItem>
      </Accordion></div>
    </section>
  </InfoPage>;
}
