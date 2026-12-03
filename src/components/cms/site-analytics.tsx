import { Link, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SITE_ORIGIN } from "@/lib/skin/site-origins";
import { useSiteSettings } from "./published-content";

const consentDeniedByBrowser = () =>
  (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;

const TRACKED_PAGES = new Set([
  "/",
  "/about",
  "/contact",
  "/faq",
  "/privacy",
  "/terms",
  "/professionals",
  "/products",
]);
type Consent = "allowed" | "denied";
type AnalyticsWindow = Window & {
  dataLayer?: IArguments[];
  gtag?: (...args: unknown[]) => void;
  [key: `ga-disable-G-${string}`]: boolean | undefined;
};

export function SiteAnalytics() {
  const { gaMeasurementId: id } = useSiteSettings();
  const pathname = useLocation({
    select: (location) => (location.searchStr ? "" : location.pathname.replace(/\/+$/, "") || "/"),
  });
  const [choice, setChoice] = useState<Consent | null>();
  const [choosing, setChoosing] = useState(false);
  const eligible = !!id && TRACKED_PAGES.has(pathname);
  const storageKey = `skingrad.analytics.${id}`;

  useEffect(() => {
    if (!id) return;
    try {
      const stored = window.localStorage.getItem(storageKey);
      setChoice(stored === "allowed" || stored === "denied" ? stored : null);
    } catch {
      setChoice(null);
    }
  }, [id, storageKey]);

  useEffect(() => {
    if (!eligible || choice !== "allowed" || consentDeniedByBrowser()) return;
    // No scan, auth, recommendation or results URLs are sent.
    const browser: AnalyticsWindow = window as unknown as AnalyticsWindow;
    const flag = `ga-disable-${id}` as `ga-disable-G-${string}`;
    browser[flag] = false;
    if (!document.getElementById(`analytics-${id}`)) {
      browser.dataLayer ??= [];
      browser.gtag ??= function () {
        browser.dataLayer?.push(arguments);
      };
      browser.gtag("js", new Date());
      browser.gtag("config", id, {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        page_referrer: SITE_ORIGIN,
        page_location: `${SITE_ORIGIN}${pathname}`,
      });
      const script = document.createElement("script");
      script.id = `analytics-${id}`;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
      script.referrerPolicy = "no-referrer";
      script.async = true;
      document.head.append(script);
    }
    browser.gtag?.("event", "page_view", {
      send_to: id,
      page_referrer: SITE_ORIGIN,
      page_location: `${SITE_ORIGIN}${pathname}`,
    });
    return () => {
      browser[flag] = true;
    };
  }, [choice, eligible, id, pathname]);

  if (!eligible || choice === undefined || consentDeniedByBrowser()) return null;

  function changeConsent(next: Consent) {
    try {
      window.localStorage.setItem(storageKey, next);
    } catch {
      /* Keep the choice in this tab. */
    }
    setChoice(next);
    setChoosing(false);
  }

  if (choice && !choosing) {
    return (
      <button
        type="button"
        className="fixed bottom-4 right-4 z-40 rounded-full border bg-card px-3 py-2 text-xs shadow-sm"
        onClick={() => setChoosing(true)}
      >
        Analytics preferences
      </button>
    );
  }

  return (
    <section
      aria-label="Analytics preferences"
      className="fixed inset-x-4 bottom-4 z-[60] max-w-md rounded-xl border bg-card p-5 shadow-xl sm:left-auto"
    >
      <h2 className="font-semibold">Optional analytics</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Allow Google Analytics to measure visits to public information pages. You can change your
        choice at any time.{" "}
        <Link to="/privacy" className="underline">
          Privacy policy
        </Link>
      </p>
      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        <button
          type="button"
          className="rounded-md border px-3 py-2"
          onClick={() => changeConsent("denied")}
        >
          Decline analytics
        </button>
        <button
          type="button"
          className="rounded-md bg-primary px-3 py-2 text-primary-foreground"
          onClick={() => changeConsent("allowed")}
        >
          Allow analytics
        </button>
      </div>
    </section>
  );
}
