import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

const count = z.number().int().nonnegative();
const totalsSchema = z.object({
  customers: z
    .object({ registered_users: count, saved_scans: count, demo_scans: count })
    .nullable(),
  partners: z.object({ total: count, active: count, inventory_items: count, live_offers: count }),
});

export function DashboardTotals({ operatorId }: { operatorId: string }) {
  const totals = useQuery({
    queryKey: ["cms-dashboard-totals", operatorId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("cms_dashboard_totals", {});
      if (error) throw error;
      return totalsSchema.parse(data);
    },
  });

  if (totals.isPending)
    return (
      <p role="status" className="mt-6 text-sm">
        Loading account and partner totals…
      </p>
    );
  if (totals.isError)
    return (
      <p role="alert" className="mt-6 text-sm">
        Could not load account and partner totals.
      </p>
    );
  const { customers, partners } = totals.data;
  return (
    <div className="mt-6 grid gap-4 lg:grid-cols-2">
      <section className="rounded-lg border bg-card p-4">
        <h2 className="font-serif text-2xl">
          <Link to="/admin" search={{ section: "users" }}>
            Users and saved scans
          </Link>
        </h2>
        {customers ? (
          <>
            <Stats
              section="users"
              values={[
                ["Registered accounts", customers.registered_users],
                ["Saved scans", customers.saved_scans],
                ["Demo scans", customers.demo_scans],
              ]}
            />
            <p className="mt-3 text-xs text-muted-foreground">
              Saved scans include demo scans linked to accounts. Guest scans stay on the device
              until moved.
            </p>
          </>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">
            Customer data access is required to see user and scan totals.
          </p>
        )}
      </section>
      <section className="rounded-lg border bg-card p-4">
        <h2 className="font-serif text-2xl">
          <Link to="/admin" search={{ section: "partners" }}>
            Partner inventory
          </Link>
        </h2>
        <Stats
          section="partners"
          values={[
            ["Partners", partners.total],
            ["Active partners", partners.active],
            ["Inventory items", partners.inventory_items],
            ["Live offers", partners.live_offers],
          ]}
        />
      </section>
    </div>
  );
}

function Stats({ values, section }: { values: [string, number][]; section: "users" | "partners" }) {
  return (
    <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {values.map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs text-muted-foreground">
            <Link to="/admin" search={{ section }} className="block rounded-md p-2 hover:bg-muted">
              {label}
              <span className="mt-1 block font-serif text-3xl text-foreground">
                {value.toLocaleString()}
              </span>
            </Link>
          </dt>
          <dd className="sr-only">{value.toLocaleString()}</dd>
        </div>
      ))}
    </dl>
  );
}
