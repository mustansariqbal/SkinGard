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
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [magicLink, setMagicLink] = useState(false);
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
        options: { emailRedirectTo: window.location.origin + "/progress" },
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

  async function emailSignInLink() {
    const address = schema.shape.email.safeParse(email);
    if (!address.success) { setErr("Enter your account email."); return; }
    setBusy(true);
    setErr(null);
    const { error } = await supabase.auth.signInWithOtp({
      email: address.data,
      options: { shouldCreateUser: false, emailRedirectTo: window.location.origin + "/progress" },
    });
    setBusy(false);
    if (error) { setErr("Could not send a sign-in link. Try again or sign in with your password."); return; }
    setMagicLink(true);
    setSent(true);
  }

  return (
    <div className="grid min-h-screen place-items-center px-5 py-12">
      <div className="w-full max-w-sm">
        <Link to="/" aria-label="SkinGrad home"><Logo /></Link>
        {!configured ? (
          <div className="mt-10 space-y-4">
            <h1 className="font-serif text-4xl"><CmsText field="sign-in-unavailable">Sign-in unavailable</CmsText></h1>
            <p className="text-muted-foreground">Sign-in is temporarily unavailable. Try again later to access saved reports.</p>
            <Button asChild><Link to="/progress">View my scans</Link></Button>
          </div>
        ) : sent ? (
          <div className="mt-10 space-y-4" role="status">
            <MailCheck className="size-8 text-primary" />
            <h1 className="font-serif text-4xl"><CmsText field="check-your-email">Check your email</CmsText></h1>
            {magicLink ? <p className="text-muted-foreground">Check your email for your SkinGrad sign-in link.</p> : <p className="text-muted-foreground"><CmsText field="we-ve-sent-a-confirmation-link">We've sent a confirmation link to</CmsText> {email}<CmsText field="open-it-to-finish-creating-your">. Open it to finish creating your account.</CmsText></p>}
          </div>
        ) : (
          <>
            <h1 className="mt-10 font-serif text-4xl">{mode === "signin" ? (copy["welcome-back"] || "Welcome back") : (copy["create-your-account"] || "Create your account")}</h1>
            <p className="mt-2 text-sm text-muted-foreground"><CmsText field="save-scans-and-track-your-skin">Save scans and track your skin over time.</CmsText></p>
            <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
              <div><Label htmlFor="email" className="label-mono mb-2 block text-muted-foreground">Email</Label><Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
              <div><Label htmlFor="password" className="label-mono mb-2 block text-muted-foreground">Password</Label><Input id="password" type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
              {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
              <Button type="submit" variant="scan" className="w-full" disabled={busy}>{busy && <Loader2 className="animate-spin" />}{mode === "signin" ? "Sign in" : "Create account"}</Button>
              {mode === "signin" && <Button type="button" variant="outline" className="w-full" disabled={busy} onClick={() => void emailSignInLink()}>Email me a sign-in link</Button>}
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
