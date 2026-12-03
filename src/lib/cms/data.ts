import { supabase } from "@/integrations/supabase/client";
import { isCloudConfigured } from "@/integrations/supabase/availability";
import type { Json } from "@/integrations/supabase/types";
import {
  EMPTY_PAGE,
  EMPTY_SETTINGS,
  pageSchema,
  settingsSchema,
  type DocumentKey,
  type PageKey,
} from "./model";

async function publishedDocument(key: DocumentKey, signal: AbortSignal) {
  if (!isCloudConfigured()) return null;
  try {
    const { data, error } = await supabase
      .from("cms_documents")
      .select("data")
      .eq("key", key)
      .eq("stage", "published")
      .abortSignal(signal)
      .maybeSingle();
    return error ? null : data?.data;
  } catch {
    return null;
  }
}

export async function loadCmsPage(key: PageKey, signal: AbortSignal) {
  const result = pageSchema.safeParse(await publishedDocument(key, signal));
  return result.success ? result.data : EMPTY_PAGE;
}

export async function loadSiteSettings(signal: AbortSignal) {
  const result = settingsSchema.safeParse(await publishedDocument("settings", signal));
  return result.success ? result.data : EMPTY_SETTINGS;
}

export async function readEditorialDocument(key: DocumentKey) {
  const { data, error } = await supabase
    .from("cms_documents")
    .select("data, stage, revision, updated_at")
    .eq("key", key);
  if (error) throw error;
  return {
    draft: data.find((row) => row.stage === "draft"),
    published: data.find((row) => row.stage === "published"),
  };
}

export async function saveEditorialDocument(
  key: DocumentKey,
  data: Json,
  revision: string | null,
  publish: boolean,
) {
  const { data: savedRevision, error } = await supabase.rpc("cms_save_document", {
    document_key: key,
    document_data: data,
    expected_revision: revision,
    publish,
  });
  if (error) throw error;
  return savedRevision;
}
