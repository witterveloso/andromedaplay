import { createFileRoute, useNavigate, Navigate, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff } from "lucide-react";
import { signupWithInvitation } from "@/lib/auth-access.functions";
import loginDesktop from "@/assets/andromeda-login-desktop.png.asset.json";
import { GalaxyScene } from "@/components/home/galaxy-scene";
import homeCss from "@/components/home/home-v3.css?url";
import loginCss from "@/components/home/login-v3.css?url";

type LoginSearch = { mode?: "signin" | "signup"; email?: string };

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): LoginSearch => ({
    mode: search.mode === "signup" ? "signup" : "signin",
    email: typeof search.email === "string" ? search.email : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Entrar — Andromeda Play" },
      { name: "description", content: "Acesse sua conta na Andromeda Play." },
      { property: "og:image", content: loginDesktop.url },
    ],
    links: [
      { rel: "stylesheet", href: homeCss },
      { rel: "stylesheet", href: loginCss },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600&family=Geist+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&display=swap",
      },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { session, loading, isAdmin, isExpert, isStudent } = useAuth();
  const navigate = useNavigate();
  const search = Route.useSearch();
  const signupFn = useServerFn(signupWithInvitation);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSubmitting, setForgotSubmitting] = useState(false);
  const [signupOpen, setSignupOpen] = useState(false);

  const dest = isAdmin ? "/admin" : isExpert ? "/expert" : isStudent ? "/aluno" : null;

  useEffect(() => {
    if (search.mode === "signup") setSignupOpen(true);
    if (search.email) setEmail(search.email.trim().toLowerCase());
  }, [search.mode, search.email]);

  useEffect(() => {
    if (!loading && session && dest) navigate({ to: dest });
  }, [loading, session, dest, navigate]);

  const redirecting = !loading && !!session && !!dest;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || redirecting) return;
    const scene = new GalaxyScene(cv, cardRef.current, { cx: 0.68, cy: 0.5 });
    scene.start();
    return () => scene.stop();
  }, [redirecting]);

  if (redirecting) return <Navigate to={dest} />;

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) return;
    setSubmitting(true);
    const { error } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
    setSubmitting(false);
    if (error) return toast.error(error.message);
    toast.success("Login realizado");
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    setSubmitting(true);
    try {
      await signupFn({ data: { email: normalizedEmail, password, full_name: name } });
      const { error: signErr } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });
      if (signErr) throw signErr;
      toast.success("Conta criada com sucesso");
      setSignupOpen(false);
    } catch (err: any) {
      toast.error(err?.message ?? "Falha ao criar conta");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault();
    setForgotSubmitting(true);
    await supabase.auth.resetPasswordForEmail(forgotEmail, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setForgotSubmitting(false);
    toast.success("Se este e-mail estiver cadastrado, enviaremos as instruções.");
    setForgotOpen(false);
    setForgotEmail("");
  }

  return (
    <main className="ah al">
      <canvas ref={canvasRef} className="ah-canvas" aria-hidden="true" />
      <div className="ah-grain" aria-hidden="true" />
      <div className="ah-shade" aria-hidden="true" />

      <header className="ah-header">
        <Link to="/" className="ah-brand" aria-label="Andromeda Play, início">
          <img src="/andromeda-mark-v3.png" alt="" />
          <span>
            Andromeda <span>Play</span>
          </span>
        </Link>
        <Link to="/" className="al-back">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M19 12H5M11 18l-6-6 6-6" />
          </svg>
          Voltar ao início
        </Link>
      </header>

      <div className="al-card" ref={cardRef}>
        <p className="al-eyebrow ah-mono">
          <span className="ah-dot" />
          Área do aluno
        </p>
        <h2 className="al-title">
          Bem-vindo <em>de volta.</em>
        </h2>
        <p className="al-sub">Entre para continuar seus cursos, mentorias e a comunidade.</p>

        <form onSubmit={handleSignIn} className="al-form" autoComplete="on">
          <div className="al-field">
            <label htmlFor="l-email">E-mail</label>
            <div className="al-input">
              <input
                id="l-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
              />
            </div>
          </div>
          <div className="al-field">
            <label htmlFor="l-pwd">Senha</label>
            <div className="al-input pwd">
              <input
                id="l-pwd"
                type={showPwd ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Sua senha"
              />
              <button
                type="button"
                className="al-eye"
                onClick={() => setShowPwd((s) => !s)}
                aria-label={showPwd ? "Ocultar senha" : "Mostrar senha"}
              >
                {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div className="al-row">
            <button
              type="button"
              className="al-link"
              onClick={() => {
                setForgotEmail(email);
                setForgotOpen(true);
              }}
            >
              Esqueci minha senha
            </button>
          </div>
          <button type="submit" disabled={submitting} className="ah-b1 al-submit">
            {submitting ? "Entrando…" : "Entrar"}
            <i>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </i>
          </button>
          <div className="al-or ah-mono">ou</div>
          <button type="button" className="ah-b2 al-signup" onClick={() => setSignupOpen(true)}>
            Criar conta
          </button>
        </form>
        <p className="al-note">Use o e-mail liberado pelo seu produtor.</p>
      </div>

      <h1 className="sr-only">Entrar na Andromeda Play</h1>

      {/* Signup dialog */}
      <Dialog open={signupOpen} onOpenChange={setSignupOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Criar conta</DialogTitle>
            <DialogDescription>Use o e-mail liberado pelo seu produtor.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSignUp} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="s-name">Nome</Label>
              <Input
                id="s-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Seu nome"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="s-email">E-mail</Label>
              <Input
                id="s-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="s-pwd">Senha</Label>
              <Input
                id="s-pwd"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
              />
            </div>
            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? "Criando…" : "Criar conta"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Forgot password dialog */}
      <Dialog open={forgotOpen} onOpenChange={setForgotOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Recuperar senha</DialogTitle>
            <DialogDescription>
              Informe seu e-mail e enviaremos um link para você criar uma nova senha.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleForgot} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="forgot-email">E-mail</Label>
              <Input
                id="forgot-email"
                type="email"
                required
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                placeholder="seu@email.com"
              />
            </div>
            <Button type="submit" disabled={forgotSubmitting} className="w-full">
              {forgotSubmitting ? "Enviando…" : "Enviar link de recuperação"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}
