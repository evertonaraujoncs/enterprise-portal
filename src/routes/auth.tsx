import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar · Portal da Empresa" },
      { name: "description", content: "Entre ou crie sua conta no Portal da Empresa." },
      { property: "og:title", content: "Entrar · Portal da Empresa" },
      { property: "og:description", content: "Entre ou crie sua conta no Portal da Empresa." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function GoogleLogo() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function AuthPage() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function social(provider: "google" | "lovable") {
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin + "/auth" });
    if (result.error) {
      toast.error("Não foi possível entrar. Tente novamente.");
      setBusy(false);
      return;
    }
    if (result.redirected) return;
    navigate({ to: "/portal" });
  }

  async function onSignIn(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: String(f.get("email")),
      password: String(f.get("password")),
    });
    setBusy(false);
    if (error) {
      toast.error(error.message.includes("confirm") ? "Confirme seu e-mail antes de entrar." : "E-mail ou senha incorretos.");
      return;
    }
    navigate({ to: "/portal" });
  }

  async function onSignUp(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email"));
    const password = String(f.get("password"));
    if (password.length < 8) {
      toast.error("A senha precisa ter pelo menos 8 caracteres.");
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin + "/portal", data: { full_name: String(f.get("name")).trim() } },
    });
    setBusy(false);
    if (error) {
      toast.error(error.message.includes("registered") ? "Este e-mail já tem conta. Entre com ele." : "Não foi possível criar a conta.");
      return;
    }
    if (data.session) navigate({ to: "/portal" });
    else setSentTo(email);
  }

  async function onForgot(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email"));
    setBusy(true);
    await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
    setBusy(false);
    toast.success("Se o e-mail tiver conta, enviamos um link para criar uma nova senha.");
    setMode("signin");
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <h1 className="text-2xl font-semibold">Portal da Empresa</h1>
        <p className="mb-6 text-muted-foreground">Entre com sua conta ou crie uma nova.</p>
        <div className="rounded-lg border bg-card p-6 shadow-xs">
          {sentTo ? (
            <div className="space-y-3 text-center">
              <h2 className="text-lg font-semibold">Confirme seu e-mail</h2>
              <p className="text-sm text-muted-foreground">
                Enviamos um link para <strong>{sentTo}</strong>. Abra-o para ativar sua conta.
              </p>
              <Button variant="outline" onClick={() => { setSentTo(null); setMode("signin"); }}>
                Voltar para entrar
              </Button>
            </div>
          ) : mode === "forgot" ? (
            <form onSubmit={onForgot} className="space-y-4">
              <h2 className="text-lg font-semibold">Esqueci minha senha</h2>
              <div className="space-y-2">
                <Label htmlFor="forgot-email">E-mail</Label>
                <Input id="forgot-email" name="email" type="email" required autoComplete="email" />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>Enviar link</Button>
              <Button type="button" variant="link" className="w-full" onClick={() => setMode("signin")}>Voltar</Button>
            </form>
          ) : (
            <>
              <div className="grid gap-2">
                <Button type="button" variant="outline" disabled={busy} onClick={() => social("google")}
                  className="border-[#747775] bg-white text-[#1F1F1F] hover:bg-white/90 hover:text-[#1F1F1F]">
                  <GoogleLogo /> Continuar com Google
                </Button>
                <Button type="button" variant="outline" disabled={busy} onClick={() => social("lovable")}>
                  <LovableMark /> Continuar com Lovable
                </Button>
              </div>
              <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" /> ou com e-mail <span className="h-px flex-1 bg-border" />
              </div>
              <Tabs value={mode} onValueChange={(v) => setMode(v as "signin" | "signup")}>
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="signin">Entrar</TabsTrigger>
                  <TabsTrigger value="signup">Criar conta</TabsTrigger>
                </TabsList>
                <TabsContent value="signin">
                  <form onSubmit={onSignIn} className="mt-4 space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="in-email">E-mail</Label>
                      <Input id="in-email" name="email" type="email" required autoComplete="email" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="in-password">Senha</Label>
                      <Input id="in-password" name="password" type="password" required autoComplete="current-password" />
                    </div>
                    <Button type="submit" className="w-full" disabled={busy}>Entrar</Button>
                    <Button type="button" variant="link" className="w-full" onClick={() => setMode("forgot")}>Esqueci minha senha</Button>
                  </form>
                </TabsContent>
                <TabsContent value="signup">
                  <form onSubmit={onSignUp} className="mt-4 space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="up-name">Nome completo</Label>
                      <Input id="up-name" name="name" required autoComplete="name" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="up-email">E-mail</Label>
                      <Input id="up-email" name="email" type="email" required autoComplete="email" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="up-password">Senha</Label>
                      <Input id="up-password" name="password" type="password" required minLength={8} autoComplete="new-password" />
                    </div>
                    <Button type="submit" className="w-full" disabled={busy}>Criar conta</Button>
                  </form>
                </TabsContent>
              </Tabs>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
