import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  ExternalLink,
  File as FileIcon,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Lock,
  Play,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { aspectRatioStyle } from "@/lib/card-aspect";
import { CourseArt } from "@/components/student/v2/course-art";
import { CourseBg } from "@/components/student/v2/course-card";
import { courseColor, type Course } from "@/components/student/v2/use-student-dashboard";

// Course page and lesson room of the student area, in the Andromeda visual language.

export type RoomLesson = {
  id: string;
  title: string;
  description: string | null;
  duration_seconds: number | null;
  thumbnail_url: string | null;
  extra_info: string | null;
  video_provider: string | null;
  video_url: string | null;
  youtube_url: string | null;
  video_embed: string | null;
  video_id: string | null;
};
export type RoomModule = { id: string; title: string; lessons: RoomLesson[] };
export type CourseLike = Course & {
  card_aspect_video?: string | null;
  card_aspect_custom?: string | null;
};
export type FlatLesson = RoomLesson & {
  label: string; // "Aula 1.3"
  n: number; // order inside the course
  moduleIndex: number;
  moduleTitle: string;
};

const two = (n: number) => String(n).padStart(2, "0");

export function flatten(modules: RoomModule[]): FlatLesson[] {
  const out: FlatLesson[] = [];
  modules.forEach((m, mi) =>
    m.lessons.forEach((l, li) =>
      out.push({
        ...l,
        label: `Aula ${mi + 1}.${li + 1}`,
        n: out.length,
        moduleIndex: mi,
        moduleTitle: m.title,
      }),
    ),
  );
  return out;
}

export function minutes(sec: number | null | undefined) {
  if (!sec) return null;
  const m = Math.max(1, Math.round(sec / 60));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h}h${two(r)}` : `${h}h`;
}

// --- progress ------------------------------------------------------------

type Progress = { percent: number; completed: boolean };

export function useCourseProgress(courseId: string | undefined, studentId: string | undefined) {
  const qc = useQueryClient();
  const key = ["lesson-progress", courseId, studentId] as const;
  const { data } = useQuery({
    enabled: !!courseId && !!studentId,
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lesson_progress")
        .select("lesson_id, percent, completed")
        .eq("student_id", studentId!)
        .eq("course_id", courseId!);
      if (error) throw error;
      return (data ?? []) as Array<{ lesson_id: string } & Progress>;
    },
  });
  const map = useMemo(() => {
    const m = new Map<string, Progress>();
    for (const r of data ?? []) m.set(r.lesson_id, { percent: r.percent, completed: r.completed });
    return m;
  }, [data]);

  const mut = useMutation({
    mutationFn: async (v: { lessonId: string; next: boolean }) => {
      if (!studentId || !courseId) throw new Error("Você precisa estar autenticado.");
      const nowIso = new Date().toISOString();
      const { error } = await supabase.from("lesson_progress").upsert(
        {
          student_id: studentId,
          lesson_id: v.lessonId,
          course_id: courseId,
          percent: v.next ? 100 : 0,
          completed: v.next,
          completed_at: v.next ? nowIso : null,
          updated_at: nowIso,
        },
        { onConflict: "student_id,lesson_id" },
      );
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: key });
      qc.invalidateQueries({ queryKey: ["course-progress-summary", studentId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const pct = (id: string) => {
    const p = map.get(id);
    return p?.completed ? 100 : (p?.percent ?? 0);
  };
  const done = (id: string) => !!map.get(id)?.completed;
  const toggle = (id: string) => mut.mutate({ lessonId: id, next: !done(id) });
  return { pct, done, toggle };
}

type Prog = ReturnType<typeof useCourseProgress>;

// --- pieces ----------------------------------------------------------------

function Thumb({ course, lesson }: { course: CourseLike; lesson: FlatLesson }) {
  if (lesson.thumbnail_url) return <img src={lesson.thumbnail_url} alt="" loading="lazy" />;
  return <CourseArt seed={`${course.id}:${lesson.id}`} color={courseColor(course)} shape="wide" />;
}

function CheckToggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`sx-check${on ? " on" : ""}`}
      title={on ? "Marcar como não concluída" : "Marcar como concluída"}
      aria-pressed={on}
      aria-label={on ? "Marcar como não concluída" : "Marcar como concluída"}
    >
      <Check size={13} strokeWidth={2.4} />
    </button>
  );
}

function Ring({ percent, done, total }: { percent: number; done: number; total: number }) {
  const r = 54;
  const c = 2 * Math.PI * r;
  const a = (percent / 100) * Math.PI * 2 - Math.PI / 2;
  return (
    <div className="sx-ring" aria-label={`${percent}% concluído`}>
      <svg viewBox="0 0 132 132" aria-hidden="true">
        <defs>
          <linearGradient id="sxRing" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#7CC8FF" />
            <stop offset=".5" stopColor="#8E8CFF" />
            <stop offset="1" stopColor="#C59BFF" />
          </linearGradient>
        </defs>
        <circle
          cx="66"
          cy="66"
          r={r}
          fill="none"
          stroke="rgba(255,255,255,.14)"
          strokeDasharray="2 5"
        />
        {percent > 0 && (
          <circle
            cx="66"
            cy="66"
            r={r}
            fill="none"
            stroke="url(#sxRing)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray={`${(percent / 100) * c} ${c}`}
            transform="rotate(-90 66 66)"
          />
        )}
        <circle cx={66 + Math.cos(a) * r} cy={66 + Math.sin(a) * r} r="4" fill="#fff" />
        <circle
          cx={66 + Math.cos(a) * r}
          cy={66 + Math.sin(a) * r}
          r="9"
          fill="rgba(142,140,255,.35)"
        />
      </svg>
      <div className="v">
        <strong>{percent}%</strong>
        <span className="sx-mono">
          {done}/{total} aulas
        </span>
      </div>
    </div>
  );
}

// --- course overview ---------------------------------------------------------

export function CourseOverview({
  course,
  modules,
  prog,
  onSelect,
}: {
  course: CourseLike;
  modules: RoomModule[];
  prog: Prog;
  onSelect: (id: string) => void;
}) {
  const flat = useMemo(() => flatten(modules), [modules]);
  const total = flat.length;
  const doneCount = flat.filter((l) => prog.done(l.id)).length;
  const percent = total ? Math.round((doneCount / total) * 100) : 0;
  const started = flat.some((l) => prog.pct(l.id) > 0);
  // Next lesson: the first one not finished.
  const next = flat.find((l) => !prog.done(l.id)) ?? flat[0];
  const seconds = flat.reduce((s, l) => s + (l.duration_seconds ?? 0), 0);
  const meta = [
    "Curso",
    `${total} ${total === 1 ? "aula" : "aulas"}`,
    `${modules.length} ${modules.length === 1 ? "módulo" : "módulos"}`,
    minutes(seconds),
  ].filter(Boolean);

  return (
    <>
      <section className="sx-hero sx-chero">
        <CourseBg course={course} shape="wide" />
        <span className="shade" />
        <div className="in">
          <div className="copy">
            <span className="tag sx-mono">{meta.join(" · ")}</span>
            <h1>{course.title}</h1>
            {course.description && <p className="line-clamp-3">{course.description}</p>}
            {next && (
              <div className="sx-btns">
                <button type="button" className="sx-b1" onClick={() => onSelect(next.id)}>
                  {percent >= 100
                    ? "Rever o curso"
                    : started
                      ? `Continuar · ${next.label}`
                      : "Começar o curso"}
                  <i>
                    <Play size={14} fill="currentColor" strokeWidth={0} />
                  </i>
                </button>
                <a href="#aulas" className="sx-b2">
                  Ver as aulas
                </a>
              </div>
            )}
          </div>
          {total > 0 && <Ring percent={percent} done={doneCount} total={total} />}
        </div>
      </section>
      <Catalog course={course} modules={modules} flat={flat} prog={prog} onSelect={onSelect} />
    </>
  );
}

type ViewMode = "grid" | "list";
type GroupMode = "module" | "all";

function useStored<T extends string>(key: string, fallback: T) {
  const [v, setV] = useState<T>(fallback);
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) setV(JSON.parse(raw) as T);
    } catch {
      /* ignore */
    }
  }, [key]);
  const set = (x: T) => {
    setV(x);
    try {
      window.localStorage.setItem(key, JSON.stringify(x));
    } catch {
      /* ignore */
    }
  };
  return [v, set] as const;
}

function Catalog({
  course,
  modules,
  flat,
  prog,
  onSelect,
}: {
  course: CourseLike;
  modules: RoomModule[];
  flat: FlatLesson[];
  prog: Prog;
  onSelect: (id: string) => void;
}) {
  const [view, setView] = useStored<ViewMode>("andromeda:lesson-view", "grid");
  const [group, setGroup] = useStored<GroupMode>("andromeda:lesson-group", "module");
  const current = flat.find((l) => !prog.done(l.id))?.id;
  const aspect = aspectRatioStyle(course.card_aspect_video ?? "16:9", course.card_aspect_custom);

  const render = (ls: FlatLesson[]) =>
    view === "grid" ? (
      <div className="sx-lgrid">
        {ls.map((l) => (
          <LessonCard
            key={l.id}
            course={course}
            l={l}
            prog={prog}
            aspect={aspect}
            onSelect={onSelect}
          />
        ))}
      </div>
    ) : (
      <div className="sx-llist">
        {ls.map((l) => (
          <LessonRow
            key={l.id}
            course={course}
            l={l}
            prog={prog}
            current={l.id === current}
            onSelect={onSelect}
          />
        ))}
      </div>
    );

  return (
    <section id="aulas" className="sx-sec" style={{ scrollMarginTop: 24 }}>
      <div className="sx-sec-h">
        <h2>
          <span className="n sx-mono">01 /</span>
          Conteúdo do curso
        </h2>
        {flat.length > 0 && (
          <div className="sx-tools">
            <div className="sx-seg sx-mono" role="group" aria-label="Agrupar">
              <button
                type="button"
                className={group === "module" ? "on" : ""}
                onClick={() => setGroup("module")}
              >
                Por módulo
              </button>
              <button
                type="button"
                className={group === "all" ? "on" : ""}
                onClick={() => setGroup("all")}
              >
                Todas
              </button>
            </div>
            <div className="sx-seg" role="group" aria-label="Visual">
              <button
                type="button"
                aria-label="Grade"
                className={view === "grid" ? "on" : ""}
                onClick={() => setView("grid")}
              >
                <LayoutGrid size={15} strokeWidth={1.7} />
              </button>
              <button
                type="button"
                aria-label="Lista"
                className={view === "list" ? "on" : ""}
                onClick={() => setView("list")}
              >
                <List size={15} strokeWidth={1.7} />
              </button>
            </div>
          </div>
        )}
      </div>

      {flat.length === 0 ? (
        <div className="sx-panel sx-mono" style={{ color: "var(--mut)", fontSize: 12 }}>
          Este curso ainda não tem aulas publicadas.
        </div>
      ) : group === "all" ? (
        render(flat)
      ) : (
        modules.map((m, mi) => {
          const ls = flat.filter((l) => l.moduleIndex === mi);
          const sec = ls.reduce((s, l) => s + (l.duration_seconds ?? 0), 0);
          const d = ls.filter((l) => prog.done(l.id)).length;
          return (
            <div key={m.id} className="sx-mod">
              <div className="sx-mod-h">
                <span className="sx-mono k">Módulo {two(mi + 1)}</span>
                <h3>{m.title}</h3>
                <span className="ln" />
                <span className="sx-mono meta">
                  {d}/{ls.length} aulas{minutes(sec) ? ` · ${minutes(sec)}` : ""}
                </span>
              </div>
              {ls.length ? (
                render(ls)
              ) : (
                <p className="sx-mono" style={{ color: "var(--dim)", fontSize: 11 }}>
                  Nenhuma aula neste módulo ainda.
                </p>
              )}
            </div>
          );
        })
      )}
    </section>
  );
}

function LessonCard({
  course,
  l,
  prog,
  aspect,
  onSelect,
}: {
  course: CourseLike;
  l: FlatLesson;
  prog: Prog;
  aspect: React.CSSProperties;
  onSelect: (id: string) => void;
}) {
  const p = prog.pct(l.id);
  const done = prog.done(l.id);
  return (
    <div className="sx-card sx-lcard">
      <button type="button" className="hit" onClick={() => onSelect(l.id)}>
        <span className="pic" style={{ display: "block", ...aspect }}>
          <Thumb course={course} lesson={l} />
          <span className="lbl sx-mono">{two(l.n + 1)}</span>
          {done && <span className="ok sx-mono">✓ Concluída</span>}
          <span className="play">
            <span>
              <Play size={18} fill="currentColor" strokeWidth={0} />
            </span>
          </span>
        </span>
        <span className="sx-prog" style={{ display: "block" }}>
          <span style={{ width: `${p}%` }} />
        </span>
        <span className="txt" style={{ display: "block" }}>
          <b>{l.title}</b>
          <small className="sx-mono">
            {l.label}
            {minutes(l.duration_seconds) ? ` · ${minutes(l.duration_seconds)}` : ""}
            {p > 0 && p < 100 ? ` · ${p}%` : ""}
          </small>
        </span>
      </button>
      <CheckToggle on={done} onClick={() => prog.toggle(l.id)} />
    </div>
  );
}

function LessonRow({
  course,
  l,
  prog,
  current,
  active,
  compact,
  onSelect,
}: {
  course: CourseLike;
  l: FlatLesson;
  prog: Prog;
  current?: boolean;
  active?: boolean;
  compact?: boolean;
  onSelect: (id: string) => void;
}) {
  const p = prog.pct(l.id);
  const done = prog.done(l.id);
  const state = done ? "done" : current ? "cur" : "next";
  return (
    <div className={`sx-lrow${active ? " on" : ""}${compact ? " compact" : ""}`}>
      <button
        type="button"
        className="hit"
        onClick={() => onSelect(l.id)}
        aria-current={active || undefined}
      >
        <span className={`sx-star sm ${active ? "cur" : state}`}>
          {done && !active ? "" : two(l.n + 1)}
        </span>
        {!compact && (
          <span className="th">
            <Thumb course={course} lesson={l} />
          </span>
        )}
        <span className="t">
          <b>{l.title}</b>
          <small className="sx-mono">
            {active
              ? "Assistindo agora"
              : `${l.label}${minutes(l.duration_seconds) ? ` · ${minutes(l.duration_seconds)}` : ""}${
                  p > 0 && p < 100 ? ` · ${p}%` : ""
                }`}
          </small>
          {!compact && l.description && <span className="d">{l.description}</span>}
        </span>
      </button>
      <CheckToggle on={done} onClick={() => prog.toggle(l.id)} />
    </div>
  );
}

// --- lesson room -------------------------------------------------------------

export function LessonRoom({
  course,
  modules,
  lesson,
  prog,
  player,
  onSelect,
}: {
  course: CourseLike;
  modules: RoomModule[];
  lesson: RoomLesson;
  prog: Prog;
  player: React.ReactNode;
  onSelect: (id: string) => void;
}) {
  const flat = useMemo(() => flatten(modules), [modules]);
  const i = flat.findIndex((l) => l.id === lesson.id);
  const fl = flat[i];
  const prev = i > 0 ? flat[i - 1] : null;
  const next = i >= 0 && i < flat.length - 1 ? flat[i + 1] : null;
  const done = prog.done(lesson.id);
  const doneCount = flat.filter((l) => prog.done(l.id)).length;
  const percent = flat.length ? Math.round((doneCount / flat.length) * 100) : 0;

  return (
    <div className="sx-room">
      <div className="main">
        <div className="sx-player">{player}</div>
        <p className="sx-protect sx-mono">
          <Lock size={11} /> Conteúdo exclusivo para alunos · compartilhamento não autorizado
        </p>

        <p className="sx-eyebrow sx-mono" style={{ marginTop: 26 }}>
          <span className="sx-dot" />
          {fl ? `${fl.label} · Módulo ${two(fl.moduleIndex + 1)} — ${fl.moduleTitle}` : "Aula"}
        </p>
        <h1 className="sx-room-h">{lesson.title}</h1>

        <div className="sx-btns sx-room-act">
          <button
            type="button"
            className={`sx-b2 sx-done${done ? " on" : ""}`}
            onClick={() => prog.toggle(lesson.id)}
          >
            <Check size={16} strokeWidth={2.2} />
            {done ? "Concluída" : "Marcar como concluída"}
          </button>
          {prev && (
            <button
              type="button"
              className="sx-b2"
              onClick={() => onSelect(prev.id)}
              aria-label="Aula anterior"
            >
              <ArrowLeft size={16} />
            </button>
          )}
          {next && (
            <button type="button" className="sx-b1" onClick={() => onSelect(next.id)}>
              Próxima aula
              <i>
                <ArrowRight size={16} />
              </i>
            </button>
          )}
        </div>

        {lesson.description && <p className="sx-room-desc">{lesson.description}</p>}

        {lesson.extra_info && (
          <div className="sx-panel" style={{ marginTop: 28 }}>
            <p className="sx-mono" style={{ margin: 0, fontSize: 11, color: "var(--mut)" }}>
              Informações adicionais
            </p>
            <div className="sx-room-extra">{lesson.extra_info}</div>
          </div>
        )}

        <Materials lessonId={lesson.id} />
      </div>

      <aside className="side sx-panel" aria-label="Aulas do curso">
        <p className="sx-mono" style={{ margin: 0, fontSize: 11, color: "var(--mut)" }}>
          Conteúdo do curso
        </p>
        <h3 style={{ marginTop: 8 }}>
          <span className="sx-serif">{course.title}</span>
        </h3>
        <div className="sx-side-prog sx-mono">
          <span>
            {doneCount}/{flat.length} aulas
          </span>
          <span>{percent}%</span>
        </div>
        <span className="sx-prog" style={{ display: "block" }}>
          <span style={{ width: `${percent}%` }} />
        </span>
        <div className="list">
          {modules.map((m, mi) => {
            const ls = flat.filter((l) => l.moduleIndex === mi);
            if (!ls.length) return null;
            return (
              <div key={m.id}>
                <p className="sx-side-mod sx-mono">
                  {two(mi + 1)} · {m.title}
                </p>
                {ls.map((l) => (
                  <LessonRow
                    key={l.id}
                    course={course}
                    l={l}
                    prog={prog}
                    active={l.id === lesson.id}
                    compact
                    onSelect={onSelect}
                  />
                ))}
              </div>
            );
          })}
        </div>
      </aside>
    </div>
  );
}

export function ExternalLesson({ url }: { url: string }) {
  return (
    <div className="sx-ext">
      <p className="sx-mono" style={{ margin: 0, fontSize: 11, color: "var(--mut)" }}>
        Conteúdo externo
      </p>
      <p className="sx-h1" style={{ fontSize: 28, marginTop: 12 }}>
        Esta aula abre em <span className="sx-serif">outra página.</span>
      </p>
      <div className="sx-btns" style={{ justifyContent: "center", marginTop: 20 }}>
        <a href={url} target="_blank" rel="noopener noreferrer" className="sx-b1">
          Acessar conteúdo
          <i>
            <ExternalLink size={15} />
          </i>
        </a>
      </div>
    </div>
  );
}

// --- materials -----------------------------------------------------------------

type Material = {
  id: string;
  name: string;
  url: string;
  material_type: string;
  storage_path: string | null;
};

const iconFor = (t: string) =>
  t === "pdf" ? FileText : t === "image" ? ImageIcon : t === "link" ? ExternalLink : FileIcon;
const labelFor = (t: string) =>
  t === "pdf" ? "PDF" : t === "image" ? "Imagem" : t === "link" ? "Link" : "Arquivo";

function Materials({ lessonId }: { lessonId: string }) {
  const { data } = useQuery({
    queryKey: ["student-materials", lessonId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lesson_materials")
        .select("*")
        .eq("lesson_id", lessonId)
        .order("position");
      if (error) throw error;
      return (data ?? []) as Material[];
    },
  });

  async function open(m: Material) {
    if (!m.storage_path) {
      window.open(m.url, "_blank", "noopener");
      return;
    }
    const { data: s, error } = await supabase.storage
      .from("lesson-materials")
      .createSignedUrl(m.storage_path, 60 * 30);
    if (error || !s?.signedUrl) {
      toast.error("Não foi possível abrir o material.");
      return;
    }
    window.open(s.signedUrl, "_blank", "noopener");
  }

  if (!data?.length) return null;
  return (
    <div style={{ marginTop: 34 }}>
      <div className="sx-sec-h">
        <h2 style={{ fontSize: 20 }}>Materiais de apoio</h2>
        <span className="aside sx-mono">
          {data.length} {data.length === 1 ? "arquivo" : "arquivos"}
        </span>
      </div>
      <div className="sx-mats">
        {data.map((m) => {
          const Icon = iconFor(m.material_type);
          return (
            <button key={m.id} type="button" className="sx-mat" onClick={() => open(m)}>
              <span className="ic">
                <Icon size={18} strokeWidth={1.6} />
              </span>
              <span className="t">
                <b>{m.name}</b>
                <small className="sx-mono">{labelFor(m.material_type)}</small>
              </span>
              {m.storage_path ? (
                <Download size={16} strokeWidth={1.6} />
              ) : (
                <ExternalLink size={16} strokeWidth={1.6} />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
