import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Flame, Lock, Play, Radio, Info, Trophy } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { AvatarMenu } from "@/components/student/avatar-menu";
import { StudentShell } from "@/components/student/v2/student-shell";
import {
  coverStyle,
  courseColor,
  useStudentDashboard,
  type CourseSummary,
  type LiveItem,
  type WatchItem,
} from "@/components/student/v2/use-student-dashboard";

export const Route = createFileRoute("/aluno/")({
  component: StudentHome,
});

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Rings({ className = "" }: { className?: string }) {
  return (
    <svg
      className={`pointer-events-none absolute ${className}`}
      viewBox="0 0 200 200"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="100" cy="100" r="88" stroke="rgba(255,255,255,.18)" />
      <circle cx="100" cy="100" r="40" fill="rgba(255,255,255,.14)" />
    </svg>
  );
}

function SectionTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="font-cinema-display text-[22px] font-bold tracking-[-0.02em]">{children}</h2>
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
      <div className="flex min-h-screen items-center justify-center bg-[#09090F]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#7C5CFF]/30 border-t-[#7C5CFF]" />
      </div>
    );
  }

  const firstName = (profile?.full_name ?? "").trim().split(/\s+/)[0];
  const hasCourses = (d.courses?.length ?? 0) > 0;

  return (
    <StudentShell active="home" communitySlug={communitySlug}>
      <main className="px-5 pb-16 md:px-[clamp(20px,3vw,44px)]">
        <header className="flex flex-wrap items-center justify-between gap-4 pb-5 pt-6">
          <div className="min-w-0">
            <h1 className="font-cinema-display text-[26px] font-bold tracking-[-0.03em] md:text-[30px]">
              {greeting()}
              {firstName ? `, ${firstName}` : ""}
            </h1>
            <p className="mt-1.5 text-[15px] text-[#A3A3B8]">
              {d.completedThisWeek > 0 ? (
                <>
                  Você concluiu{" "}
                  <strong className="text-[#F4F4F8]">
                    {plural(d.completedThisWeek, "aula", "aulas")}
                  </strong>{" "}
                  esta semana.
                </>
              ) : hasCourses ? (
                "Que tal assistir uma aula hoje?"
              ) : (
                "Bem-vindo à Andromeda Play."
              )}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            {d.streak > 0 && (
              <span
                title="Dias seguidos estudando"
                className="inline-flex h-[46px] items-center gap-1.5 rounded-2xl bg-[#FFB547]/[0.12] px-3.5 text-sm font-extrabold text-[#FFC46B]"
              >
                <Flame className="h-[18px] w-[18px] fill-current" />
                {plural(d.streak, "dia", "dias")}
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
            {d.watching.length > 0 && <ContinueWatching items={d.watching} />}
            <div className="mt-11 flex flex-wrap gap-[18px]">
              {d.featured && d.featured.lessons.length > 0 && <Trail s={d.featured} />}
              {d.lives.length > 0 && <Agenda lives={d.lives} />}
            </div>
            <Posters summaries={d.summaries} />
          </>
        )}
      </main>
    </StudentShell>
  );
}

function EmptyState({ loading }: { loading: boolean }) {
  return (
    <section className="flex min-h-[55vh] items-center justify-center">
      {loading ? (
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#7C5CFF]/30 border-t-[#7C5CFF]" />
      ) : (
        <div className="max-w-lg text-center">
          <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-2xl bg-[#1A1A26] ring-1 ring-[#7C5CFF]/30">
            <Lock className="h-7 w-7 text-[#B5A4FF]" />
          </div>
          <p className="font-cinema-display text-2xl font-bold">Seu universo ainda está vazio</p>
          <p className="mt-2 leading-relaxed text-[#A3A3B8]">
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
      sub: string;
      bg: string;
      slug: string;
      lesson?: string;
      live?: boolean;
    }[] = [];
    for (const w of d.watching.slice(0, 3)) {
      out.push({
        key: w.lesson.id,
        title: `${w.course.title} · ${w.lesson.label}`,
        sub: w.minutesLeft ? `faltam ${w.minutesLeft} min` : `${w.percent}% assistido`,
        bg: courseColor(w.course),
        slug: w.course.slug,
        lesson: w.lesson.id,
      });
    }
    for (const l of d.lives.filter((x) => x.is_live_active)) {
      out.push({
        key: l.id,
        title: l.title || "Live",
        sub: "ao vivo agora",
        bg: "#B23A55",
        slug: l.course.slug,
        live: true,
      });
    }
    for (const s of d.summaries) {
      if (out.length >= 6) break;
      if (out.some((o) => o.slug === s.course.slug)) continue;
      out.push({
        key: s.course.id,
        title: s.course.title,
        sub:
          s.course.course_type === "community"
            ? "Comunidade"
            : s.percent > 0
              ? `${s.percent}% concluído`
              : "Comece pela aula 1",
        bg: courseColor(s.course),
        slug: s.course.slug,
      });
    }
    return out.slice(0, 6);
  }, [d.watching, d.lives, d.summaries]);

  if (!items.length) return null;
  return (
    <section
      aria-label="Acesso rápido"
      className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3"
    >
      {items.map((q, k) => (
        <Link
          key={q.key}
          to="/aluno/c/$slug"
          params={{ slug: q.slug }}
          search={q.lesson ? { lesson: q.lesson } : {}}
          className={`flex h-16 items-center gap-3.5 overflow-hidden rounded-xl bg-[#16161F] pr-3.5 transition-colors hover:bg-[#22222F] ${k >= 4 ? "max-sm:hidden" : ""}`}
        >
          <span
            className="grid h-16 w-16 flex-none place-items-center text-white/90"
            style={{ background: q.bg }}
          >
            {q.live ? (
              <Radio className="h-[22px] w-[22px]" />
            ) : (
              <Play className="h-5 w-5 fill-current" />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-extrabold">{q.title}</span>
            <span className="mt-0.5 block text-xs text-[#A3A3B8]">{q.sub}</span>
          </span>
        </Link>
      ))}
    </section>
  );
}

type Slide = {
  key: string;
  tag: string;
  title: string;
  short: string;
  desc: string;
  cta: string;
  slug: string;
  lesson?: string;
  summary?: CourseSummary;
  live?: LiveItem;
};

function Hero({ d }: { d: Dash }) {
  const slides = useMemo(() => {
    const out: Slide[] = [];
    const f = d.featured;
    if (f) {
      const n = f.nextLesson;
      const w = n ? d.watching.find((x) => x.lesson.id === n.id) : undefined;
      out.push({
        key: f.course.id,
        tag: f.lastActivity ? "Continue de onde parou" : "Comece por aqui",
        title: f.course.title,
        short: f.course.title,
        desc: n
          ? `${n.label} — ${n.title}.${w?.minutesLeft ? ` Faltam ${w.minutesLeft} minutos para concluir.` : ""}`
          : (f.course.description ?? ""),
        cta:
          f.course.course_type === "community"
            ? "Entrar na comunidade"
            : f.lastActivity
              ? "Continuar aula"
              : "Começar",
        slug: f.course.slug,
        lesson: n?.id,
        summary: f,
      });
    }
    const live = d.lives.find((l) => l.is_live_active);
    if (live) {
      out.push({
        key: live.id,
        tag: "Ao vivo agora",
        title: live.title || "Live da comunidade",
        short: "Live agora",
        desc: `Acontecendo agora em ${live.course.title}. Entre e participe pelo chat.`,
        cta: "Assistir agora",
        slug: live.course.slug,
        live,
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
        short: fresh.course.title,
        desc:
          fresh.course.description ||
          `${plural(fresh.lessons.length, "aula", "aulas")} esperando por você.`,
        cta: "Começar",
        slug: fresh.course.slug,
        lesson: fresh.nextLesson?.id,
        summary: fresh,
      });
    }
    return out;
  }, [d.featured, d.lives, d.summaries, d.watching]);

  const [i, setI] = useState(0);
  const s = slides[Math.min(i, slides.length - 1)];
  if (!s) return null;
  const bgCourse = s.summary?.course ?? s.live?.course;

  return (
    <section
      aria-label="Destaques"
      className="relative mt-7 flex min-h-[380px] items-end overflow-hidden rounded-[26px] md:min-h-[440px]"
      style={{ background: s.live ? "#7A2460" : courseColor(bgCourse) }}
    >
      {bgCourse?.cover_url && !s.live && (
        <div className="absolute inset-0" style={coverStyle(bgCourse)} aria-hidden="true" />
      )}
      <div
        className="absolute inset-0"
        aria-hidden="true"
        style={{
          background:
            "linear-gradient(90deg, rgba(9,9,15,.78) 0%, rgba(9,9,15,.35) 55%, rgba(9,9,15,.1) 100%)",
        }}
      />
      {!bgCourse?.cover_url || s.live ? (
        <svg
          className="pointer-events-none absolute -right-16 -top-28 h-[760px] w-[760px]"
          viewBox="0 0 800 800"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="400" cy="400" r="380" stroke="rgba(255,255,255,.08)" />
          <circle cx="400" cy="400" r="280" stroke="rgba(255,255,255,.12)" />
          <circle cx="400" cy="400" r="180" stroke="rgba(255,255,255,.16)" />
          <circle cx="400" cy="400" r="90" fill="rgba(255,255,255,.12)" />
        </svg>
      ) : null}
      <div className="relative flex flex-1 flex-wrap items-end justify-between gap-6 p-6 md:p-10">
        <div className="flex max-w-[600px] flex-col gap-4">
          <span className="self-start rounded-full bg-white/[0.14] px-3 py-1.5 text-xs font-extrabold uppercase tracking-[0.06em] backdrop-blur">
            {s.live && (
              <span className="mr-1.5 inline-block h-2 w-2 animate-pulse rounded-full bg-[#FF5A7A]" />
            )}
            {s.tag}
          </span>
          <h2 className="font-cinema-display text-[clamp(34px,5vw,64px)] font-extrabold leading-[0.98] tracking-[-0.04em]">
            {s.title}
          </h2>
          {s.desc && (
            <p className="line-clamp-3 text-base leading-relaxed text-white/[0.86]">{s.desc}</p>
          )}
          <div className="flex flex-wrap gap-2.5 pt-1">
            <Link
              to="/aluno/c/$slug"
              params={{ slug: s.slug }}
              search={s.lesson ? { lesson: s.lesson } : {}}
              className="inline-flex h-12 items-center gap-2.5 rounded-2xl bg-white px-5 md:h-[52px] md:px-6 font-extrabold text-[#09090F] transition-transform hover:scale-[1.02] active:scale-95"
            >
              {s.live ? (
                <Radio className="h-[18px] w-[18px]" />
              ) : (
                <Play className="h-[18px] w-[18px] fill-current" />
              )}
              {s.cta}
            </Link>
            {!s.live && (
              <Link
                to="/aluno/c/$slug"
                params={{ slug: s.slug }}
                className="inline-flex h-12 items-center gap-2.5 rounded-2xl bg-white/[0.14] px-4 md:h-[52px] md:px-5 font-extrabold backdrop-blur transition-colors hover:bg-white/[0.22]"
              >
                <Info className="h-[18px] w-[18px]" />
                Detalhes
              </Link>
            )}
          </div>
        </div>
        {slides.length > 1 && (
          <div role="tablist" aria-label="Escolher destaque" className="flex gap-2.5 max-md:w-full">
            {slides.map((x, k) => (
              <button
                key={x.key}
                role="tab"
                aria-selected={k === i}
                aria-label={x.title}
                onClick={() => setI(k)}
                className="flex h-[68px] w-[110px] items-end max-md:h-2.5 max-md:w-2.5 max-md:rounded-full max-md:p-0 max-md:[&>span]:hidden overflow-hidden rounded-xl border-2 p-2 text-left text-[11px] font-extrabold transition-[outline] hover:outline hover:outline-2 hover:outline-[#7C5CFF] md:w-[120px]"
                style={{
                  background: x.live ? "#7A2460" : courseColor(x.summary?.course),
                  borderColor: k === i ? "#fff" : "transparent",
                }}
              >
                <span className="line-clamp-2">{x.short}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function ContinueWatching({ items }: { items: WatchItem[] }) {
  return (
    <section className="mt-10">
      <SectionTitle>Continue assistindo</SectionTitle>
      <div className="no-scrollbar -mx-5 mt-4 flex gap-4 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-[repeat(auto-fill,minmax(250px,1fr))] md:overflow-visible md:px-0">
        {items.map((w) => (
          <Link
            key={w.lesson.id}
            to="/aluno/c/$slug"
            params={{ slug: w.course.slug }}
            search={{ lesson: w.lesson.id }}
            className="group block w-[260px] flex-none overflow-hidden rounded-2xl bg-[#12121B] transition-transform hover:-translate-y-1 md:w-auto"
          >
            <span
              className="relative block aspect-video overflow-hidden"
              style={{ background: courseColor(w.course) }}
            >
              {w.lesson.thumbnail_url ? (
                <img
                  src={w.lesson.thumbnail_url}
                  alt=""
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              ) : (
                <Rings className="-bottom-9 -right-6 h-[170px] w-[170px]" />
              )}
              <span className="absolute left-3 top-2.5 rounded-md bg-black/40 px-1.5 py-0.5 text-[11px] font-extrabold uppercase tracking-[0.06em]">
                {w.course.title}
              </span>
              <span className="absolute inset-0 grid place-items-center opacity-0 transition-opacity group-hover:opacity-100">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-white text-[#09090F]">
                  <Play className="h-5 w-5 fill-current" />
                </span>
              </span>
              <span className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
                <span className="block h-full bg-white" style={{ width: `${w.percent}%` }} />
              </span>
            </span>
            <span className="block px-3.5 pb-3.5 pt-3">
              <span className="block truncate text-sm font-extrabold">{w.lesson.title}</span>
              <span className="mt-1 block text-xs text-[#A3A3B8]">
                {w.lesson.label}
                {w.minutesLeft ? ` · faltam ${w.minutesLeft} min` : ` · ${w.percent}% assistido`}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function Trail({ s }: { s: CourseSummary }) {
  // Four steps around where the student is: the lesson before, the current one, and the next ones.
  const cur = s.nextLesson?.index ?? s.lessons.length - 1;
  const start = Math.max(0, Math.min(cur - 1, s.lessons.length - 4));
  const steps = s.lessons.slice(start, start + 4);
  const done = (idx: number) => idx < cur || (s.nextLesson == null && idx <= cur);

  return (
    <div className="min-w-0 flex-[3_1_520px] rounded-[22px] border border-white/[0.06] bg-[#12121B] p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2.5">
        <h2 className="font-cinema-display text-xl font-bold">Sua trilha em {s.course.title}</h2>
        <Link
          to="/aluno/c/$slug"
          params={{ slug: s.course.slug }}
          className="text-sm font-extrabold text-[#B5A4FF] hover:text-white"
        >
          Abrir curso
        </Link>
      </div>
      <p className="mt-1 text-[13px] text-[#A3A3B8]">
        {s.completedCount} de {plural(s.lessons.length, "aula concluída", "aulas concluídas")} ·{" "}
        {s.percent}%
      </p>
      <ol className="mt-6 grid grid-cols-4">
        {steps.map((l, k) => {
          const isDone = done(l.index);
          const isCur = l.index === s.nextLesson?.index;
          return (
            <li key={l.id} className="relative flex flex-col items-center gap-2.5 text-center">
              {k < steps.length - 1 && (
                <span
                  className="absolute left-1/2 top-[25px] h-1 w-full"
                  style={{ background: isDone ? "#7C5CFF" : "#2A2A3C" }}
                />
              )}
              <Link
                to="/aluno/c/$slug"
                params={{ slug: s.course.slug }}
                search={{ lesson: l.id }}
                aria-label={l.title}
                className="relative grid h-[52px] w-[52px] place-items-center rounded-full font-cinema-display text-lg font-extrabold transition-transform hover:scale-105"
                style={
                  isDone
                    ? { background: "#3DDC97", color: "#09090F" }
                    : isCur
                      ? { background: "#7C5CFF", boxShadow: "0 0 0 6px rgba(124,92,255,.25)" }
                      : { background: "#1E1E2C", color: "#8A8AA3" }
                }
              >
                {isDone ? <Check className="h-6 w-6" strokeWidth={3} /> : l.index + 1}
              </Link>
              <span className="line-clamp-2 px-1 text-[13px] font-bold leading-snug">
                {l.title}
              </span>
              <span className="text-[11px] text-[#8A8AA3]">
                {isDone ? "Concluída" : isCur ? "Você está aqui" : l.label}
              </span>
            </li>
          );
        })}
        {steps.length < 4 && (
          <li className="flex flex-col items-center gap-2.5 text-center">
            <span className="grid h-[52px] w-[52px] place-items-center rounded-full bg-[#1E1E2C] text-[#FFC46B]">
              <Trophy className="h-[22px] w-[22px]" />
            </span>
            <span className="text-[13px] font-bold">Fim do curso</span>
          </li>
        )}
      </ol>
    </div>
  );
}

function Agenda({ lives }: { lives: LiveItem[] }) {
  return (
    <div className="min-w-0 flex-[2_1_320px] rounded-[22px] border border-white/[0.06] bg-[#12121B] p-6">
      <h2 className="mb-4 font-cinema-display text-xl font-bold">Lives da comunidade</h2>
      <div className="flex flex-col gap-3">
        {lives.map((l) => {
          const when = new Date(l.live_started_at ?? l.created_at);
          return (
            <Link
              key={l.id}
              to="/aluno/c/$slug"
              params={{ slug: l.course.slug }}
              className="flex items-center gap-3.5 rounded-xl p-1 transition-colors hover:bg-white/[0.04]"
            >
              <span
                className="flex h-[58px] w-[54px] flex-none flex-col items-center justify-center rounded-xl"
                style={{ background: l.is_live_active ? "#7C5CFF" : "#1E1E2C" }}
              >
                {l.is_live_active ? (
                  <>
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#FF5A7A]" />
                    <span className="mt-1 text-[10px] font-extrabold">AO VIVO</span>
                  </>
                ) : (
                  <>
                    <span className="text-[11px] font-extrabold uppercase text-[#A3A3B8]">
                      {when.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}
                    </span>
                    <span className="font-cinema-display text-lg font-extrabold">
                      {String(when.getDate()).padStart(2, "0")}
                    </span>
                  </>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-extrabold">{l.title || "Live"}</span>
                <span className="block truncate text-[13px] text-[#A3A3B8]">
                  {l.course.title}
                  {l.is_live_active ? " · acontecendo agora" : " · gravação disponível"}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function Posters({ summaries }: { summaries: CourseSummary[] }) {
  return (
    <section id="cursos" className="mt-11 scroll-mt-6">
      <SectionTitle
        aside={
          <span className="text-sm font-bold text-[#A3A3B8]">
            {plural(summaries.length, "produto", "produtos")}
          </span>
        }
      >
        Seus cursos e comunidades
      </SectionTitle>
      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-[repeat(auto-fill,minmax(180px,1fr))]">
        {summaries.map((s) => {
          const community = s.course.course_type === "community";
          return (
            <Link
              key={s.course.id}
              to="/aluno/c/$slug"
              params={{ slug: s.course.slug }}
              className="group relative flex aspect-[2/3] flex-col justify-end overflow-hidden rounded-2xl p-4 transition-transform duration-300 hover:-translate-y-1"
              style={{ background: courseColor(s.course) }}
            >
              {s.course.cover_url ? (
                <>
                  <span
                    className="absolute inset-0 transition-transform duration-500 group-hover:scale-105"
                    style={coverStyle(s.course)}
                  />
                  <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                </>
              ) : (
                <Rings className="left-1/2 top-[34%] h-[220px] w-[220px] -translate-x-1/2 -translate-y-1/2" />
              )}
              <span className="absolute left-3 top-3 rounded-md bg-black/40 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.06em]">
                {community ? "Comunidade" : "Curso"}
              </span>
              <span className="relative break-words font-cinema-display text-[17px] font-extrabold leading-[1.05] tracking-[-0.03em] [hyphens:auto] md:text-[21px]">
                {s.course.title}
              </span>
              {!community && (
                <>
                  <span className="relative mt-2.5 block h-1 rounded-full bg-white/[0.22]">
                    <span
                      className="block h-full rounded-full bg-white"
                      style={{ width: `${s.percent}%` }}
                    />
                  </span>
                  <span className="relative mt-2 text-[11px] font-bold text-white/75">
                    {s.percent >= 100
                      ? "Concluído"
                      : s.percent > 0
                        ? `${s.percent}% concluído`
                        : plural(s.lessons.length, "aula", "aulas")}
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
