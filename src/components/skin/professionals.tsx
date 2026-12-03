import { SUPPORT_EMAIL } from "@/lib/cms/model";
import { CmsText, useCmsPage, useSiteSettings } from "@/components/cms/published-content";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import spa from "@/assets/spa.jpg";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { demoSchema, submitDemoRequest, type DemoInput } from "@/lib/demo.functions";
import { SignalBar } from "./ui";

const BENEFITS = [
  ["Branded client assessments", "Your logo, colours and voice on every scan and report."],
  ["Consistent consultations", "Every therapist starts from the same structured skin read."],
  ["Personalised recommendations", "Match results to the products you actually stock."],
  ["Consultation history", "Track each client's visible progress visit to visit."],
  ["Engagement & repeat visits", "Rescan reminders bring clients back."],
  ["Configurable catalogue", "Choose brands, ranges and pricing per location."],
  ["Staff dashboard & sharing", "Share results with clients by link or email."],
];

const CLIENTS = [
  { n: "Amara O.", t: "Facial — Hydra", s: 74, d: "Today" },
  { n: "Lena K.", t: "Consult", s: 81, d: "Today" },
  { n: "Priya S.", t: "Peel follow-up", s: 68, d: "Yesterday" },
  { n: "Tom W.", t: "Men's facial", s: 72, d: "Mon" },
];

export function ProfessionalsSection() {
  const { heroImage, copy } = useCmsPage();
  return (
    <section id="professionals" className="scroll-mt-20 border-t border-border">
      <div className="mx-auto max-w-7xl px-5 py-24 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <div className="label-mono text-accent">B2B · White label</div>
            <h1 className="mt-4 text-4xl font-medium leading-tight sm:text-5xl lg:text-6xl"><CmsText field="skingrad-for-professionals">SkinGrad for Professionals</CmsText></h1>
            <p className="mt-5 max-w-lg text-muted-foreground">
              <CmsText field="a-white-label-skin-consultation-tool">A white-label skin consultation tool for spas, salons, facialists, skincare retailers and beauty brands. Give every client a beautiful, data-led consultation under your own brand.</CmsText>
            </p>
            <img src={heroImage.url || spa} alt={heroImage.url ? heroImage.alt : "Therapist reviewing SkinGrad results with a client"} style={heroImage.url ? { objectPosition: heroImage.position } : undefined} referrerPolicy="no-referrer" width={1280} height={864} loading="lazy" className="mt-8 aspect-[3/2] w-full rounded-lg border border-border object-cover" />
          </div>
          <ul className="grid content-start gap-px self-start overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2">
            {BENEFITS.map(([t, d], i) => (
              <li key={t} className={`bg-background p-5 ${i === BENEFITS.length - 1 ? "sm:col-span-2" : ""}`}>
                <div className="font-mono text-[11px] text-primary">0{i + 1}</div>
                <div className="mt-2 font-medium">{copy[`benefit-${i + 1}-title`] || t}</div>
                <p className="mt-1 text-sm text-muted-foreground">{copy[`benefit-${i + 1}-body`] || d}</p>
              </li>
            ))}
          </ul>
        </div>

        <DashboardPreview />
        {import.meta.env["VITE_DEMO_REQUESTS_BY_EMAIL"] === "false" ? <DemoForm /> : <DemoContact />}
      </div>
    </section>
  );
}

function DashboardPreview() {
  const trend = [62, 64, 63, 67, 69, 68, 72, 74, 73, 76, 78, 77];
  const max = 100;
  return (
    <div className="mt-16 overflow-hidden rounded-lg border border-border bg-card">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border px-5 py-3 sm:flex sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="size-2.5 shrink-0 rounded-full bg-accent" />
          <span className="min-w-0 text-sm font-medium">Lumière Spa · Staff dashboard</span>
        </div>
        <span className="label-mono text-muted-foreground">Preview</span>
      </div>
      <div className="grid gap-px bg-border lg:grid-cols-[1.2fr_1fr_1fr]">
        <div className="bg-card p-5">
          <div className="label-mono mb-4 text-muted-foreground">Recent consultations</div>
          <ul className="space-y-3">
            {CLIENTS.map((c) => (
              <li key={c.n} className="grid grid-cols-[1fr_auto_auto] items-center gap-4 text-sm">
                <div>
                  <div>{c.n}</div>
                  <div className="text-xs text-muted-foreground">{c.t}</div>
                </div>
                <span className="text-xs text-muted-foreground">{c.d}</span>
                <span className="w-10 text-right font-mono text-primary">{c.s}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="bg-card p-5">
          <div className="label-mono mb-4 text-muted-foreground">Avg. client score · 12 weeks</div>
          <svg viewBox="0 0 120 60" className="h-36 w-full" aria-label="Rising average score trend">
            <defs>
              <linearGradient id="trend" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.4" />
                <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={`M0,60 ${trend.map((v, i) => `L${(i / (trend.length - 1)) * 120},${60 - ((v - 50) / (max - 50)) * 60}`).join(" ")} L120,60 Z`} fill="url(#trend)" />
            <path d={trend.map((v, i) => `${i ? "L" : "M"}${(i / (trend.length - 1)) * 120},${60 - ((v - 50) / (max - 50)) * 60}`).join(" ")} fill="none" stroke="var(--primary)" strokeWidth="1" />
          </svg>
          <div className="mt-2 flex justify-between text-xs text-muted-foreground"><span>+15 pts</span><span>148 clients</span></div>
        </div>
        <div className="space-y-3 bg-card p-5">
          <div className="label-mono mb-1 text-muted-foreground">Top signal trends</div>
          {[["Hydration", 71], ["Radiance", 76], ["Tone", 66], ["Texture", 69]].map(([k, v]) => (
            <div key={k as string}>
              <div className="mb-1 flex justify-between text-sm"><span>{k}</span><span className="font-mono">{v}</span></div>
              <SignalBar value={v as number} />
            </div>
          ))}
          <div className="label-mono pt-3 text-muted-foreground">Most recommended</div>
          <div className="text-sm">Barrier Cloud Cream · Deep Dew Serum</div>
        </div>
      </div>
    </div>
  );
}

function DemoContact() {
  const email = useSiteSettings().supportEmail || SUPPORT_EMAIL;
  return (
    <section id="demo" className="mt-16 border-t border-border pt-16">
      <h3 className="font-serif text-4xl"><CmsText field="request-a-demo">Request a demo</CmsText></h3>
      <p className="mt-3 max-w-lg text-muted-foreground">
        <CmsText field="email-us-with-your-business-name">Email us with your business name and a short note about how you’d use SkinGrad.</CmsText>
      </p>
      <Button asChild variant="scan" size="lg" className="mt-6">
        <a href={`mailto:${email}?subject=SkinGrad%20professional%20demo`}>
          <Send /> <CmsText field="email-us-to-request-a-demo">Email us to request a demo</CmsText>
        </a>
      </Button>
    </section>
  );
}

function DemoForm() {
  const submit = useServerFn(submitDemoRequest);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting }, reset } = useForm<z.input<typeof demoSchema>, unknown, DemoInput>({
    resolver: zodResolver(demoSchema),
    defaultValues: { businessType: "Spa" },
  });

  const onSubmit = async (data: DemoInput) => {
    setErr(null);
    try {
      await submit({ data });
      setDone(true);
      reset();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong.");
    }
  };

  return (
    <div id="demo" className="mt-16 grid gap-10 border-t border-border pt-16 lg:grid-cols-[1fr_1.4fr]">
      <div>
        <h3 className="font-serif text-4xl"><CmsText field="request-a-demo-2">Request a demo</CmsText></h3>
        <p className="mt-3 max-w-sm text-muted-foreground"><CmsText field="tell-us-about-your-business-and">Tell us about your business and we'll show you SkinGrad in your brand.</CmsText></p>
      </div>
      {done ? (
        <div role="status" className="flex items-start gap-4 rounded-lg border border-primary/40 bg-primary/5 p-6">
          <CheckCircle2 className="mt-0.5 size-6 text-primary" />
          <div>
            <div className="font-medium">Thanks — your request is in.</div>
            <p className="mt-1 text-sm text-muted-foreground"><CmsText field="our-team-will-be-in-touch">Our team will be in touch soon.</CmsText></p>
            <Button variant="link" className="mt-2 h-auto p-0" onClick={() => setDone(false)}>Send another request</Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-5 sm:grid-cols-2">
          <Field id="fullName" label="Full name" error={errors.fullName?.message}><Input id="fullName" autoComplete="name" {...register("fullName")} /></Field>
          <Field id="businessName" label="Business name" error={errors.businessName?.message}><Input id="businessName" autoComplete="organization" {...register("businessName")} /></Field>
          <Field id="businessType" label="Business type" error={errors.businessType?.message}>
            <select id="businessType" {...register("businessType")} className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm">
              {["Spa", "Salon", "Facialist", "Skincare retailer", "Beauty brand", "Other"].map((o) => <option key={o} className="bg-popover">{o}</option>)}
            </select>
          </Field>
          <Field id="workEmail" label="Work email" error={errors.workEmail?.message}><Input id="workEmail" type="email" autoComplete="email" {...register("workEmail")} /></Field>
          <Field id="phone" label="Phone number" error={errors.phone?.message}><Input id="phone" type="tel" autoComplete="tel" {...register("phone")} /></Field>
          <Field id="locations" label="Number of locations" error={errors.locations?.message}><Input id="locations" type="number" min={1} {...register("locations")} /></Field>
          <Field id="monthlyConsultations" label="Approx. monthly consultations" className="sm:col-span-2">
            <select id="monthlyConsultations" {...register("monthlyConsultations")} className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm">
              {["Under 50", "50–200", "200–500", "500–1,000", "1,000+"].map((o) => <option key={o} className="bg-popover">{o}</option>)}
            </select>
          </Field>
          <Field id="message" label="Message" className="sm:col-span-2" error={errors.message?.message}><Textarea id="message" rows={4} {...register("message")} /></Field>
          <div className="sm:col-span-2">
            <label className="flex items-start gap-3 text-sm text-muted-foreground">
              <input type="checkbox" {...register("consent")} className="mt-1 size-4 accent-[var(--primary)]" />
              I agree to SkinGrad contacting me about this demo request.
            </label>
            {errors.consent && <p className="mt-1 text-xs text-destructive">{errors.consent.message}</p>}
          </div>
          {err && <p role="alert" className="text-sm text-destructive sm:col-span-2">{err}</p>}
          <div className="sm:col-span-2">
            <Button type="submit" variant="scan" size="lg" disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="animate-spin" /> : <Send />} Request a Demo
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

function Field({ id, label, error, children, className }: { id: string; label: string; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <Label htmlFor={id} className="label-mono mb-2 block text-muted-foreground">{label}</Label>
      {children}
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}
