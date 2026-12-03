import { supabase } from "@/integrations/supabase/client";

export const inciCatalogueKey = ["inci-catalogue"];

export async function readInciCatalogue(publishedOnly: boolean) {
  const query = supabase.from("inci_products").select("*").order("brand").order("name");
  const { data, error } = await (publishedOnly ? query.eq("status", "published") : query);
  if (error) throw error;
  return data;
}
