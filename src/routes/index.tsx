import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { useAuth } from "@/hooks/use-auth";
import { GalaxyScene } from "@/components/home/galaxy-scene";
import homeCss from "@/components/home/home-v3.css?url";

const WORDS = ["evoluir.", "liderar.", "comunicar.", "empreender.", "evoluir."];

// Highlighted products, in the order of the progress bar (one every 3 s).
const TILES = [
  { tag: "01 / Comunidade", title: "Prosperus", to: "/produtos/prosperus" },
  { tag: "02 / Curso", title: "Comunica Pascom", to: "/produtos/comunica-pascom" },
  { tag: "03 / Curso", title: "Os 4 temperamentos", to: "/produtos" },
  { tag: "04 / Agenda", title: "Lives ao vivo", to: "/produtos" },
] as const;

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Andromeda Play — Um universo para você evoluir" },
      {
        name: "description",
        content:
          "Cursos, mentorias e uma comunidade para sua formação pessoal, profissional e espiritual. Tudo num único lugar.",
      },
      { property: "og:title", content: "Andromeda Play" },
      {
        property: "og:description",
        content:
          "Cursos, mentorias e uma comunidade para sua formação pessoal, profissional e espiritual.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: homeCss },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600&family=Geist+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&display=swap",
      },
    ],
  }),
  component: HomePage,
});

function Arrow() {
  return (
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
  );
}

function RotatingWord() {
  return (
    <span className="ah-rot">
      <span>
        {WORDS.map((w, i) => (
          <em key={i}>{w}</em>
        ))}
      </span>
    </span>
  );
}

function HomePage() {
  const { session, loading, isAdmin, isExpert, isStudent } = useAuth();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const dest = isAdmin ? "/admin" : isExpert ? "/expert" : isStudent ? "/aluno" : null;
  const redirecting = !loading && !!session && !!dest;

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || redirecting) return;
    const scene = new GalaxyScene(cv, copyRef.current);
    scene.start();
    return () => scene.stop();
  }, [redirecting]);

  if (redirecting) return <Navigate to={dest} />;

  return (
    <section className="ah">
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
        <nav className="ah-pill" aria-label="Principal">
          <Link to="/produtos">Produtos</Link>
          <Link to="/produtos/prosperus">Comunidade</Link>
          <Link to="/produtos/comunica-pascom">Comunica Pascom</Link>
        </nav>
        <div className="ah-actions">
          <Link to="/login" className="ah-login">
            Entrar
          </Link>
          <Link to="/login" className="ah-b1">
            Começar agora{" "}
            <i>
              <Arrow />
            </i>
          </Link>
        </div>
        <Link to="/login" className="ah-b2 ah-login-m">
          Entrar
        </Link>
      </header>

      <div className="ah-label ah-mono" aria-hidden="true">
        <i />
        M31 · Andrômeda
        <br />
        2,5 mi anos-luz
      </div>

      <div className="ah-copy" ref={copyRef}>
        <div className="ah-copy-l">
          <p className="ah-eyebrow ah-mono">
            <span className="ah-dot" />
            <span className="d">Plataforma de formação · cursos, mentorias e comunidade</span>
            <span className="m">Cursos · mentorias · comunidade</span>
          </p>
          <h1>
            <span className="ah-sr">
              Um universo para você evoluir, liderar, comunicar e empreender.
            </span>
            <span className="ah-h1d" aria-hidden="true">
              <span className="ah-ln">
                <span style={{ ["--d" as string]: ".55s" }}>Um universo para</span>
              </span>
              <span className="ah-ln">
                <span style={{ ["--d" as string]: ".68s" }}>
                  você <RotatingWord />
                </span>
              </span>
            </span>
            <span className="ah-h1m" aria-hidden="true">
              <span className="ah-ln">
                <span style={{ ["--d" as string]: ".55s" }}>Um universo</span>
              </span>
              <span className="ah-ln">
                <span style={{ ["--d" as string]: ".65s" }}>para você</span>
              </span>
              <span className="ah-ln">
                <span style={{ ["--d" as string]: ".75s" }}>
                  <RotatingWord />
                </span>
              </span>
            </span>
          </h1>
        </div>
        <div className="ah-copy-r">
          <p className="ah-lead">
            Cursos, mentorias e uma comunidade para sua formação pessoal, profissional e espiritual.{" "}
            <span className="d">Tudo num único lugar.</span>
          </p>
          <div className="ah-cta">
            <Link to="/login" className="ah-b1">
              Começar agora{" "}
              <i>
                <Arrow />
              </i>
            </Link>
            <Link to="/produtos" className="ah-b2">
              <span className="d">Ver produtos</span>
              <span className="m">Produtos</span>
            </Link>
          </div>
        </div>
      </div>

      <nav className="ah-tiles" aria-label="Destaques">
        {TILES.map((t, i) => (
          <Link
            key={t.title}
            to={t.to}
            className="ah-tile"
            style={{ ["--d" as string]: `${1.35 + i * 0.1}s`, ["--p" as string]: `${3 + i * 3}s` }}
          >
            <span className="ah-tile-t">
              <small className="ah-mono">{t.tag}</small>
              <b>{t.title}</b>
            </span>
            <span className="ah-ar">
              <Arrow />
            </span>
          </Link>
        ))}
      </nav>
    </section>
  );
}
