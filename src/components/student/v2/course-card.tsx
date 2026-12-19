import { CourseArt } from "@/components/student/v2/course-art";
import { courseColor, type Course } from "@/components/student/v2/use-student-dashboard";

// What a course shows on the student home, following the producer's card options:
// art mode, vertical poster, title on/off, badge and card shape.

type Img = Pick<Course, "id" | "cover_fit" | "cover_position" | "accent_color" | "primary_color"> &
  Partial<Pick<Course, "cover_url" | "poster_url" | "card_art_mode">>;

const two = (n: number) => String(n).padStart(2, "0");

function imageFor(c: Img | undefined, shape: "wide" | "poster" | "square") {
  if (!c || c.card_art_mode === "art") return null;
  // Tall cards prefer the vertical poster, wide ones the horizontal cover.
  return shape === "wide" ? c.cover_url || c.poster_url : c.poster_url || c.cover_url;
}

// Background of a course: the producer's image when there is one, otherwise its own generated sky.
export function CourseBg({
  course,
  shape,
  className = "bg",
}: {
  course: Img | undefined;
  shape: "wide" | "poster" | "square";
  className?: string;
}) {
  const url = imageFor(course, shape);
  if (url && course) {
    return (
      <span
        className={className}
        style={{
          backgroundImage: `url(${url})`,
          backgroundSize: course.cover_fit === "contain" ? "contain" : "cover",
          backgroundPosition: course.cover_position || "center",
          backgroundRepeat: "no-repeat",
          backgroundColor: course.accent_color || "#0a0a14",
        }}
      />
    );
  }
  return (
    <span className={className}>
      <CourseArt seed={course?.id ?? "andromeda"} color={courseColor(course)} shape={shape} />
    </span>
  );
}

export const HOME_CARD_ASPECTS = [
  { value: "2:3", label: "2:3 — Pôster (padrão)" },
  { value: "4:5", label: "4:5 — Feed Instagram" },
  { value: "1:1", label: "1:1 — Quadrado" },
  { value: "16:9", label: "16:9 — Horizontal (ocupa 2 colunas)" },
];

export const CARD_BADGES = ["Novo", "Bônus", "Em breve", "Ao vivo", "Exclusivo"];

type PosterProps = {
  course: Img &
    Pick<Course, "title" | "course_type"> &
    Partial<Pick<Course, "card_show_title" | "card_badge" | "home_card_aspect">>;
  index: number;
  percent: number;
  lessonsCount: number;
};

export function CoursePoster({ course, index, percent, lessonsCount }: PosterProps) {
  const community = course.course_type === "community";
  const aspect = course.home_card_aspect || "2:3";
  const wide = aspect === "16:9";
  const showTitle = course.card_show_title !== false;
  const badge = course.card_badge?.trim();

  return (
    <>
      <CourseBg course={course} shape={wide ? "wide" : "poster"} />
      <span className="shade" />
      <span className="k sx-mono">
        {two(index + 1)} / {community ? "Comunidade" : "Curso"}
      </span>
      {badge && <span className="badge sx-mono">{badge}</span>}
      {showTitle ? (
        <span className="ttl">{course.title}</span>
      ) : (
        <span className="sx-sr">{course.title}</span>
      )}
      {community ? (
        <span className="pc sx-mono">
          <span>Entrar</span>
          <span>→</span>
        </span>
      ) : (
        <>
          <span className="pc sx-mono">
            <span>
              {percent >= 100
                ? "Concluído"
                : percent > 0
                  ? "Em andamento"
                  : `${lessonsCount} ${lessonsCount === 1 ? "aula" : "aulas"}`}
            </span>
            <span>{percent}%</span>
          </span>
          <span className="sx-prog" style={{ display: "block" }}>
            <span style={{ width: `${percent}%` }} />
          </span>
        </>
      )}
    </>
  );
}

// Class and style for the card element itself, so the grid can lay out mixed shapes.
export function posterFrame(aspect: string | null | undefined) {
  const a = aspect || "2:3";
  return {
    className: `sx-poster${a === "16:9" ? " wide" : ""}`,
    style: { aspectRatio: a.replace(":", " / ") },
  };
}
