import { Link, createFileRoute } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Portal da Empresa" },
      { name: "description", content: "Arquivos, chat e equipes da empresa em um só lugar." },
      { property: "og:title", content: "Portal da Empresa" },
      { property: "og:description", content: "Arquivos, chat e equipes da empresa em um só lugar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <div className="flex min-h-dvh flex-col bg-sidebar text-sidebar-foreground">
      <header className="flex items-center justify-between px-6 py-5">
        <span className="text-lg font-semibold text-white">Portal da Empresa</span>
        <Button asChild variant="outline" className="border-sidebar-border bg-transparent text-white hover:bg-sidebar-accent hover:text-white">
          <Link to="/auth">Entrar</Link>
        </Button>
      </header>
      <main className="mx-auto flex max-w-2xl flex-1 flex-col justify-center px-6 pb-20">
        <h1 className="text-4xl font-semibold leading-tight text-white md:text-5xl">
          Arquivos, conversas e equipes da empresa em um só lugar.
        </h1>
        <p className="mt-4 text-lg opacity-85">
          Compartilhe documentos com todos, com um setor ou com pessoas escolhidas, e converse nos canais do seu time.
        </p>
        <div className="mt-8 flex gap-3">
          <Button asChild size="lg">
            <Link to="/auth">Criar conta ou entrar</Link>
          </Button>
          <Button asChild size="lg" variant="ghost" className="text-white hover:bg-sidebar-accent hover:text-white">
            <Link to="/portal">Ir para o portal</Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
