import { z } from "zod";

export const PAGES = {
  "/": { label: "Home", indexable: true },
  "/about": { label: "About", indexable: true },
  "/contact": { label: "Contact", indexable: true },
  "/faq": { label: "FAQs", indexable: true },
  "/privacy": { label: "Privacy policy", indexable: true },
  "/terms": { label: "Terms and conditions", indexable: true },
  "/professionals": { label: "For professionals", indexable: true },
  "/products": { label: "Product catalogue", indexable: true },
  "/recommendations": { label: "Ingredient recommendations", indexable: true },
  "/scan": { label: "Skin scan", indexable: true },
  "/progress": { label: "My scans", indexable: false },
  "/auth": { label: "Account", indexable: false },
  "/results/$id": { label: "Scan results template", indexable: false },
} as const;

export type PageKey = keyof typeof PAGES;
export type DocumentKey = PageKey | "settings";
export const PAGE_KEYS = Object.keys(PAGES) as PageKey[];
export const IMAGE_TYPES = "image/jpeg,image/png,image/webp,image/avif,image/gif";
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MEDIA_BUCKET = "cms-media";

const httpsUrl = z
  .string()
  .trim()
  .max(2048)
  .url()
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password;
    } catch {
      return false;
    }
  }, "Enter an HTTPS URL.");
const optionalUrl = z.union([z.literal(""), httpsUrl]).default("");
const line = z.string().trim().max(160).default("");
const paragraph = z.string().trim().max(1000).default("");

export const imageSchema = z.object({
  url: optionalUrl,
  alt: line,
  aspect: z.enum(["original", "wide", "square", "portrait"]).default("original"),
  position: z.enum(["center", "top", "bottom", "left", "right"]).default("center"),
});

const blockSchema = z.object({
  id: z.string().uuid(),
  title: line,
  body: z.string().trim().max(7000).default(""),
  image: imageSchema.default({}),
  linkLabel: line,
  linkUrl: z
    .union([
      optionalUrl,
      z
        .string()
        .max(2048)
        .regex(/^\/(?!\/)[^\\\s]*$/),
    ])
    .default(""),
});

export const pageSchema = z.object({
  copy: z.record(z.string().regex(/^[a-z0-9-]+$/), z.string().trim().max(7000)).default({}),
  heroImage: imageSchema.default({}),
  blocks: z.array(blockSchema).max(18).default([]),
  seoTitle: line,
  seoDescription: paragraph,
  socialTitle: line,
  socialDescription: paragraph,
  socialImage: optionalUrl,
  noIndex: z.boolean().default(false),
});

const trackingId = z
  .string()
  .trim()
  .regex(/^(|G-[A-Z0-9]{4,20})$/, "Enter a GA4 ID such as G-XXXXXXXXXX.")
  .default("");
export const settingsSchema = z.object({
  siteName: line,
  footerTagline: line,
  headerScanLabel: line,
  headerProgressLabel: line,
  navigationLabels: z
    .record(z.enum(["experience", "intelligence", "products", "professionals"]), line)
    .default({}),
  brandPalette: z.enum(["original", "plum", "slate"]).default("original"),
  supportEmail: z.union([z.literal(""), z.string().trim().max(254).email()]).default(""),
  logoUrl: optionalUrl,
  faviconUrl: optionalUrl,
  defaultSocialImage: optionalUrl,
  defaultDescription: paragraph,
  announcement: paragraph,
  gaMeasurementId: trackingId,
  searchConsoleVerification: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_-]{0,128}$/, "Enter the Google verification token.")
    .default(""),
});

export type CmsPage = z.infer<typeof pageSchema>;
export type SiteSettings = z.infer<typeof settingsSchema>;
export type CmsImage = z.infer<typeof imageSchema>;
export type CmsBlock = z.infer<typeof blockSchema>;

export const EMPTY_PAGE = pageSchema.parse({});
export const EMPTY_SETTINGS = settingsSchema.parse({});
export const SUPPORT_EMAIL = "hello@skingard.com";
