import { SITE_ORIGIN } from "@/lib/skin/site-origins";
import { loadCmsPage } from "./data";
import {
  EMPTY_PAGE,
  EMPTY_SETTINGS,
  PAGES,
  type CmsPage,
  type PageKey,
  type SiteSettings,
} from "./model";

type HeadMatch = { routeId: string; loaderData?: unknown };

export function settingsFromMatches(matches: HeadMatch[]): SiteSettings {
  return (
    (matches.find(({ routeId }) => routeId === "__root__")?.loaderData as
      SiteSettings | undefined) ?? EMPTY_SETTINGS
  );
}

export function cmsRoute(
  key: PageKey,
  title: string,
  description: string,
  socialTitle = title,
  socialDescription = description,
) {
  return {
    loader: ({ abortController }: { abortController: AbortController }) =>
      loadCmsPage(key, AbortSignal.any([abortController.signal, AbortSignal.timeout(2500)])),
    head: ({ loaderData, matches }: { loaderData?: CmsPage; matches: HeadMatch[] }) => {
      const page = loaderData ?? EMPTY_PAGE;
      const settings = settingsFromMatches(matches);
      const pageTitle = page.seoTitle || title;
      const summary =
        page.seoDescription || (key === "/" && settings.defaultDescription) || description;
      const image = page.socialImage || settings.defaultSocialImage;
      const indexable = PAGES[key].indexable && !page.noIndex;
      return {
        meta: [
          { title: pageTitle },
          { name: "description", content: summary },
          { property: "og:type", content: "website" },
          { property: "og:title", content: page.socialTitle || page.seoTitle || socialTitle },
          {
            property: "og:description",
            content:
              page.socialDescription ||
              page.seoDescription ||
              (key === "/" && settings.defaultDescription) ||
              socialDescription,
          },
          { name: "twitter:card", content: "summary_large_image" },
          ...(indexable
            ? [{ property: "og:url", content: `${SITE_ORIGIN}${key}` }]
            : [{ name: "robots", content: "noindex,follow" }]),
          ...(image
            ? [
                { property: "og:image", content: image },
                { name: "twitter:image", content: image },
              ]
            : []),
        ],
        links: indexable ? [{ rel: "canonical", href: `${SITE_ORIGIN}${key}` }] : [],
      };
    },
  };
}
