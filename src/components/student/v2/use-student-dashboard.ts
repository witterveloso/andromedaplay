import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

// Everything the student home shows, built from the student's real enrollments and progress.

export type Course = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  course_type: string;
  cover_url: string | null;
  cover_fit: string | null;
  cover_position: string | null;
  primary_color: string | null;
  accent_color: string | null;
  // Card options (may be missing until the migration runs).
  poster_url?: string | null;
  card_art_mode?: string | null;
  card_show_title?: boolean | null;
  card_badge?: string | null;
  home_card_aspect?: string | null;
};

type LessonRow = {
  id: string;
  title: string;
  position: number;
  module_id: string;
  course_id: string;
  duration_seconds: number | null;
  thumbnail_url: string | null;
};

type ModuleRow = { id: string; title: string; position: number; course_id: string };

type ProgressRow = {
  lesson_id: string;
  course_id: string;
  percent: number;
  completed: boolean;
  seconds_watched: number;
  duration_seconds: number | null;
  updated_at: string;
  completed_at: string | null;
};

type LiveRow = {
  id: string;
  title: string | null;
  course_id: string;
  is_live_active: boolean;
  live_started_at: string | null;
  created_at: string;
};

export type LessonInfo = LessonRow & {
  label: string; // "Aula 2.3"
  moduleTitle: string;
  index: number; // order inside the course
};

export type WatchItem = {
  lesson: LessonInfo;
  course: Course;
  percent: number;
  minutesLeft: number | null;
};

export type CourseSummary = {
  course: Course;
  lessons: LessonInfo[];
  modulesCount: number;
  percent: number;
  completedCount: number;
  nextLesson: LessonInfo | null;
  lastActivity: string | null;
};

export type LiveItem = LiveRow & { course: Course };

export function courseColor(c: Pick<Course, "primary_color"> | undefined | null) {
  return c?.primary_color || "#4B32C9";
}

export function coverStyle(c: Course | undefined | null): React.CSSProperties {
  if (!c?.cover_url) {
    return {
      background: `linear-gradient(135deg, ${c?.primary_color ?? "#4B32C9"}, ${c?.accent_color ?? "#1E1E5A"})`,
    };
  }
  return {
    backgroundImage: `url(${c.cover_url})`,
    backgroundSize: c.cover_fit === "contain" ? "contain" : "cover",
    backgroundPosition: c.cover_position || "center",
    backgroundRepeat: "no-repeat",
    backgroundColor: c.accent_color || "#0a0a14",
  };
}

function localDay(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

// The student's active courses; shared by the home and the course page (same cache).
export function myCoursesQuery(userId: string | undefined) {
  return {
    enabled: !!userId,
    queryKey: ["my-courses", userId],
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("enrollments")
        .select("course_id, created_at, courses:courses!enrollments_course_id_fkey(*)")
        .eq("student_id", userId!)
        .eq("status", "active")
        .order("created_at", { ascending: false });
      if (error) throw error;
      const byId = new Map<string, Course>();
      for (const r of (data ?? []) as Array<{ courses: Course | null }>) {
        if (r.courses && !byId.has(r.courses.id)) byId.set(r.courses.id, r.courses);
      }
      return Array.from(byId.values());
    },
  };
}

export function useStudentDashboard(userId: string | undefined) {
  const coursesQ = useQuery(myCoursesQuery(userId));

  const courses = coursesQ.data;
  const courseIds = useMemo(() => (courses ?? []).map((c) => c.id), [courses]);

  const contentQ = useQuery({
    enabled: !!userId && courseIds.length > 0,
    queryKey: ["student-dashboard", userId, courseIds.join(",")],
    staleTime: 30_000,
    queryFn: async () => {
      const [mods, lessons, progress, lives] = await Promise.all([
        supabase
          .from("modules")
          .select("id, title, position, course_id")
          .in("course_id", courseIds),
        supabase
          .from("lessons")
          .select("id, title, position, module_id, course_id, duration_seconds, thumbnail_url")
          .in("course_id", courseIds)
          .eq("status", "published"),
        supabase
          .from("lesson_progress")
          .select(
            "lesson_id, course_id, percent, completed, seconds_watched, duration_seconds, updated_at, completed_at",
          )
          .eq("student_id", userId!)
          .in("course_id", courseIds)
          .order("updated_at", { ascending: false })
          .limit(500),
        supabase
          .from("community_posts")
          .select("id, title, course_id, is_live_active, live_started_at, created_at")
          .in("course_id", courseIds)
          .eq("post_type", "live")
          .eq("status", "published")
          .order("created_at", { ascending: false })
          .limit(6),
      ]);
      return {
        modules: (mods.data ?? []) as ModuleRow[],
        lessons: (lessons.data ?? []) as LessonRow[],
        progress: (progress.data ?? []) as ProgressRow[],
        lives: (lives.data ?? []) as LiveRow[],
      };
    },
  });

  const derived = useMemo(() => {
    const list = courses ?? [];
    const content = contentQ.data;
    const byCourse = new Map(list.map((c) => [c.id, c]));
    const progressByLesson = new Map<string, ProgressRow>();
    for (const p of content?.progress ?? []) progressByLesson.set(p.lesson_id, p);

    // Lessons in course order, with "Aula módulo.aula" labels.
    const lessonsByCourse = new Map<string, LessonInfo[]>();
    const lessonById = new Map<string, LessonInfo>();
    const modulesCount = new Map<string, number>();
    for (const c of list) {
      const mods = (content?.modules ?? [])
        .filter((m) => m.course_id === c.id)
        .sort((a, b) => a.position - b.position);
      modulesCount.set(c.id, mods.length);
      const out: LessonInfo[] = [];
      mods.forEach((m, mi) => {
        (content?.lessons ?? [])
          .filter((l) => l.module_id === m.id)
          .sort((a, b) => a.position - b.position)
          .forEach((l, li) => {
            const info: LessonInfo = {
              ...l,
              label: `Aula ${mi + 1}.${li + 1}`,
              moduleTitle: m.title,
              index: out.length,
            };
            out.push(info);
            lessonById.set(l.id, info);
          });
      });
      lessonsByCourse.set(c.id, out);
    }

    const summaries: CourseSummary[] = list.map((c) => {
      const lessons = lessonsByCourse.get(c.id) ?? [];
      let sum = 0;
      let completedCount = 0;
      let lastActivity: string | null = null;
      for (const l of lessons) {
        const p = progressByLesson.get(l.id);
        if (!p) continue;
        sum += p.completed ? 100 : (p.percent ?? 0);
        if (p.completed) completedCount++;
        if (!lastActivity || p.updated_at > lastActivity) lastActivity = p.updated_at;
      }
      const nextLesson =
        lessons.find((l) => {
          const p = progressByLesson.get(l.id);
          return p && !p.completed && (p.percent ?? 0) < 100;
        }) ??
        lessons.find((l) => !progressByLesson.get(l.id)?.completed) ??
        null;
      return {
        course: c,
        lessons,
        modulesCount: modulesCount.get(c.id) ?? 0,
        percent: lessons.length ? Math.round(sum / lessons.length) : 0,
        completedCount,
        nextLesson,
        lastActivity,
      };
    });

    const watching: WatchItem[] = [];
    for (const p of content?.progress ?? []) {
      if (p.completed || (p.percent ?? 0) >= 100) continue;
      const lesson = lessonById.get(p.lesson_id);
      const course = byCourse.get(p.course_id);
      if (!lesson || !course) continue;
      const dur = lesson.duration_seconds ?? p.duration_seconds;
      const minutesLeft = dur
        ? Math.max(1, Math.round((dur - (p.seconds_watched ?? 0)) / 60))
        : null;
      watching.push({ lesson, course, percent: p.percent ?? 0, minutesLeft });
      if (watching.length >= 8) break;
    }

    // Featured course: the one studied most recently, otherwise the newest enrollment.
    const featured =
      [...summaries]
        .filter((s) => s.lastActivity)
        .sort((a, b) => (b.lastActivity! > a.lastActivity! ? 1 : -1))[0] ??
      summaries[0] ??
      null;

    // Week and streak, from real activity dates.
    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setHours(0, 0, 0, 0);
    weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
    const completedThisWeek = (content?.progress ?? []).filter(
      (p) => p.completed && p.completed_at && new Date(p.completed_at) >= weekStart,
    ).length;
    const days = new Set((content?.progress ?? []).map((p) => localDay(p.updated_at)));
    let streak = 0;
    const cursor = new Date(now);
    if (!days.has(localDay(cursor.toISOString()))) cursor.setDate(cursor.getDate() - 1);
    while (days.has(localDay(cursor.toISOString()))) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }

    const lives: LiveItem[] = (content?.lives ?? [])
      .filter((l) => byCourse.has(l.course_id))
      .map((l) => ({ ...l, course: byCourse.get(l.course_id)! }))
      .sort((a, b) => Number(b.is_live_active) - Number(a.is_live_active))
      .slice(0, 3);

    return { summaries, watching, featured, completedThisWeek, streak, lives };
  }, [courses, contentQ.data]);

  return {
    courses,
    loading: coursesQ.isLoading,
    contentLoading: contentQ.isLoading,
    ...derived,
  };
}
