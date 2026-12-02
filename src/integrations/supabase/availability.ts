export function isCloudConfigured() {
  const serverEnv = typeof process === "undefined" ? undefined : process.env;
  return Boolean(
    (import.meta.env["VITE_SUPABASE_URL"] || serverEnv?.["SUPABASE_URL"]) &&
    (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] || serverEnv?.["SUPABASE_PUBLISHABLE_KEY"]),
  );
}
