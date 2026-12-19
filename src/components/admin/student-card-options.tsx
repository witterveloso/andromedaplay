import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ImageUploadCrop } from "@/components/ui/image-upload-crop";
import {
  CARD_BADGES,
  CoursePoster,
  HOME_CARD_ASPECTS,
  posterFrame,
} from "@/components/student/v2/course-card";
import studentCss from "@/components/student/v2/student-v2.css?url";

// Producer's options for how the course card looks on the student home, with a live preview
// drawn by the very component the student area uses.

type CardFields = {
  id?: string;
  title: string;
  slug: string;
  cover_url: string | null;
  primary_color: string;
  accent_color: string;
  course_type: "video" | "community";
  poster_url?: string | null;
  card_art_mode?: string;
  card_show_title?: boolean;
  card_badge?: string | null;
  home_card_aspect?: string;
};

type Props<T extends CardFields> = {
  form: T;
  update: <K extends keyof T>(k: K, v: T[K]) => void;
};

const NO_BADGE = "__none";
const CUSTOM = "__custom";

export function StudentCardOptions<T extends CardFields>({ form, update }: Props<T>) {
  const set = update as (k: keyof CardFields, v: unknown) => void;
  const artMode = form.card_art_mode ?? "auto";
  const badge = form.card_badge ?? "";
  const badgeChoice = !badge ? NO_BADGE : CARD_BADGES.includes(badge) ? badge : CUSTOM;
  const aspect = form.home_card_aspect ?? "2:3";
  const frame = posterFrame(aspect);

  return (
    <div className="space-y-4 border-t border-border/50 pt-2">
      <div>
        <h3 className="mb-1 mt-4 font-semibold">Card na área do aluno</h3>
        <p className="text-sm text-muted-foreground">
          Como este curso aparece em “Seus cursos e comunidades”. A prévia ao lado é o card real.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-[1fr_220px]">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Imagem do card</Label>
            <Select value={artMode} onValueChange={(v) => set("card_art_mode", v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">
                  Usar a capa enviada (ou a arte, se não houver capa)
                </SelectItem>
                <SelectItem value="art">Sempre a arte de constelação Andromeda</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {artMode !== "art" && (
            <ImageUploadCrop
              label="Capa vertical (pôster)"
              value={form.poster_url ?? ""}
              onChange={(v) => set("poster_url", v)}
              folder="posters"
              aspect={2 / 3}
              recommended={{ width: 800, height: 1200 }}
              previewClassName="aspect-[2/3] w-32"
              hint="Usada nos cards verticais. Sem ela, usamos a capa horizontal recortada."
            />
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Formato do card</Label>
              <Select value={aspect} onValueChange={(v) => set("home_card_aspect", v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HOME_CARD_ASPECTS.map((a) => (
                    <SelectItem key={a.value} value={a.value}>
                      {a.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Selo</Label>
              <Select
                value={badgeChoice}
                onValueChange={(v) =>
                  set("card_badge", v === NO_BADGE ? "" : v === CUSTOM ? badge || "Destaque" : v)
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_BADGE}>Sem selo</SelectItem>
                  {CARD_BADGES.map((b) => (
                    <SelectItem key={b} value={b}>
                      {b}
                    </SelectItem>
                  ))}
                  <SelectItem value={CUSTOM}>Texto próprio…</SelectItem>
                </SelectContent>
              </Select>
              {badgeChoice === CUSTOM && (
                <Input
                  maxLength={20}
                  value={badge}
                  onChange={(e) => set("card_badge", e.target.value)}
                  placeholder="Até 20 letras"
                />
              )}
            </div>
          </div>

          <label className="flex items-center justify-between gap-4 rounded-lg border border-border/60 p-3">
            <span>
              <span className="block text-sm font-medium">Mostrar o título no card</span>
              <span className="block text-xs text-muted-foreground">
                Desligue se a capa já tem o nome do curso escrito.
              </span>
            </span>
            <Switch
              checked={form.card_show_title !== false}
              onCheckedChange={(v) => set("card_show_title", v)}
            />
          </label>
        </div>

        <div>
          <Label className="mb-2 block">Prévia</Label>
          <link rel="stylesheet" href={studentCss} precedence="default" />
          <link
            rel="stylesheet"
            href="https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600&family=Geist+Mono:wght@400;500&display=swap"
            precedence="default"
          />
          <div className="sx rounded-2xl p-3" style={{ minHeight: 0 }}>
            <div
              className={frame.className}
              style={{ ...frame.style, gridColumn: "auto", width: "100%" }}
            >
              <CoursePoster
                course={{
                  // Same seed as the student area, so the art matches.
                  id: form.id || form.slug || "novo-curso",
                  title: form.title || "Nome do curso",
                  course_type: form.course_type,
                  cover_url: form.cover_url,
                  cover_fit: null,
                  cover_position: null,
                  primary_color: form.primary_color,
                  accent_color: form.accent_color,
                  poster_url: form.poster_url,
                  card_art_mode: artMode,
                  card_show_title: form.card_show_title,
                  card_badge: badge,
                  home_card_aspect: aspect,
                }}
                index={0}
                percent={form.course_type === "community" ? 0 : 35}
                lessonsCount={12}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
