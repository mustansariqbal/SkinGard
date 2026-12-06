import { supabase } from "@/integrations/supabase/client";
import { computeOverall, type AnalysisResult } from "./analysis";
import { visionResponse, type VisionProvider } from "./vision-schema";
import type { SignalKey } from "./signals";

export async function addVisionEstimates(
  analysis: AnalysisResult,
  provider: VisionProvider,
  userId: string,
): Promise<AnalysisResult> {
  if (!analysis.photo || !analysis.evidence?.rgb) return analysis;
  const { data } = await supabase.auth.getSession();
  const session = data.session;
  if (!session || session.user.id !== userId) return analysis;
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ photo: analysis.photo, metrics: analysis.evidence.rgb, provider, consent: true }),
    signal: AbortSignal.timeout(19_000),
  });
  if (!response.ok) return analysis;
  const parsed = visionResponse.safeParse(await response.json());
  if (!parsed.success || parsed.data.provider !== provider) return analysis;
  const scores = { ...parsed.data.scores };
  delete scores.texture;
  delete scores.tone;
  if (!Object.keys(scores).length) return analysis;
  const signals = { ...analysis.signals, ...scores };
  return { ...analysis, signals, overall: computeOverall(signals), evidence: {
    ...analysis.evidence, vision: provider, visionSignals: Object.keys(scores) as SignalKey[],
  } };
}
