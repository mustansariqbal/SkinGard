import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { isCloudConfigured } from "@/integrations/supabase/availability";

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isCloudConfigured()) {
      setLoading(false);
      return;
    }
    let active = true;
    let version = 0;
    let activeUserId: string | undefined;
    const load = async (u: User | null) => {
      if (!active) return;
      const current = ++version;
      if (u?.id !== activeUserId) {
        activeUserId = u?.id;
        setIsAdmin(false);
        setLoading(Boolean(u));
      }
      // Session refreshes recheck the role without unmounting the same user's editor.
      setUser(u);
      try {
        if (u) {
          const { data } = await supabase.from("user_roles").select("role").eq("user_id", u.id);
          if (active && version === current) setIsAdmin(!!data?.some((r) => r.role === "admin"));
        }
      } catch {
        // Leave admin access disabled if the role cannot be checked.
      } finally {
        if (active && version === current) setLoading(false);
      }
    };
    let authEventReceived = false;
    void supabase.auth.getUser().then(
      ({ data }) => {
        if (!authEventReceived) void load(data.user);
      },
      () => {
        if (!authEventReceived) void load(null);
      },
    );
    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      if (_e === "INITIAL_SESSION") return;
      authEventReceived = true;
      setTimeout(() => void load(session?.user ?? null), 0);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return { user, isAdmin, loading };
}
