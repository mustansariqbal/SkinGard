import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const demoSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your name").max(100),
  businessName: z.string().trim().min(2, "Please enter your business name").max(120),
  businessType: z.enum(["Spa", "Salon", "Facialist", "Skincare retailer", "Beauty brand", "Other"]),
  workEmail: z.string().trim().email("Enter a valid work email").max(255),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  locations: z.preprocess((v) => (v === "" || v == null || Number.isNaN(v) ? undefined : Number(v)), z.number().int().min(1).max(10000).optional()),
  monthlyConsultations: z.string().max(40).optional(),
  message: z.string().trim().max(1000).optional().or(z.literal("")),
  consent: z.literal(true, { errorMap: () => ({ message: "Please agree to be contacted" }) }),
});
export type DemoInput = z.infer<typeof demoSchema>;

export const submitDemoRequest = createServerFn({ method: "POST" })
  .validator((d: unknown) => demoSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("demo_requests").insert({
      full_name: data.fullName,
      business_name: data.businessName,
      business_type: data.businessType,
      work_email: data.workEmail,
      phone: data.phone || null,
      locations: data.locations ?? null,
      monthly_consultations: data.monthlyConsultations || null,
      message: data.message || null,
    });
    if (error) throw new Error("Could not save your request. Please try again.");
    return { ok: true };
  });
