import { CmsText, SupportContact, useSiteSettings } from "@/components/cms/published-content";
import { cmsRoute } from "@/lib/cms/route";
import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalPage, type ReadingSection } from "@/components/skin/info-page";

export const Route = createFileRoute("/privacy")({
  ...cmsRoute(
    "/privacy",
    "Privacy Policy — SkinGrad",
    "How SkinGrad handles scan photos, account information, account activity and visitor analytics.",
  ),
  component: PrivacyPage,
});

const sections: ReadingSection[] = [
  {
    id: "overview",
    title: "Our approach to privacy",
    content: (
      <p>
        SkinGrad provides cosmetic photo guidance. For privacy questions or requests, email{" "}
        <SupportContact /> or visit <Link to="/contact">Contact us</Link>.
      </p>
    ),
  },
  {
    id: "information",
    title: "Accounts and scans",
    content: (
      <>
        <p>
          New scans require a registered account. Photo checks and appearance estimates run in your
          browser. SkinGrad saves the cropped face preview, scan date, capture checks, scores and
          observations with your account. The full photo is not stored by this scan flow.
        </p>
        <p>
          Authorised CRM staff can review your saved scores, account details, favourites and partner
          purchase history. They can see and download the cropped face preview only if you choose to
          share it on that scan.
        </p>
        <p>
          Temporary previews in the demonstration stay in your browser and are cleared when you
          leave the page. If optional vision analysis is configured and you enable it for an account
          scan, SkinGrad sends the cropped face from the final capture to the provider named on the
          consent screen for additional cosmetic estimates.
        </p>
        <p>
          SkinGrad keeps your selected skin preference and saved products with your account.
          Purchase records supplied by partners can include an order reference, purchase date,
          product, quantity, amount and status. Professional enquiries include the contact details
          you submit.
        </p>
      </>
    ),
  },
  {
    id: "analytics",
    title: "Activity and hosting",
    content: (
      <>
        <p>
          Account activity in the CRM is drawn from existing records such as registrations,
          sign-ins, saved scans, favourites and partner purchases. SkinGrad does not record your
          precise location or per-user IP history for that activity view.
        </p>
        <p>
          Cloudflare delivers the site. A managed database and authentication service stores
          accounts and saved scans. The browser downloads a face-landmark model to perform checks on
          the device. Skincare retailer links open external sites with their own privacy policies.
        </p>
      </>
    ),
  },
  {
    id: "choices",
    title: "Your choices and retention",
    content: (
      <>
      <p>
        Delete individual reports from <Link to="/progress">My scans</Link>. Clearing browser
        storage removes legacy device-only history but does not remove account scans. For account
        deletion or other privacy requests, contact <SupportContact />.
      </p>
      <p>
        If you opt in under My scans, future texture and tone scores increment research totals in
        score bands. Those totals contain no individual reports, images, account identifiers or
        timestamps. Turning the setting off stops future contributions.
      </p>
      </>
    ),
  },
];

function PrivacyPage() {
  const { gaMeasurementId } = useSiteSettings();
  const visibleSections = gaMeasurementId
    ? [
        ...sections,
        {
          id: "optional-google-analytics",
          title: "Optional Google Analytics",
          content: (
            <p>
              If you allow analytics, Google Analytics uses cookies to measure visits to selected
              public information pages. You can decline or change your choice using Analytics
              preferences on those pages. Our site does not intentionally send scan photos, results
              or account identifiers through this integration.
            </p>
          ),
        },
      ]
    : sections;
  return (
    <LegalPage
      title={<CmsText field="title">{"Privacy Policy"}</CmsText>}
      intro={
        <CmsText field="intro">
          {
            "Your skin is personal. Here is how the current SkinGrad experience handles your information."
          }
        </CmsText>
      }
      sections={visibleSections}
    />
  );
}
