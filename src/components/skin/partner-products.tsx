import { useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isCloudConfigured } from "@/integrations/supabase/availability";
import { formatAmount } from "@/lib/cms/operations/partner-data";
import { inciSourceUrl } from "@/lib/skin/inci";
import { inciCatalogueKey, readInciCatalogue } from "@/lib/skin/inci-catalogue";
import { usePartnerOffers } from "@/lib/skin/partner-offers";

export function PartnerProducts() {
  const configured = isCloudConfigured();
  const offers = usePartnerOffers(configured);
  const labels = useQuery({
    queryKey: [...inciCatalogueKey, "published"],
    queryFn: () => readInciCatalogue(true),
    enabled: configured && !!offers.data?.length,
  });
  const products = (labels.data ?? []).flatMap((product) => {
    const retailers = (offers.data ?? []).flatMap((offer) => {
      const url = inciSourceUrl(offer.retailer_url);
      return product.id === offer.inci_product_id && url ? [{ ...offer, url }] : [];
    });
    return retailers.length ? [{ product, retailers }] : [];
  });
  const pending = configured && (offers.isPending || (!!offers.data?.length && labels.isPending));
  const error = offers.isError || labels.isError;

  return (
    <section className="mt-10" aria-labelledby="partner-products">
      <h2 id="partner-products" className="font-serif text-3xl">
        Partner products
      </h2>
      {pending ? (
        <p role="status" className="mt-2 text-sm text-muted-foreground">
          Loading partner products…
        </p>
      ) : error || !configured ? (
        <p role="status" className="mt-2 text-sm text-muted-foreground">
          Partner products are temporarily unavailable.
        </p>
      ) : products.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          No in-stock partner listings are available right now.
        </p>
      ) : (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map(({ product, retailers }) => (
            <li key={product.id} className="min-w-0 rounded-lg border bg-card p-5">
              <p className="label-mono text-primary">
                {product.brand} · {product.kind}
              </p>
              <h3 className="mt-1 font-serif text-2xl">{product.name}</h3>
              <details className="my-3 text-sm">
                <summary className="cursor-pointer font-medium">Full ingredient list</summary>
                <p className="mt-2 break-words text-muted-foreground">{product.inci}</p>
              </details>
              <ul className="space-y-2 border-t pt-3">
                {retailers.map((offer) => (
                  <li key={offer.id}>
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="h-auto min-h-9 max-w-full whitespace-normal text-left"
                    >
                      <a href={offer.url} target="_blank" rel="noreferrer">
                        {offer.partner_name}
                        {offer.price_minor === null
                          ? ""
                          : ` · ${formatAmount(offer.price_minor, offer.currency)}`}
                        <ExternalLink aria-hidden="true" />
                      </a>
                    </Button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
