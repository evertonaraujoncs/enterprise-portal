import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

export const ROLE_LABELS = {
  master: "Master",
  lider: "Líder de setor",
  comum: "Usuário comum",
} as const;

export type AppRole = keyof typeof ROLE_LABELS;

export const myProfileQuery = queryOptions({
  queryKey: ["my-profile"],
  queryFn: async () => {
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) throw new Error("Sessão expirada");
    const uid = auth.user.id;
    const [{ data: profile, error }, { data: roles }] = await Promise.all([
      supabase.from("profiles").select("id, full_name, email, sector_id, sectors(name)").eq("id", uid).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", uid),
    ]);
    if (error) throw error;
    const role: AppRole = (roles?.[0]?.role as AppRole | undefined) ?? "comum";
    return {
      id: uid,
      fullName: profile?.full_name ?? auth.user.email ?? "",
      email: profile?.email ?? auth.user.email ?? "",
      sectorName: profile?.sectors?.name ?? null,
      role,
    };
  },
});
