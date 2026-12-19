import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

import { Button } from "@/components/ui/button";
import { ChevronLeft, LogOut, Eye } from "lucide-react";
import { VideoPlayer, type VideoProgressData, type VideoProvider } from "@/lib/video-player";
import { CommunityHub } from "@/components/community/community-hub";
import { AvatarMenu } from "@/components/student/avatar-menu";
import { StudentShell } from "@/components/student/v2/student-shell";
import {
  CourseOverview,
  ExternalLesson,
  LessonRoom,
  flatten,
  useCourseProgress,
  type CourseLike,
  type RoomModule,
} from "@/components/student/v2/course-view";
import { myCoursesQuery } from "@/components/student/v2/use-student-dashboard";
import studentCss from "@/components/student/v2/student-v2.css?url";
import { useLessonSession } from "@/hooks/use-lesson-session";

export const Route = createFileRoute("/aluno/c/$slug")({
  head: () => ({
    links: [
      { rel: "stylesheet", href: studentCss },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600&family=Geist+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&display=swap",
      },
    ],
  }),
  component: StudentCourse,
  validateSearch: (s: Record<string, unknown>): { preview?: 1; lesson?: string } => ({
    ...(s.preview === "1" || s.preview === 1 || s.preview === true ? { preview: 1 as const } : {}),
    ...(typeof s.lesson === "string" && s.lesson ? { lesson: s.lesson } : {}),
  }),
});

function StudentCourse() {
  const { slug } = Route.useParams();
  const search = useSearch({ from: "/aluno/c/$slug" }) as { preview?: number; lesson?: string };
  const isPreview = search.preview === 1;
  const { user, signOut, loading, session } = useAuth();
  const navigate = useNavigate();
  // The open lesson lives in the address (?lesson=<id>): links from the student home open it
  // directly, and the browser's back button returns to the course.
  const activeLessonId = search.lesson ?? null;
  const selectLesson = useCallback(
    (id: string | null) => {
      navigate({
        to: "/aluno/c/$slug",
        params: { slug },
        search: { ...(isPreview ? { preview: 1 as const } : {}), ...(id ? { lesson: id } : {}) },
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [navigate, slug, isPreview],
  );
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/login" });
  }, [loading, session, navigate]);

  const { data: course, isLoading: courseLoading } = useQuery({
    queryKey: ["course-slug", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("courses")
        .select("*")
        .eq("slug", slug)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: modules } = useQuery({
    enabled: !!course,
    queryKey: ["course-content", course?.id, isPreview],
    queryFn: async () => {
      const modQ = supabase
        .from("modules")
        .select("*")
        .eq("course_id", course!.id)
        .order("position");
      const { data: mods, error: e1 } = await modQ;

      if (e1) throw e1;
      let lessonsQ = supabase
        .from("lessons")
        .select("*")
        .in(
          "module_id",
          (mods ?? []).map((m) => m.id),
        )
        .order("position");
      if (!isPreview) lessonsQ = lessonsQ.eq("status", "published");
      const { data: lessons, error: e2 } = await lessonsQ;
      if (e2) throw e2;
      return (mods ?? []).map((m) => ({
        ...m,
        lessons: (lessons ?? []).filter((l) => l.module_id === m.id),
      }));
    },
  });

  const { data: channels } = useQuery({
    enabled: !!course,
    queryKey: ["course-channels", course?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("community_channels")
        .select("*")
        .eq("course_id", course!.id)
        .order("position");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: channelPosts } = useQuery({
    enabled: !!activeChannelId,
    queryKey: ["channel-posts", activeChannelId, isPreview],
    queryFn: async () => {
      let q = supabase
        .from("community_posts")
        .select("*")
        .eq("channel_id", activeChannelId!)
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false });
      if (!isPreview) q = q.eq("status", "published");
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  // Auto-select first channel so community posts show as a feed by default
  useEffect(() => {
    if (
      course?.course_type === "community" &&
      !activeChannelId &&
      !activeLessonId &&
      channels &&
      channels.length > 0
    ) {
      setActiveChannelId(channels[0].id);
    }
  }, [course?.course_type, channels, activeChannelId, activeLessonId]);

  // --- Lesson progress persistence -------------------------------------
  const qc = useQueryClient();
  const lastPersistRef = useRef<{ lessonId: string; ts: number } | null>(null);

  const upsertProgress = useCallback(
    async (args: {
      lessonId: string;
      courseId: string;
      percent?: number;
      seconds?: number;
      duration?: number | null;
      completed?: boolean;
    }) => {
      if (!user?.id) return;
      const nowIso = new Date().toISOString();
      const payload: Record<string, any> = {
        student_id: user.id,
        lesson_id: args.lessonId,
        course_id: args.courseId,
        updated_at: nowIso,
      };
      if (typeof args.percent === "number")
        payload.percent = Math.max(0, Math.min(100, Math.round(args.percent)));
      if (typeof args.seconds === "number") payload.seconds_watched = args.seconds;
      if (args.duration && isFinite(args.duration)) payload.duration_seconds = args.duration;
      if (args.completed) {
        payload.completed = true;
        payload.completed_at = nowIso;
        payload.percent = 100;
      }
      const { error } = await supabase
        .from("lesson_progress")
        .upsert(payload, { onConflict: "student_id,lesson_id" });
      if (error) console.warn("lesson_progress upsert failed", error.message);
    },
    [user?.id],
  );

  // Mark a lesson as "started" when the user opens it (does not clobber existing percent).
  useEffect(() => {
    if (!user?.id || !course?.id || !activeLessonId) return;
    void supabase
      .from("lesson_progress")
      .upsert(
        {
          student_id: user.id,
          lesson_id: activeLessonId,
          course_id: course.id,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "student_id,lesson_id", ignoreDuplicates: true },
      )
      .then(({ error }) => {
        if (error && !/duplicate/i.test(error.message)) {
          console.warn("started upsert failed", error.message);
        }
      });
  }, [user?.id, course?.id, activeLessonId]);

  const { reportVideoPosition } = useLessonSession(activeLessonId, !!user?.id && !isPreview);

  const handleProgress = useCallback(
    (d: VideoProgressData) => {
      if (typeof d.seconds === "number") reportVideoPosition(d.seconds);
      if (!activeLessonId || !course?.id) return;
      // Throttle to at most one upsert per lesson per 5s.
      const now = Date.now();
      const last = lastPersistRef.current;
      if (last && last.lessonId === activeLessonId && now - last.ts < 5000) return;
      lastPersistRef.current = { lessonId: activeLessonId, ts: now };
      void upsertProgress({
        lessonId: activeLessonId,
        courseId: course.id,
        percent: d.percent,
        seconds: d.seconds,
        duration: d.duration,
      });
    },
    [activeLessonId, course?.id, upsertProgress, reportVideoPosition],
  );

  const handleEnded = useCallback(() => {
    if (!activeLessonId || !course?.id) return;
    void upsertProgress({ lessonId: activeLessonId, courseId: course.id, completed: true }).then(
      () => {
        qc.invalidateQueries({ queryKey: ["lesson-progress", course.id, user?.id] });
        qc.invalidateQueries({ queryKey: ["course-progress-summary", user?.id] });
      },
    );
  }, [activeLessonId, course?.id, qc, upsertProgress, user?.id]);

  const prog = useCourseProgress(course?.id, user?.id);
  const { data: myCourses } = useQuery(myCoursesQuery(user?.id));
  const communitySlug = myCourses?.find((c) => c.course_type === "community")?.slug ?? null;

  if (!course) {
    return (
      <div className="sx">
        <div className="sx-empty">
          {courseLoading || loading ? (
            <div className="sx-spin" />
          ) : (
            <p className="sx-mono" style={{ color: "var(--mut)", fontSize: 12 }}>
              Curso não disponível.
            </p>
          )}
        </div>
      </div>
    );
  }

  const activeLesson = modules?.flatMap((m) => m.lessons).find((l) => l.id === activeLessonId);

  if (course.course_type !== "community") {
    const roomModules = (modules ?? []) as unknown as RoomModule[];
    const roomCourse = course as unknown as CourseLike;
    const flatInfo = activeLesson
      ? flatten(roomModules).find((l) => l.id === activeLesson.id)
      : undefined;
    const hasVideo =
      activeLesson &&
      (activeLesson.video_url ||
        activeLesson.youtube_url ||
        activeLesson.video_embed ||
        activeLesson.video_id);
    const player = !activeLesson ? null : activeLesson.video_provider === "external_link" &&
      (activeLesson.video_url || activeLesson.youtube_url) ? (
      <ExternalLesson url={(activeLesson.video_url || activeLesson.youtube_url) as string} />
    ) : hasVideo ? (
      <VideoPlayer
        key={activeLesson.id}
        title={activeLesson.title}
        config={{
          provider: (activeLesson.video_provider as VideoProvider | null) ?? "youtube",
          url: activeLesson.video_url,
          externalId: activeLesson.video_id,
          embed: activeLesson.video_embed,
          legacyYoutubeUrl: activeLesson.youtube_url,
        }}
        onProgress={handleProgress}
        onEnded={handleEnded}
      />
    ) : (
      <div className="empty sx-mono">Aula sem vídeo configurado.</div>
    );

    return (
      <StudentShell active="courses" communitySlug={communitySlug}>
        <div className="sx-top">
          <nav className="sx-crumb sx-mono" aria-label="Você está em">
            {isPreview ? (
              <Link to="/expert/preview">← Painel</Link>
            ) : (
              <Link to="/aluno" preload="render">
                ← Meus cursos
              </Link>
            )}
            <span className="sep">/</span>
            {activeLesson ? (
              <>
                <button type="button" className="hide-m" onClick={() => selectLesson(null)}>
                  {course.title}
                </button>
                <span className="sep hide-m">/</span>
                <span className="cur">{flatInfo?.label ?? "Aula"}</span>
              </>
            ) : (
              <span className="cur">{course.title}</span>
            )}
          </nav>
          <AvatarMenu />
        </div>

        {isPreview && (
          <div className="sx-preview sx-mono">
            <Eye size={14} />
            <span>
              Modo preview
              {course.status !== "published" &&
                ` · ${course.status === "draft" ? "rascunho" : course.status}: alunos ainda não veem este conteúdo`}
            </span>
            <Link to="/expert/preview">Voltar ao painel</Link>
          </div>
        )}

        {activeLesson ? (
          <LessonRoom
            course={roomCourse}
            modules={roomModules}
            lesson={activeLesson as unknown as RoomModule["lessons"][number]}
            prog={prog}
            player={player}
            onSelect={selectLesson}
          />
        ) : (
          <CourseOverview
            course={roomCourse}
            modules={roomModules}
            prog={prog}
            onSelect={selectLesson}
          />
        )}
      </StudentShell>
    );
  }
  const activeChannel = channels?.find((c) => c.id === activeChannelId);
  const hasContent = (modules?.length ?? 0) > 0 || (channels?.length ?? 0) > 0;
  const pinnedPosts = (channelPosts ?? []).filter((p: any) => p.is_pinned);
  const regularPosts = (channelPosts ?? []).filter((p: any) => !p.is_pinned);

  return (
    <div
      className="andromeda-cinema min-h-screen"
      style={{ fontFamily: course.font_family || undefined }}
    >
      {isPreview && (
        <div className="bg-amber-500/15 border-b border-amber-500/40 px-6 py-2 text-amber-200 text-sm flex items-center gap-2">
          <Eye className="h-4 w-4" />
          <span>
            Você está visualizando este curso no modo <strong>preview</strong>
            {course.status !== "published" && (
              <>
                {" "}
                — status atual:{" "}
                <strong>{course.status === "draft" ? "rascunho" : course.status}</strong> (alunos
                ainda não veem este conteúdo)
              </>
            )}
            .
          </span>
          <Link to="/expert/preview" className="ml-auto underline">
            Voltar ao painel
          </Link>
        </div>
      )}

      <header className="absolute top-0 inset-x-0 z-40 bg-gradient-to-b from-[#0a0a1a] to-transparent">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {isPreview ? (
              <Link
                to="/expert/preview"
                className="text-white/70 hover:text-white text-sm flex items-center"
              >
                <ChevronLeft className="h-4 w-4 mr-1" /> Voltar ao painel
              </Link>
            ) : (
              <Link
                to="/aluno"
                preload="render"
                className="text-white/70 hover:text-white text-sm flex items-center"
              >
                <ChevronLeft className="h-4 w-4 mr-1" /> Meus cursos
              </Link>
            )}
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-white/60">{user?.email}</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={signOut}
              className="text-white/80 hover:text-white hover:bg-white/5"
            >
              <LogOut className="mr-1.5 h-3.5 w-3.5" /> Sair
            </Button>
          </div>
        </div>
      </header>

      <CommunityHub course={course} channels={channels ?? []} isPreview={isPreview} />
    </div>
  );
}
