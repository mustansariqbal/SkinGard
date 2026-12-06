import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function usePartnerOffers(enabled: boolean) {
  return useQuery({
    queryKey: ["partner-offers"],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("partner_offers")
        .select("*")
        .order("partner_name")
        .order("id");
      if (error) throw error;
      return data;
    },
  });
}
