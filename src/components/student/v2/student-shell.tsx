import { Link } from "@tanstack/react-router";
import { memo, type ReactNode } from "react";
import { Home, LayoutGrid, MessageCircle, UserRound } from "lucide-react";

// Frame of the student area, in the same visual language as the public home:
// a still starfield behind everything, a glass rail on wide screens and a glass bar on phones.

type Props = {
  active: "home" | "courses" | "community" | "profile";
  communitySlug?: string | null;
  children: ReactNode;
};

const Sky = memo(function Sky() {
  // Fixed, seeded starfield: the same stars on every visit, drawn once.
  let x = 7;
  const r = () => ((x = (x * 16807) % 2147483647), x / 2147483647);
  const stars = Array.from({ length: 220 }, () => ({
    cx: r() * 1600,
    cy: r() * 1000,
    r: r() < 0.92 ? 0.4 + r() * 0.6 : 1 + r() * 0.8,
    o: 0.15 + r() * 0.6,
  }));
  return (
    <div className="sx-sky" aria-hidden="true">
      <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
        {stars.map((s, i) => (
          <circle key={i} cx={s.cx} cy={s.cy} r={s.r} fill="#dfe5ff" opacity={s.o} />
        ))}
      </svg>
    </div>
  );
});

export function StudentShell({ active, communitySlug, children }: Props) {
  const items = [
    { id: "home", label: "Início", icon: Home, to: "/aluno" as const, hash: undefined },
    { id: "courses", label: "Cursos", icon: LayoutGrid, to: "/aluno" as const, hash: "cursos" },
    ...(communitySlug
      ? [{ id: "community", label: "Comunidade", icon: MessageCircle, slug: communitySlug }]
      : []),
    {
      id: "profile",
      label: "Perfil",
      icon: UserRound,
      to: "/aluno/perfil" as const,
      hash: undefined,
    },
  ] as const;

  const render = (it: (typeof items)[number]) => {
    const cls = `sx-nav${active === it.id ? " on" : ""}`;
    const Icon = it.icon;
    const inner = (
      <>
        <Icon strokeWidth={1.6} />
        {it.label}
      </>
    );
    if ("slug" in it) {
      return (
        <Link key={it.id} to="/aluno/c/$slug" params={{ slug: it.slug }} className={cls}>
          {inner}
        </Link>
      );
    }
    return (
      <Link key={it.id} to={it.to} hash={it.hash} className={cls}>
        {inner}
      </Link>
    );
  };

  return (
    <div className="sx">
      <Sky />
      <div className="sx-grain" aria-hidden="true" />
      <aside className="sx-rail">
        <Link to="/aluno" aria-label="Andromeda Play — início" className="brand">
          <img src="/andromeda-mark-v3.png" alt="" />
        </Link>
        {items.map(render)}
      </aside>
      <div className="sx-body">{children}</div>
      <nav aria-label="Navegação" className="sx-bar">
        {items.map(render)}
      </nav>
    </div>
  );
}
