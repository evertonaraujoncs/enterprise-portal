import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate, type ErrorComponentProps } from "@tanstack/react-router";
import { FileText, LogOut, MessageSquare, Shield } from "lucide-react";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { ROLE_LABELS, myProfileQuery } from "@/lib/profile";

export const Route = createFileRoute("/_authenticated/portal")({
  head: () => ({
    meta: [
      { title: "Início · Portal da Empresa" },
      { name: "description", content: "Sua área no Portal da Empresa." },
      { property: "og:title", content: "Início · Portal da Empresa" },
      { property: "og:description", content: "Sua área no Portal da Empresa." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(myProfileQuery),
  component: Portal,
  errorComponent: ({ error }: ErrorComponentProps) => (
    <div className="p-8 text-destructive">Não foi possível carregar seu perfil: {error.message}</div>
  ),
  notFoundComponent: () => <div className="p-8">Página não encontrada.</div>,
});

function Portal() {
  const { data: me } = useSuspenseQuery(myProfileQuery);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const tabs = [
    { label: "Arquivos", icon: FileText },
    { label: "Chat", icon: MessageSquare },
    ...(me.role === "master" ? [{ label: "Administração", icon: Shield }] : []),
  ];

  return (
    <div className="flex min-h-dvh flex-col-reverse md:flex-row">
      <nav className="flex shrink-0 items-center gap-1 bg-sidebar p-2 text-sidebar-foreground md:w-56 md:flex-col md:items-stretch md:p-4">
        <div className="hidden px-2 pb-4 text-lg font-semibold text-white md:block">Portal da Empresa</div>
        {tabs.map((t, i) => (
          <span
            key={t.label}
            className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm ${i === 0 ? "bg-sidebar-accent text-white md:shadow-[inset_3px_0_var(--sidebar-primary)]" : ""}`}
          >
            <t.icon className="size-4" /> {t.label}
          </span>
        ))}
        <div className="ml-auto border-sidebar-border md:mt-auto md:ml-0 md:border-t md:pt-3">
          <div className="hidden px-2 text-sm md:block">
            <div className="font-medium text-white">{me.fullName}</div>
            <div className="opacity-80">
              {ROLE_LABELS[me.role]} · {me.sectorName ?? "Sem setor"}
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={signOut}
            className="mt-2 w-full border-sidebar-border bg-transparent text-sidebar-foreground hover:bg-sidebar-accent hover:text-white"
          >
            <LogOut className="size-4" /> Sair
          </Button>
        </div>
      </nav>
      <main className="min-w-0 flex-1 p-6 md:p-8">
        <h1 className="text-2xl font-semibold">Olá, {me.fullName.split(" ")[0]}</h1>
        <p className="mt-1 text-muted-foreground">
          Você entrou como <strong>{ROLE_LABELS[me.role]}</strong>
          {me.sectorName ? ` no setor ${me.sectorName}` : ""}.
        </p>
        {!me.sectorName && (
          <div className="mt-6 rounded-lg border bg-card p-4 text-sm">
            Você ainda não tem um setor. Um usuário Master pode definir seu setor na Administração.
          </div>
        )}
        <div className="mt-6 rounded-lg border bg-card p-4 text-sm text-muted-foreground">
          As áreas de Arquivos, Chat e Administração serão ligadas ao banco de dados na próxima etapa.
        </div>
      </main>
    </div>
  );
}
