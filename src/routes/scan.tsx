import { CmsSections, CmsText } from "@/components/cms/published-content";
import { cmsRoute } from "@/lib/cms/route";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CameraOff,
  Check,
  CircleHelp,
  Glasses,
  ImageUp,
  Loader2,
  RefreshCw,
  ScanFace,
  Smile,
  Sun,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Corners, Disclaimer, Logo, SignalBar } from "@/components/skin/ui";
import {
  assessQuality,
  captureDisposition,
  type CheckStatus,
  type QualityReport,
} from "@/lib/skin/quality";
import { combineCaptures, maximumCaptures } from "@/lib/skin/combine-captures";
import type { StoredScan } from "@/lib/skin/store";
import { getAnalysisProvider } from "@/lib/skin/analysis";
import { useAuth } from "@/hooks/use-auth";
import { isMeasuredAnalysis } from "@/lib/skin/appearance-evidence";
import { saveScan } from "@/lib/skin/history";
import { addVisionEstimates } from "@/lib/skin/vision-client";
import { visionProvider } from "@/lib/skin/vision-schema";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/scan")({
  ...cmsRoute(
    "/scan",
    "Start your skin scan — SkinGrad",
    "Take a guided selfie or upload a photo to get your SkinGrad Score and cosmetic skin insights.",
    "Start your skin scan — SkinGrad",
    "Guided camera scan with lighting and positioning prompts.",
  ),
  component: ScanPage,
});

type Step = "consent" | "method" | "camera" | "review" | "analyzing" | "error";
type ErrKind = "denied" | "unsupported" | "upload" | "analysis";

const STAGES = [
  "Confirming image quality",
  "Analysing visible skin signals",
  "Preparing the report",
];

function ScanPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, loading: authLoading } = useAuth();
  const uploadId = useRef<string | null>(null);
  const scanOwner = useRef<string | null>(null);
  const pendingSave = useRef<StoredScan | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [cameraSession, setCameraSession] = useState(false);
  const analysisProvider = getAnalysisProvider();
  const signedIn = !!user && !user.is_anonymous;
  const [visionConsent, setVisionConsent] = useState<string>();
  const vision = useQuery({
    queryKey: ["vision-provider"],
    enabled: signedIn,
    queryFn: async () => {
      const response = await fetch("/api/analyze");
      if (!response.ok) return null;
      const data = await response.json();
      return visionProvider.safeParse(data?.provider).data ?? null;
    },
  });
  const visionChoice = user && vision.data ? `${user.id}:${vision.data}` : undefined;
  const [sharePhoto, setSharePhoto] = useState(false);
  const [step, setStep] = useState<Step>("consent");
  const [consent, setConsent] = useState(false);
  const [image, setImage] = useState<string | null>(null);
  const [quality, setQuality] = useState<QualityReport | null>(null);
  const [checking, setChecking] = useState(false);
  const [err, setErr] = useState<ErrKind | null>(null);
  const [stage, setStage] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  const fail = useCallback((k: ErrKind) => {
    setErr(k);
    setStep("error");
  }, []);

  const review = async (dataUrl: string) => {
    if (scanOwner.current !== user?.id) {
      pendingSave.current = null;
      uploadId.current = null;
    }
    if (scanOwner.current === user?.id && attempt >= maximumCaptures) return;
    setAttempt(scanOwner.current === user?.id ? attempt + 1 : 1);
    uploadId.current ??= crypto.randomUUID();
    scanOwner.current = user?.id ?? null;
    pendingSave.current = null;
    setImage(dataUrl);
    setQuality(null);
    setStep("review");
    setChecking(true);
    try {
      setQuality(await assessQuality(dataUrl));
    } catch {
      fail("upload");
    } finally {
      setChecking(false);
    }
  };

  const onFile = (f: File | undefined) => {
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size > 15 * 1024 * 1024)
      return fail("upload");
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const img = new Image();
        img.src = reader.result as string;
        await img.decode();
        const max = 1280;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.width * scale));
        c.height = Math.max(1, Math.round(img.height * scale));
        const ctx = c.getContext("2d");
        if (!ctx) throw new Error("Image unavailable");
        ctx.drawImage(img, 0, 0, c.width, c.height);
        review(c.toDataURL("image/jpeg", 0.9));
      } catch {
        fail("upload");
      }
    };
    reader.onerror = () => fail("upload");
    reader.readAsDataURL(f);
  };

  const usable =
    !!quality &&
    !quality.blocking &&
    quality.position.status === "pass" &&
    quality.angle.status === "pass";
  const needsRetake = quality && captureDisposition(quality, attempt, maximumCaptures) !== "accept";

  const analyze = async () => {
    if (
      !image ||
      !quality ||
      needsRetake ||
      !usable ||
      !uploadId.current ||
      authLoading ||
      !signedIn
    )
      return;
    const scanId = uploadId.current;
    setCameraSession(false);
    setStep("analyzing");
    setStage(0);
    const timer = setInterval(() => setStage((s) => Math.min(STAGES.length - 1, s + 1)), 550);
    try {
      if (!pendingSave.current) {
        const result = await analysisProvider.analyze({ imageDataUrl: image, quality });
        if (!isMeasuredAnalysis(result.provider) || !result.photo || !result.evidence) {
          throw new Error("Could not verify a facial analysis.");
        }
        const combined = combineCaptures([result], result);
        const enriched =
          visionChoice && visionConsent === visionChoice && vision.data && scanOwner.current
            ? await addVisionEstimates(combined, vision.data, scanOwner.current).catch(
                () => combined,
              )
            : combined;
        const { photo, evidence, ...savedResult } = enriched;
        pendingSave.current = {
          id: scanId,
          createdAt: result.analyzedAt,
          thumbnail: photo ?? "",
          result: savedResult,
          quality: { ...quality, evidence, report_photo_shared: sharePhoto },
        };
      }
      const id = await saveScan(pendingSave.current, queryClient, scanOwner.current);
      navigate({ to: "/results/$id", params: { id } });
    } catch {
      fail("analysis");
    } finally {
      clearInterval(timer);
    }
  };

  function restart() {
    setImage(null);
    setQuality(null);
    setErr(null);
    setAttempt(0);
    uploadId.current = null;
    pendingSave.current = null;
    setStep(cameraSession ? "camera" : "method");
  }

  function exitCamera() {
    if (step === "review" && checking) return;
    restart();
    setCameraSession(false);
    setStep("method");
  }

  function retake() {
    if (attempt >= maximumCaptures) {
      restart();
      return;
    }
    if (cameraSession) {
      setImage(null);
      setQuality(null);
      setStep("camera");
    } else {
      fileRef.current?.click();
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-14 items-center justify-between border-b border-border px-5">
        <Link to="/" aria-label="SkinGrad home">
          <Logo />
        </Link>
        <Button asChild variant="ghost" size="sm">
          <Link to="/">
            <X /> Close
          </Link>
        </Button>
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-8">
        <Stepper step={step} />

        {step === "consent" && (
          <section className="animate-rise space-y-8">
            <div>
              <h1 className="font-serif text-5xl">
                <CmsText field="before-we-scan">Before we scan</CmsText>
              </h1>
              <p className="mt-3 text-muted-foreground">
                Analyse visible texture and tone from a front-facing photo. This tool accepts one
                face only.
              </p>
            </div>

            {!authLoading && !signedIn && (
              <div className="space-y-3 rounded-lg border p-4">
                <p>Sign in with a registered account to take or upload a scan.</p>
                <Button asChild variant="scan">
                  <Link to="/auth">Sign in or create an account</Link>
                </Button>
              </div>
            )}
            <Button asChild variant="outline">
              <Link to="/demo">Try a sample or temporary photo preview</Link>
            </Button>
            {signedIn && (
              <>
                <label className="flex items-start gap-3 rounded-lg border border-border p-4">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-1 size-4 accent-[var(--primary)]"
                  />
                  <span className="text-sm">
                    I agree to SkinGrad analysing my photo on this device and saving the cropped
                    face preview and report to my account. I can delete saved scans.{" "}
                    <Link to="/privacy" className="text-primary underline underline-offset-4">
                      Privacy information
                    </Link>
                  </span>
                </label>
                <label className="flex items-start gap-3 rounded-lg border border-border p-4 text-sm">
                  <input
                    type="checkbox"
                    checked={sharePhoto}
                    onChange={(event) => setSharePhoto(event.target.checked)}
                    className="mt-1 size-4 accent-[var(--primary)]"
                  />
                  Include my cropped face preview in reports viewed or downloaded by authorised
                  SkinGrad CRM staff.
                </label>
                {vision.data && (
                  <label className="flex items-start gap-3 rounded-lg border border-border p-4 text-sm">
                    <input
                      type="checkbox"
                      className="mt-1 size-4 accent-primary"
                      checked={!!visionChoice && visionConsent === visionChoice}
                      onChange={(event) =>
                        setVisionConsent(event.target.checked ? visionChoice : undefined)
                      }
                    />
                    Send the cropped face from my final capture to {vision.data} for additional
                    cosmetic estimates (optional).
                  </label>
                )}
                <Disclaimer />
                <CmsSections />
                <Button
                  variant="scan"
                  size="lg"
                  disabled={!consent || authLoading}
                  onClick={() => setStep("method")}
                >
                  Continue
                </Button>
              </>
            )}
          </section>
        )}

        {step === "method" && (
          <section className="animate-rise space-y-8">
            <h1 className="font-serif text-5xl">
              <CmsText field="how-would-you-like-to-scan">How would you like to scan?</CmsText>
            </h1>
            <div className="grid gap-4 sm:grid-cols-2">
              <button
                onClick={() => {
                  setCameraSession(true);
                  setStep("camera");
                }}
                className="group rounded-lg border border-border p-6 text-left transition hover:border-primary"
              >
                <Camera className="size-7 text-primary" />
                <div className="mt-6 text-xl font-medium">Open Camera</div>
                <p className="mt-1 text-sm text-muted-foreground">
                  Guided selfie with lighting and position instructions.
                </p>
              </button>
              <button
                onClick={() => fileRef.current?.click()}
                className="group rounded-lg border border-border p-6 text-left transition hover:border-primary"
              >
                <ImageUp className="size-7 text-accent" />
                <div className="mt-6 text-xl font-medium">Upload Photo</div>
                <p className="mt-1 text-sm text-muted-foreground">
                  A clear, front-facing photo in natural light. JPG, PNG or WebP.
                </p>
              </button>
            </div>
          </section>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            onFile(file);
          }}
          aria-label="Upload a photo"
        />

        {cameraSession && (step === "camera" || step === "review") && (
          <CameraStep
            onCapture={review}
            onError={fail}
            onBack={exitCamera}
            attempt={step === "review" ? attempt : attempt + 1}
            preview={step === "review" ? (image ?? undefined) : undefined}
          />
        )}

        {step === "review" && image && (
          <section
            className={cn("animate-rise grid gap-6", cameraSession ? "mt-5" : "md:grid-cols-2")}
          >
            {!cameraSession && (
              <div className="relative overflow-hidden rounded-lg border border-border">
                <img
                  src={image}
                  alt="Your captured photo"
                  className="aspect-[3/4] w-full object-cover"
                />
                {checking && <div className="scan-beam animate-scan absolute inset-x-0 h-0.5" />}
                <Corners className="m-3" />
              </div>
            )}
            <div className={cn("space-y-4", cameraSession && "mx-auto w-full max-w-md")}>
              <h1 className="font-serif text-3xl">
                <CmsText field="photo-quality">Photo quality</CmsText>
              </h1>
              {!cameraSession && (
                <p className="text-sm text-muted-foreground">
                  Photo {attempt} of up to {maximumCaptures}
                </p>
              )}
              {checking || !quality ? (
                <p className="flex items-center gap-2 text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" /> Checking your photo…
                </p>
              ) : (
                <>
                  <QualityBanner q={quality} />
                  {quality.rgbQuality && (
                    <p className="text-sm text-muted-foreground">
                      Capture confidence · {quality.rgbQuality.confidence}. Use soft, even light and
                      avoid flash or glare. Photograph bare skin when practical.
                    </p>
                  )}
                  <ul className="divide-y divide-border border-y border-border">
                    <QRow
                      label="Lighting"
                      status={quality.lighting.status}
                      note={quality.lighting.note}
                    />
                    <QRow label="Focus" status={quality.focus.status} note={quality.focus.note} />
                    <QRow
                      label="Face positioning"
                      status={quality.position.status}
                      note={quality.position.note}
                    />
                    <QRow
                      label="Image angle"
                      status={quality.angle.status}
                      note={quality.angle.note}
                    />
                  </ul>
                  <div className="flex flex-wrap gap-3">
                    {needsRetake && (
                      <Button variant="outline" onClick={retake}>
                        <RefreshCw />{" "}
                        {attempt >= maximumCaptures
                          ? "Start again"
                          : cameraSession
                            ? "Retake photo"
                            : "Choose another photo"}
                      </Button>
                    )}
                    {!usable && (
                      <Button asChild variant="ghost">
                        <Link to="/demo">Explore a photo in demo mode</Link>
                      </Button>
                    )}
                    {!needsRetake && (
                      <Button variant="scan" onClick={analyze} disabled={!signedIn || authLoading}>
                        Generate skin report
                      </Button>
                    )}
                  </div>
                  {needsRetake && (
                    <p role="status" className="text-sm text-muted-foreground">
                      {attempt < maximumCaptures
                        ? `Take photo ${attempt + 1} of ${maximumCaptures} to improve capture quality.`
                        : "Start a new set of captures with even light and a centred, front-facing face."}
                    </p>
                  )}
                </>
              )}
            </div>
          </section>
        )}

        {step === "analyzing" && (
          <section
            className="animate-rise mx-auto w-full max-w-md space-y-8 py-10 text-center"
            aria-live="polite"
          >
            <div className="relative mx-auto size-40">
              {image && (
                <img src={image} alt="" className="size-40 rounded-full object-cover opacity-70" />
              )}
              <div className="absolute inset-0 rounded-full border border-dashed border-primary/60" />
              <div className="absolute inset-3 rounded-full border border-primary/30" />
              <div className="scan-beam animate-scan absolute inset-x-4 h-0.5" />
            </div>
            <ol className="space-y-3 text-left">
              {STAGES.map((s, i) => (
                <li
                  key={s}
                  className={cn(
                    "flex items-center gap-3 text-sm transition",
                    i > stage && "text-muted-foreground/50",
                  )}
                >
                  {i < stage ? (
                    <Check className="size-4 text-signal" />
                  ) : i === stage ? (
                    <Loader2 className="size-4 animate-spin text-primary" />
                  ) : (
                    <span className="size-4" />
                  )}
                  {s}
                </li>
              ))}
            </ol>
            <SignalBar value={((stage + 1) / STAGES.length) * 100} />
          </section>
        )}

        {step === "error" && err && (
          <ErrorState
            kind={err}
            onRetry={err === "analysis" ? () => setStep("review") : exitCamera}
          />
        )}
      </main>
    </div>
  );
}

function Stepper({ step }: { step: Step }) {
  const order: Step[] = ["consent", "method", "camera", "review", "analyzing"];
  const idx = step === "error" ? 1 : order.indexOf(step);
  const labels = ["Consent", "Method", "Capture", "Review", "Analyse"];
  return (
    <ol className="mb-10 grid grid-cols-5 gap-2" aria-label="Scan progress">
      {labels.map((l, i) => (
        <li key={l}>
          <div className={cn("h-0.5 rounded-full", i <= idx ? "bg-gradient-signal" : "bg-muted")} />
          <div
            className={cn(
              "label-mono mt-2 hidden sm:block",
              i <= idx ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {l}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function CameraStep({
  onCapture,
  onError,
  onBack,
  attempt,
  preview,
}: {
  onCapture: (d: string) => void;
  onError: (k: ErrKind) => void;
  onBack: () => void;
  attempt: number;
  preview?: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [light, setLight] = useState<"low" | "ok" | "bright">("ok");
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) {
      onError("unsupported");
      return;
    }
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 1600 } },
        audio: false,
      })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        streamRef.current = s;
        if (videoRef.current) {
          videoRef.current.srcObject = s;
          videoRef.current
            .play()
            .then(() => setReady(true))
            .catch(() => setReady(true));
        }
      })
      .catch((e: DOMException) => {
        if (!cancelled)
          onError(
            e?.name === "NotAllowedError" || e?.name === "SecurityError" ? "denied" : "unsupported",
          );
      });
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [onError]);

  // Live lighting indicator
  useEffect(() => {
    if (!ready) return;
    const c = document.createElement("canvas");
    c.width = 32;
    c.height = 32;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    const id = setInterval(() => {
      const v = videoRef.current;
      if (!v?.videoWidth || !v.videoHeight) return;
      ctx.drawImage(v, 0, 0, 32, 32);
      const d = ctx.getImageData(0, 0, 32, 32).data;
      let t = 0;
      for (let i = 0; i < d.length; i += 4) t += (d[i] + d[i + 1] + d[i + 2]) / 3;
      const b = t / (d.length / 4);
      setLight(b < 70 ? "low" : b > 215 ? "bright" : "ok");
    }, 500);
    return () => clearInterval(id);
  }, [ready]);

  const capture = useCallback(() => {
    const v = videoRef.current;
    if (!v?.videoWidth || !v.videoHeight) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.translate(c.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(v, 0, 0);
    onCapture(c.toDataURL("image/jpeg", 0.9));
  }, [onCapture]);

  return (
    <section className="animate-rise space-y-5">
      <div className="relative mx-auto aspect-[3/4] max-h-[58dvh] w-full max-w-md overflow-hidden rounded-lg border border-border bg-ink">
        <video
          ref={videoRef}
          playsInline
          muted
          className="h-full w-full -scale-x-100 object-cover"
          aria-label="Live camera preview"
        />
        {preview && (
          <img
            src={preview}
            alt="Captured photo preview"
            className="absolute inset-0 size-full object-cover"
          />
        )}
        {!preview && (
          <svg viewBox="0 0 100 133" className="absolute inset-0 h-full w-full" aria-hidden>
            <defs>
              <mask id="oval">
                <rect width="100" height="133" fill="white" />
                <ellipse cx="50" cy="60" rx="32" ry="44" fill="black" />
              </mask>
            </defs>
            <rect width="100" height="133" fill="black" opacity="0.5" mask="url(#oval)" />
            <ellipse
              cx="50"
              cy="60"
              rx="32"
              ry="44"
              fill="none"
              stroke={light === "ok" ? "var(--signal)" : "var(--warn)"}
              strokeWidth="0.6"
              strokeDasharray="2 1.5"
            />
          </svg>
        )}
        {!preview && <div className="scan-beam animate-scan absolute inset-x-0 h-0.5 opacity-60" />}
        <div className="absolute inset-x-3 top-3 flex justify-between gap-2">
          <span
            className={cn(
              "flex items-center gap-1.5 rounded-md bg-background/75 px-2 py-1 text-xs backdrop-blur",
              light === "ok" ? "text-signal" : "text-warn",
            )}
          >
            <Sun className="size-3.5" />{" "}
            {light === "ok"
              ? "Lighting good"
              : light === "low"
                ? "Too dark — find more light"
                : "Too bright — avoid direct light"}
          </span>
          <span className="rounded-md bg-background/75 px-2 py-1 text-xs text-muted-foreground backdrop-blur">
            Photo {attempt} of up to {maximumCaptures}
          </span>
        </div>
        {!ready && (
          <div className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">
            <Loader2 className="animate-spin" />
          </div>
        )}
        {!preview && (
          <p className="absolute inset-x-0 bottom-4 text-center text-sm font-medium text-primary-foreground drop-shadow">
            Fit your face inside the oval
          </p>
        )}
      </div>
      {!preview && (
        <>
          <ul className="mx-auto grid max-w-md grid-cols-3 gap-2 text-center text-xs text-muted-foreground">
            <li className="flex flex-col items-center gap-1.5">
              <ScanFace className="size-4 text-primary" /> Face the camera
            </li>
            <li className="flex flex-col items-center gap-1.5">
              <Smile className="size-4 text-primary" /> Neutral expression
            </li>
            <li className="flex flex-col items-center gap-1.5">
              <Glasses className="size-4 text-primary" /> Remove glasses
            </li>
          </ul>
          <div className="flex justify-center gap-3">
            <Button variant="outline" onClick={onBack}>
              <ArrowLeft /> Back
            </Button>
            <Button variant="scan" size="lg" onClick={capture} disabled={!ready}>
              <Camera /> Capture
            </Button>
          </div>
        </>
      )}
    </section>
  );
}

function QualityBanner({ q }: { q: QualityReport }) {
  if (q.blocking === "blurred")
    return (
      <Banner
        icon={RefreshCw}
        tone="fail"
        t="Your photo looks blurred"
        d="Hold steady and retake for a clearer image."
      />
    );
  if (q.blocking === "low-resolution")
    return (
      <Banner
        icon={ImageUp}
        tone="fail"
        t="Image resolution is too low"
        d="Use a photo at least 480 pixels wide and 480 pixels tall."
      />
    );
  if (q.blocking === "overexposed")
    return (
      <Banner
        icon={Sun}
        tone="fail"
        t="Image is overexposed"
        d="Use soft light and retake the photo."
      />
    );
  if (q.blocking === "angle")
    return (
      <Banner
        icon={ScanFace}
        tone="fail"
        t="Retake facing the camera"
        d="Look straight ahead and keep your head level."
      />
    );
  if (q.blocking === "framing")
    return (
      <Banner
        icon={ScanFace}
        tone="fail"
        t="Centre your face"
        d="Move closer and keep your entire face inside the guide."
      />
    );
  if (q.blocking === "no-face")
    return (
      <Banner
        icon={CircleHelp}
        tone="fail"
        t="No face detected"
        d="Make sure your whole face is visible and centred, then retake."
      />
    );
  if (q.blocking === "multiple-faces")
    return (
      <Banner
        icon={Users}
        tone="fail"
        t="More than one face"
        d="Please scan one person at a time."
      />
    );
  if (q.blocking === "too-dark")
    return (
      <Banner
        icon={Sun}
        tone="fail"
        t="Image is too dark"
        d="Face a window or soft lamp and retake for more consistent appearance."
      />
    );
  if (q.overall === "fair")
    return (
      <Banner
        icon={AlertTriangle}
        tone="warn"
        t="Usable, but could be better"
        d="Check that your whole face is front-facing and evenly lit before continuing."
      />
    );
  return <Banner icon={Check} tone="pass" t="Looks great" d="Your photo is ready for analysis." />;
}

function Banner({
  icon: I,
  tone,
  t,
  d,
}: {
  icon: typeof Check;
  tone: "pass" | "warn" | "fail";
  t: string;
  d: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        "flex gap-3 rounded-md border p-4",
        tone === "pass"
          ? "border-signal/40 bg-signal/5"
          : tone === "warn"
            ? "border-warn/40 bg-warn/5"
            : "border-destructive/40 bg-destructive/5",
      )}
    >
      <I
        className={cn(
          "mt-0.5 size-5 shrink-0",
          tone === "pass" ? "text-signal" : tone === "warn" ? "text-warn" : "text-destructive",
        )}
      />
      <div>
        <div className="font-medium">{t}</div>
        <p className="text-sm text-muted-foreground">{d}</p>
      </div>
    </div>
  );
}

function QRow({ label, status, note }: { label: string; status: CheckStatus; note: string }) {
  const map = {
    pass: ["GOOD", "text-signal"],
    warn: ["FAIR", "text-warn"],
    fail: ["RETAKE", "text-destructive"],
    unverified: ["UNVERIFIED", "text-muted-foreground"],
  } as const;
  return (
    <li className="flex items-start justify-between gap-4 py-3">
      <div>
        <div className="text-sm">{label}</div>
        <div className="text-xs text-muted-foreground">{note}</div>
      </div>
      <span className={cn("font-mono text-xs", map[status][1])}>{map[status][0]}</span>
    </li>
  );
}

function ErrorState({ kind, onRetry }: { kind: ErrKind; onRetry: () => void }) {
  const content = {
    denied: {
      icon: CameraOff,
      t: "Camera access is off",
      d: "Allow camera access in your browser settings, or upload a photo instead.",
    },
    unsupported: {
      icon: CameraOff,
      t: "Camera not available",
      d: "This device or browser doesn't support the live camera. You can upload a photo instead.",
    },
    upload: {
      icon: ImageUp,
      t: "We couldn't use that file",
      d: "Please upload a JPG, PNG or WebP image under 15 MB.",
    },
    analysis: {
      icon: AlertTriangle,
      t: "Could not complete the scan",
      d: "Your scan may not have saved. Return to the photo review and try again.",
    },
  }[kind];
  return (
    <section className="animate-rise mx-auto max-w-md space-y-6 py-10 text-center" role="alert">
      <content.icon className="mx-auto size-10 text-warn" />
      <div>
        <h1 className="font-serif text-4xl">{content.t}</h1>
        <p className="mt-2 text-muted-foreground">{content.d}</p>
      </div>
      <Button variant="scan" onClick={onRetry}>
        Try again
      </Button>
    </section>
  );
}
