import { CmsSections, CmsText, useCmsPage } from "@/components/cms/published-content";
import { cmsRoute } from "@/lib/cms/route";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/skin/ui";
import { supabase } from "@/integrations/supabase/client";
import { isCloudConfigured } from "@/integrations/supabase/availability";
import { lovable } from "@/integrations/lovable/index";

export const Route = createFileRoute("/auth")({
  ...cmsRoute("/auth", "Sign in — SkinGrad", "Sign in or create a SkinGrad account to save your scan history.", "Sign in — SkinGrad", "Save and track your skin scans over time."),
  component: AuthPage,
});

const schema = z.object({
  email: z.string().trim().email("Enter a valid email").max(255),
  password: z.string().min(8, "At least 8 characters").max(72),
});

function AuthPage() {
  const { copy } = useCmsPage();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [insights, setInsights] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [configured] = useState(isCloudConfigured);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const parsed = schema.safeParse({ email, password });
    if (!parsed.success) return setErr(parsed.error.issues[0].message);
    setBusy(true);
    if (mode === "signup") {
      const { error } = await supabase.auth.signUp({
        email, password,
        options: { emailRedirectTo: window.location.origin + "/progress", data: { insights_consent: insights } },
      });
      setBusy(false);
      if (error) return setErr(error.message);
      setSent(true);
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) return setErr(error.message);
      navigate({ to: "/progress" });
    }
  };

  const google = async () => {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin + "/progress" });
    if (r.error) setErr(r.error.message ?? "Google sign-in failed");
    else if (!r.redirected) navigate({ to: "/progress" });
  };

  return (
    <div className="grid min-h-screen place-items-center px-5 py-12">
      <div className="w-full max-w-sm">
        <Link to="/" aria-label="SkinGrad home"><Logo /></Link>
        {!configured ? (
          <div className="mt-10 space-y-4">
            <h1 className="font-serif text-4xl"><CmsText field="sign-in-unavailable">Sign-in unavailable</CmsText></h1>
            <p className="text-muted-foreground"><CmsText field="you-can-still-try-a-demo">You can still try a demo scan and view results saved on this device.</CmsText></p>
            <Button asChild><Link to="/progress">View my scans</Link></Button>
          </div>
        ) : sent ? (
          <div className="mt-10 space-y-4" role="status">
            <MailCheck className="size-8 text-primary" />
            <h1 className="font-serif text-4xl"><CmsText field="check-your-email">Check your email</CmsText></h1>
            <p className="text-muted-foreground"><CmsText field="we-ve-sent-a-confirmation-link">We've sent a confirmation link to</CmsText> {email}<CmsText field="open-it-to-finish-creating-your">. Open it to finish creating your account.</CmsText></p>
          </div>
        ) : (
          <>
            <h1 className="mt-10 font-serif text-4xl">{mode === "signin" ? (copy["welcome-back"] || "Welcome back") : (copy["create-your-account"] || "Create your account")}</h1>
            <p className="mt-2 text-sm text-muted-foreground"><CmsText field="save-scans-and-track-your-skin">Save scans and track your skin over time.</CmsText></p>
            <Button variant="outline" className="mt-8 w-full" onClick={google}>Continue with Google</Button>
            <div className="label-mono my-6 text-center text-muted-foreground">or</div>
            <form onSubmit={submit} className="space-y-4" noValidate>
              <div><Label htmlFor="email" className="label-mono mb-2 block text-muted-foreground">Email</Label><Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
              <div><Label htmlFor="password" className="label-mono mb-2 block text-muted-foreground">Password</Label><Input id="password" type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
              {mode === "signup" && (
                <label className="flex items-start gap-3 rounded-md border border-border p-3 text-sm">
                  <input type="checkbox" checked={insights} onChange={(e) => setInsights(e.target.checked)} className="mt-1 size-4 accent-[var(--primary)]" />
                  <span><span className="font-medium">Help improve recommendations (optional).</span> <span className="text-muted-foreground">Share anonymised scan scores — never your photo, name or email — to improve SkinGrad. You can change this later.</span></span>
                </label>
              )}
              {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
              <Button type="submit" variant="scan" className="w-full" disabled={busy}>{busy && <Loader2 className="animate-spin" />}{mode === "signin" ? "Sign in" : "Create account"}</Button>
            </form>
            <p className="mt-6 text-center text-sm text-muted-foreground">
              {mode === "signin" ? "New to SkinGrad?" : "Already have an account?"}{" "}
              <button className="text-primary underline underline-offset-4" onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setErr(null); }}>
                {mode === "signin" ? "Create an account" : "Sign in"}
              </button>
            </p>
          </>
        )}
        <CmsSections />
      </div>
    </div>
  );
}
