import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Menu, ScanFace, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSiteSettings } from "@/components/cms/published-content";
import { Disclaimer, Logo } from "./ui";

const NAV = [
  { key: "experience", href: "/#how", label: "The experience" },
  { key: "intelligence", href: "/#score", label: "Skin intelligence" },
  { key: "products", href: "/products", label: "Ingredients & care" },
  { key: "professionals", href: "/professionals", label: "For Professionals" },
] as const;

function SiteBrand() {
  const settings = useSiteSettings();
  if (settings.logoUrl) return <img src={settings.logoUrl} alt={settings.siteName || "SkinGrad"} className="max-h-11 max-w-40 object-contain object-left" referrerPolicy="no-referrer" />;
  return settings.siteName ? <span className="font-serif text-2xl">{settings.siteName}</span> : <Logo />;
}

export function SiteHeader() {
  const settings = useSiteSettings();
  const [open, setOpen] = useState(false);
  const nav = NAV.map((link) => ({ ...link, label: settings.navigationLabels[link.key] || link.label }));
  const progressLabel = settings.headerProgressLabel || "My scans";
  const scanLabel = settings.headerScanLabel || "Start scan";
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/90 backdrop-blur-xl">
      {settings.announcement && <p className="bg-secondary px-5 py-2 text-center text-sm text-secondary-foreground">{settings.announcement}</p>}
      <div className="mx-auto grid h-20 max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 sm:flex sm:justify-between lg:px-8">
        <Link to="/" aria-label={`${settings.siteName || "SkinGrad"} home`} className="min-w-0">
          <SiteBrand />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-7 text-sm text-muted-foreground lg:flex">
          {nav.map((n) => (
            n.href === "/professionals" ? <Link key={n.href} to="/professionals" className="transition-colors hover:text-foreground">{n.label}</Link> : <a key={n.href} href={n.href} className="transition-colors hover:text-foreground">
              {n.label}
            </a>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <Link to="/progress" className="hidden px-3 text-sm text-muted-foreground hover:text-foreground sm:inline">
            {progressLabel}
          </Link>
          <Button asChild variant="scan" size="sm" className="h-9 px-4">
            <Link to="/scan">
               <ScanFace /> {scanLabel}
            </Link>
          </Button>
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X /> : <Menu />}
          </Button>
        </div>
      </div>
      {open && (
        <nav aria-label="Mobile" className="border-t border-border px-5 py-3 lg:hidden">
          {[...nav, { href: "/progress", label: progressLabel }].map((n) => (
            n.href === "/professionals" ? <Link key={n.href} to="/professionals" onClick={() => setOpen(false)} className="block py-2.5 text-sm text-muted-foreground hover:text-foreground">{n.label}</Link> : <a key={n.href} href={n.href} onClick={() => setOpen(false)} className="block py-2.5 text-sm text-muted-foreground hover:text-foreground">
              {n.label}
            </a>
          ))}
          <Link to="/about" onClick={() => setOpen(false)} className="block py-2.5 text-sm text-muted-foreground hover:text-foreground">About us</Link>
          <Link to="/contact" onClick={() => setOpen(false)} className="block py-2.5 text-sm text-muted-foreground hover:text-foreground">Contact us</Link>
          <Link to="/faq" onClick={() => setOpen(false)} className="block py-2.5 text-sm text-muted-foreground hover:text-foreground">FAQs</Link>
        </nav>
      )}
    </header>
  );
}

export function SiteFooter() {
  const settings = useSiteSettings();
  return (
    <footer className="border-t border-border">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 lg:grid-cols-[1fr_2fr] lg:px-8">
        <div className="space-y-3">
          <SiteBrand />
          <p className="text-sm text-muted-foreground">{settings.footerTagline || "Understand your skin in seconds."}</p>
        </div>
        <div className="space-y-6">
          <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm text-muted-foreground">
            <Link to="/scan" className="hover:text-foreground">Start a scan</Link>
            <Link to="/products" className="hover:text-foreground">Product matching</Link>
            <Link to="/recommendations" className="hover:text-foreground">Ingredient recommendations</Link>
            <Link to="/progress" className="hover:text-foreground">My scans</Link>
            <Link to="/professionals" className="hover:text-foreground">For professionals</Link>
          </div>
          <nav aria-label="Company and legal" className="flex flex-wrap gap-x-8 gap-y-3 border-t border-border pt-5 text-sm text-muted-foreground">
            <Link to="/about" className="hover:text-foreground">About us</Link>
            <Link to="/contact" className="hover:text-foreground">Contact us</Link>
            <Link to="/faq" className="hover:text-foreground">FAQs</Link>
            <Link to="/privacy" className="hover:text-foreground">Privacy Policy</Link>
            <Link to="/terms" className="hover:text-foreground">Terms & Conditions</Link>
          </nav>
          <Disclaimer className="max-w-3xl" />
          <p className="label-mono text-muted-foreground/70">© {new Date().getFullYear()} {settings.siteName || "SkinGrad"}</p>
        </div>
      </div>
    </footer>
  );
}
