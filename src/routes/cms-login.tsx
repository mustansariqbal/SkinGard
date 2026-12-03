import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowUpRight, Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/skin/ui";
import { isCloudConfigured } from "@/integrations/supabase/availability";
import { supabase } from "@/integrations/supabase/client";
import { SITE_ORIGIN } from "@/lib/skin/site-origins";

export const Route = createFileRoute("/cms-login")({
  head: () => ({
    meta: [{ title: "CMS sign-in — SkinGrad" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: CmsLogin,
});

function CmsLogin() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    setError("");
    setBusy(true);

    try {
      if (!isCloudConfigured()) throw new Error("CMS sign-in is currently unavailable.");
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: String(fields.get("email") ?? "").trim(),
        password: String(fields.get("password") ?? ""),
      });
      if (signInError) throw signInError;
      await navigate({ to: "/admin", search: { section: "dashboard" }, replace: true });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Sign-in failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-5 py-12">
      <div className="w-full max-w-md">
        <a href={SITE_ORIGIN} aria-label="SkinGrad website">
          <Logo />
        </a>
        <section className="mt-8 rounded-lg border border-border bg-card p-6 sm:p-8">
          <h1 className="font-serif text-4xl">CMS sign-in</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Sign in with an approved SkinGrad administrator account.
          </p>
          <form className="mt-6 space-y-4" method="post" onSubmit={signIn}>
            <div className="space-y-2">
              <Label htmlFor="cms-email">Email</Label>
              <Input id="cms-email" name="email" type="email" autoComplete="username" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cms-password">Password</Label>
              <Input
                id="cms-password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
              />
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" variant="scan" disabled={busy} className="w-full">
              {busy && <Loader2 className="animate-spin" aria-hidden="true" />} Sign in
            </Button>
          </form>
        </section>
        <a
          href={`${SITE_ORIGIN}/auth`}
          className="mt-4 inline-flex items-center gap-1 text-sm text-primary hover:underline"
        >
          Manage your SkinGrad sign-in <ArrowUpRight className="size-4" aria-hidden="true" />
        </a>
      </div>
    </main>
  );
}
