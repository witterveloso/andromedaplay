import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Play, Radio } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { AvatarMenu } from "@/components/student/avatar-menu";
import { StudentShell } from "@/components/student/v2/student-shell";
import { CourseArt } from "@/components/student/v2/course-art";
import studentCss from "@/components/student/v2/student-v2.css?url";
import {
  coverStyle,
  courseColor,
  useStudentDashboard,
  type Course,
  type CourseSummary,
  type LiveItem,
  type WatchItem,
} from "@/components/student/v2/use-student-dashboard";

export const Route = createFileRoute("/aluno/")({
  head: () => ({
    meta: [{ title: "Área do aluno — Andromeda Play" }],
    links: [
      { rel: "stylesheet", href: studentCss },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600&family=Geist+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&display=swap",
      },
    ],
  }),
  component: StudentHome,
});

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const two = (n: number) => String(n).padStart(2, "0");

// Background of a course: its cover when it has one, otherwise its own generated sky.
function CourseBg({
  course,
  shape,
  className = "bg",
}: {
  course: Course | undefined;
  shape: "wide" | "poster" | "square";
  className?: string;
}) {
  if (course?.cover_url) return <span className={className} style={coverStyle(course)} />;
  return (
    <span className={className}>
      <CourseArt seed={course?.id ?? "andromeda"} color={courseColor(course)} shape={shape} />
    </span>
  );
}

function SectionHead({ n, title, aside }: { n: number; title: string; aside?: React.ReactNode }) {
  return (
    <div className="sx-sec-h">
      <h2>
        <span className="n sx-mono">{two(n)} /</span>
        {title}
      </h2>
      {aside}
    </div>
  );
}

function StudentHome() {
  const { user, loading, session } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/login" });
  }, [loading, session, navigate]);

  const { data: profile } = useQuery({
    enabled: !!user,
    queryKey: ["profile-mini", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("full_name, avatar_url")
        .eq("id", user!.id)
        .maybeSingle();
      return data;
    },
  });

  const d = useStudentDashboard(user?.id);
  const communitySlug =
    d.summaries.find((s) => s.course.course_type === "community")?.course.slug ?? null;

  if (loading || !session) {
    return (
      <div className="sx">
        <div className="sx-empty">
          <div className="sx-spin" />
        </div>
      </div>
    );
  }

  const firstName = (profile?.full_name ?? "").trim().split(/\s+/)[0];
  const hasCourses = (d.courses?.length ?? 0) > 0;
  const today = new Date()
    .toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short" })
    .replace(/\./g, "");

  // Numbered sections, counted only when shown.
  let n = 0;
  const next = () => ++n;

  return (
    <StudentShell active="home" communitySlug={communitySlug}>
      <header className="sx-head">
        <div style={{ minWidth: 0 }}>
          <p className="sx-eyebrow sx-mono">
            <span className="sx-dot" />
            {today} · Área do aluno
          </p>
          <h1 className="sx-h1">
            {greeting()}
            {firstName ? (
              <>
                , <span className="sx-serif">{firstName}.</span>
              </>
            ) : (
              "."
            )}
          </h1>
          <p className="sx-sub">
            {d.completedThisWeek > 0 ? (
              <>
                Você concluiu <b>{plural(d.completedThisWeek, "aula", "aulas")}</b> esta semana.
              </>
            ) : hasCourses ? (
              "Seu próximo passo está logo abaixo."
            ) : (
              "Bem-vindo ao seu universo."
            )}
          </p>
        </div>
        <div className="sx-head-r">
          {d.streak > 0 && (
            <span className="sx-chip sx-mono" title="Dias seguidos estudando">
              <span className="fl">✦</span>
              <strong>{d.streak}</strong>
              {d.streak === 1 ? "dia seguido" : "dias seguidos"}
            </span>
          )}
          <AvatarMenu />
        </div>
      </header>

      {!hasCourses ? (
        <EmptyState loading={d.loading} />
      ) : (
        <>
          <QuickAccess d={d} />
          <Hero d={d} />
          {d.watching.length > 0 && <ContinueWatching n={next()} items={d.watching} />}
          {((d.featured && d.featured.lessons.length > 0) || d.lives.length > 0) && (
            <section className="sx-sec">
              <SectionHead n={next()} title="Sua jornada" />
              <div className="sx-panels">
                {d.featured && d.featured.lessons.length > 0 && <Trail s={d.featured} />}
                {d.lives.length > 0 && <Lives lives={d.lives} />}
              </div>
            </section>
          )}
          <Posters n={next()} summaries={d.summaries} />
        </>
      )}
    </StudentShell>
  );
}

function EmptyState({ loading }: { loading: boolean }) {
  return (
    <section className="sx-empty">
      {loading ? (
        <div className="sx-spin" />
      ) : (
        <div style={{ maxWidth: 480 }}>
          <p className="sx-mono" style={{ fontSize: 11.5, color: "var(--mut)" }}>
            00 / Nenhum curso liberado
          </p>
          <p className="sx-h1" style={{ fontSize: 34, marginTop: 14 }}>
            Seu universo ainda está <span className="sx-serif">vazio.</span>
          </p>
          <p className="sx-sub" style={{ lineHeight: 1.6 }}>
            Entre em contato com o produtor que cadastrou você para liberar o acesso.
          </p>
        </div>
      )}
    </section>
  );
}

type Dash = ReturnType<typeof useStudentDashboard>;

function QuickAccess({ d }: { d: Dash }) {
  const items = useMemo(() => {
    const out: {
      key: string;
      title: string;
      sub: React.ReactNode;
      course: Course;
      lesson?: string;
      live?: boolean;
    }[] = [];
    for (const w of d.watching.slice(0, 3)) {
      out.push({
        key: w.lesson.id,
        title: `${w.course.title} · ${w.lesson.label}`,
        sub: w.minutesLeft ? `Faltam ${w.minutesLeft} min` : `${w.percent}% assistido`,
        course: w.course,
        lesson: w.lesson.id,
      });
    }
    for (const l of d.lives.filter((x) => x.is_live_active)) {
      out.push({
        key: l.id,
        title: l.title || "Live",
        sub: <span className="sx-live">Ao vivo agora</span>,
        course: l.course,
        live: true,
      });
    }
    for (const s of d.summaries) {
      if (out.length >= 6) break;
      if (out.some((o) => o.course.id === s.course.id)) continue;
      out.push({
        key: s.course.id,
        title: s.course.title,
        sub:
          s.course.course_type === "community"
            ? "Comunidade"
            : s.percent > 0
              ? `${s.percent}% concluído`
              : "Comece pela aula 1",
        course: s.course,
      });
    }
    // Full rows only on wide screens: 3 or 6 shortcuts.
    return out.slice(0, out.length >= 6 ? 6 : out.length >= 3 ? 3 : out.length);
  }, [d.watching, d.lives, d.summaries]);

  if (!items.length) return null;
  return (
    <section aria-label="Acesso rápido" className="sx-quick">
      {items.map((q, k) => (
        <Link
          key={q.key}
          to="/aluno/c/$slug"
          params={{ slug: q.course.slug }}
          search={q.lesson ? { lesson: q.lesson } : {}}
          className="sx-q"
        >
          <span className="art">
            <CourseBg course={q.course} shape="square" className="" />
            <span className="ic">
              {q.live ? (
                <Radio size={18} strokeWidth={1.8} />
              ) : (
                <Play size={15} fill="currentColor" strokeWidth={0} />
              )}
            </span>
          </span>
          <span className="t">
            <b>{q.title}</b>
            <small className="sx-mono">{q.sub}</small>
          </span>
          <span className="k sx-mono">{two(k + 1)}</span>
        </Link>
      ))}
    </section>
  );
}

type Slide = {
  key: string;
  tag: React.ReactNode;
  title: string;
  short: string;
  desc: React.ReactNode;
  cta: string;
  slug: string;
  lesson?: string;
  course?: Course;
  live?: boolean;
};

function Hero({ d }: { d: Dash }) {
  const slides = useMemo(() => {
    const out: Slide[] = [];
    const f = d.featured;
    if (f) {
      const nl = f.nextLesson;
      const w = nl ? d.watching.find((x) => x.lesson.id === nl.id) : undefined;
      out.push({
        key: f.course.id,
        tag: (
          <>
            {f.lastActivity ? "Continue de onde parou" : "Comece por aqui"}
            {nl && <span style={{ color: "var(--dim)" }}>· {nl.label}</span>}
          </>
        ),
        title: f.course.title,
        short: f.lastActivity ? "Continuar" : "Começar",
        desc: nl ? (
          <>
            <b>{nl.title}.</b>
            {w?.minutesLeft ? ` Faltam ${w.minutesLeft} minutos para concluir.` : ""}
          </>
        ) : (
          (f.course.description ?? "")
        ),
        cta:
          f.course.course_type === "community"
            ? "Entrar na comunidade"
            : f.lastActivity
              ? "Continuar aula"
              : "Começar agora",
        slug: f.course.slug,
        lesson: nl?.id,
        course: f.course,
      });
    }
    const live = d.lives.find((l) => l.is_live_active);
    if (live) {
      out.push({
        key: live.id,
        tag: <span className="sx-live">Ao vivo agora</span>,
        title: live.title || "Live da comunidade",
        short: "Ao vivo",
        desc: (
          <>
            Acontecendo agora em <b>{live.course.title}</b>. Entre e participe pelo chat.
          </>
        ),
        cta: "Assistir agora",
        slug: live.course.slug,
        course: live.course,
        live: true,
      });
    }
    const fresh = d.summaries.find(
      (s) => s !== f && !s.lastActivity && s.course.course_type !== "community",
    );
    if (fresh && out.length < 3) {
      out.push({
        key: fresh.course.id,
        tag: "Você ainda não começou",
        title: fresh.course.title,
        short: "Novo para você",
        desc:
          fresh.course.description ||
          `${plural(fresh.lessons.length, "aula", "aulas")} esperando por você.`,
        cta: "Começar agora",
        slug: fresh.course.slug,
        lesson: fresh.nextLesson?.id,
        course: fresh.course,
      });
    }
    return out;
  }, [d.featured, d.lives, d.summaries, d.watching]);

  const [i, setI] = useState(0);
  const count = slides.length;
  // Moves to the next highlight every 8 s; picking one restarts the count.
  useEffect(() => {
    if (count < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setTimeout(() => setI((k) => (k + 1) % count), 8000);
    return () => window.clearTimeout(t);
  }, [i, count]);

  const s = slides[Math.min(i, count - 1)];
  if (!s) return null;

  return (
    <section aria-label="Destaques" className="sx-hero">
      <CourseBg key={s.key} course={s.course} shape="wide" />
      <span className="shade" />
      <div className="in">
        <div className="copy">
          <span className="tag sx-mono">{s.tag}</span>
          <h2>{s.title}</h2>
          {s.desc && <p className="line-clamp-3">{s.desc}</p>}
          <div className="sx-btns">
            <Link
              to="/aluno/c/$slug"
              params={{ slug: s.slug }}
              search={s.lesson ? { lesson: s.lesson } : {}}
              className="sx-b1"
            >
              {s.cta}
              <i>
                {s.live ? (
                  <Radio size={16} />
                ) : (
                  <Play size={14} fill="currentColor" strokeWidth={0} />
                )}
              </i>
            </Link>
            {!s.live && (
              <Link to="/aluno/c/$slug" params={{ slug: s.slug }} className="sx-b2">
                Ver curso
              </Link>
            )}
          </div>
        </div>
        {count > 1 && (
          <div role="tablist" aria-label="Escolher destaque" className="sx-tabs">
            {slides.map((x, k) => (
              <button
                key={`${x.key}-${k === i ? i : "x"}`}
                role="tab"
                aria-selected={k === i}
                aria-label={x.title}
                onClick={() => setI(k)}
                className={`sx-tab${k === i ? " on" : ""}`}
              >
                <span className="n sx-mono">{two(k + 1)}</span>
                <span className="l">{x.short}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function ContinueWatching({ n, items }: { n: number; items: WatchItem[] }) {
  return (
    <section className="sx-sec">
      <SectionHead
        n={n}
        title="Continue assistindo"
        aside={<span className="aside sx-mono">{plural(items.length, "aula", "aulas")}</span>}
      />
      <div className="sx-row">
        {items.map((w) => (
          <Link
            key={w.lesson.id}
            to="/aluno/c/$slug"
            params={{ slug: w.course.slug }}
            search={{ lesson: w.lesson.id }}
            className="sx-card"
          >
            <span className="pic" style={{ display: "block" }}>
              {w.lesson.thumbnail_url ? (
                <img src={w.lesson.thumbnail_url} alt="" loading="lazy" />
              ) : (
                <CourseArt
                  seed={`${w.course.id}:${w.lesson.id}`}
                  color={courseColor(w.course)}
                  shape="wide"
                />
              )}
              <span className="lbl sx-mono">{w.course.title}</span>
              <span className="play">
                <span>
                  <Play size={18} fill="currentColor" strokeWidth={0} />
                </span>
              </span>
            </span>
            <span className="sx-prog" style={{ display: "block" }}>
              <span style={{ width: `${w.percent}%` }} />
            </span>
            <span className="txt" style={{ display: "block" }}>
              <b>{w.lesson.title}</b>
              <small className="sx-mono">
                {w.lesson.label}
                {w.minutesLeft ? ` · faltam ${w.minutesLeft} min` : ` · ${w.percent}%`}
              </small>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function Trail({ s }: { s: CourseSummary }) {
  // Four stars around where the student is: the lesson before, the current one, and the next ones.
  const cur = s.nextLesson?.index ?? s.lessons.length - 1;
  const start = Math.max(0, Math.min(cur - 1, s.lessons.length - 4));
  const steps = s.lessons.slice(start, start + 4);
  const done = (idx: number) => idx < cur || (s.nextLesson == null && idx <= cur);
  const total = steps.length + (steps.length < 4 ? 1 : 0);
  // The stars sit on a gentle arc, like a stretch of an orbit.
  const ys = [16, 3, 1, 10];
  const reached = steps.filter((l) => done(l.index)).length;

  return (
    <div className="sx-panel" style={{ flex: "3 1 520px" }}>
      <div className="sx-sec-h" style={{ marginBottom: 0 }}>
        <h3>
          Sua órbita em <span className="sx-serif">{s.course.title}</span>
        </h3>
        <Link to="/aluno/c/$slug" params={{ slug: s.course.slug }} className="sx-link sx-mono">
          Abrir curso →
        </Link>
      </div>
      <p className="meta sx-mono">
        {s.completedCount} de {s.lessons.length} aulas · {s.percent}% concluído
      </p>
      <div className="sx-orbit">
        <svg className="path" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true">
          <path
            d="M50 38 Q 200 10 350 32"
            fill="none"
            stroke="rgba(255,255,255,.14)"
            strokeWidth="1"
            strokeDasharray="3 5"
            vectorEffect="non-scaling-stroke"
          />
          {reached > 0 && (
            <path
              d="M50 38 Q 200 10 350 32"
              fill="none"
              stroke="url(#sxTrail)"
              strokeWidth="1.5"
              pathLength={total - 1 || 1}
              strokeDasharray={`${Math.min(reached, total - 1)} 99`}
              vectorEffect="non-scaling-stroke"
            />
          )}
          <defs>
            <linearGradient id="sxTrail" x1="0" x2="1">
              <stop offset="0" stopColor="#7CC8FF" />
              <stop offset="1" stopColor="#C59BFF" />
            </linearGradient>
          </defs>
        </svg>
        <ol style={{ gridTemplateColumns: `repeat(${total}, minmax(0,1fr))` }}>
          {steps.map((l, k) => {
            const isDone = done(l.index);
            const isCur = l.index === s.nextLesson?.index;
            return (
              <li key={l.id}>
                <Link
                  to="/aluno/c/$slug"
                  params={{ slug: s.course.slug }}
                  search={{ lesson: l.id }}
                  aria-label={l.title}
                  className={`sx-star ${isDone ? "done" : isCur ? "cur" : "next"}`}
                  style={{ "--y": `${ys[k] ?? 8}px` } as React.CSSProperties}
                >
                  {isDone ? "" : two(l.index + 1)}
                </Link>
                <b>{l.title}</b>
                <small className={`sx-mono${isCur ? " here" : ""}`}>
                  {isDone ? "Concluída" : isCur ? "Você está aqui" : l.label}
                </small>
              </li>
            );
          })}
          {steps.length < 4 && (
            <li>
              <span
                className="sx-star end"
                style={{ "--y": `${ys[steps.length] ?? 8}px` } as React.CSSProperties}
              >
                ✦
              </span>
              <b>Fim do curso</b>
              <small className="sx-mono">Certificado</small>
            </li>
          )}
        </ol>
      </div>
    </div>
  );
}

function Lives({ lives }: { lives: LiveItem[] }) {
  return (
    <div className="sx-panel" style={{ flex: "2 1 320px" }}>
      <h3>
        Lives da <span className="sx-serif">comunidade</span>
      </h3>
      <p className="meta sx-mono">Ao vivo e gravadas</p>
      <div className="sx-lives">
        {lives.map((l) => {
          const when = new Date(l.live_started_at ?? l.created_at);
          return (
            <Link key={l.id} to="/aluno/c/$slug" params={{ slug: l.course.slug }} className="sx-lv">
              <span className="d sx-mono">
                {l.is_live_active ? (
                  <span className="sx-live">Live</span>
                ) : (
                  <>
                    <strong>{two(when.getDate())}</strong>
                    {when.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}
                  </>
                )}
              </span>
              <span className="t">
                <b>{l.title || "Live"}</b>
                <small className="sx-mono">
                  {l.course.title}
                  {l.is_live_active ? " · acontecendo agora" : " · gravação disponível"}
                </small>
              </span>
              <ArrowRight size={16} strokeWidth={1.6} style={{ color: "var(--dim)" }} />
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function Posters({ n, summaries }: { n: number; summaries: CourseSummary[] }) {
  return (
    <section id="cursos" className="sx-sec" style={{ scrollMarginTop: 24 }}>
      <SectionHead
        n={n}
        title="Seus cursos e comunidades"
        aside={
          <span className="aside sx-mono">{plural(summaries.length, "produto", "produtos")}</span>
        }
      />
      <div className="sx-posters">
        {summaries.map((s, k) => {
          const community = s.course.course_type === "community";
          return (
            <Link
              key={s.course.id}
              to="/aluno/c/$slug"
              params={{ slug: s.course.slug }}
              className="sx-poster"
            >
              <CourseBg course={s.course} shape="poster" />
              <span className="shade" />
              <span className="k sx-mono">
                {two(k + 1)} / {community ? "Comunidade" : "Curso"}
              </span>
              <span className="ttl">{s.course.title}</span>
              {community ? (
                <span className="pc sx-mono">
                  <span>Entrar</span>
                  <span>→</span>
                </span>
              ) : (
                <>
                  <span className="pc sx-mono">
                    <span>
                      {s.percent >= 100
                        ? "Concluído"
                        : s.percent > 0
                          ? "Em andamento"
                          : plural(s.lessons.length, "aula", "aulas")}
                    </span>
                    <span>{s.percent}%</span>
                  </span>
                  <span className="sx-prog" style={{ display: "block" }}>
                    <span style={{ width: `${s.percent}%` }} />
                  </span>
                </>
              )}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
