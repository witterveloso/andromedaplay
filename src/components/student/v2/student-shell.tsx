import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Home, LayoutGrid, MessageCircle, UserRound } from "lucide-react";

// Frame of the student area: fixed side menu on wide screens, bottom bar on phones.

type Props = {
  active: "home" | "courses" | "community" | "profile";
  communitySlug?: string | null;
  children: ReactNode;
};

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

  const itemClass = (on: boolean) =>
    `flex flex-col items-center gap-1.5 rounded-2xl text-[11px] transition-colors ${
      on
        ? "bg-[#1A1A26] font-extrabold text-white"
        : "font-bold text-[#A3A3B8] hover:bg-[#1A1A26] hover:text-white"
    }`;

  const render = (it: (typeof items)[number], cls: string) => {
    const on = active === it.id;
    const Icon = it.icon;
    const inner = (
      <>
        <Icon className={`h-[22px] w-[22px] ${on ? "text-[#B5A4FF]" : ""}`} strokeWidth={2} />
        {it.label}
      </>
    );
    if ("slug" in it) {
      return (
        <Link
          key={it.id}
          to="/aluno/c/$slug"
          params={{ slug: it.slug }}
          className={`${itemClass(on)} ${cls}`}
        >
          {inner}
        </Link>
      );
    }
    return (
      <Link key={it.id} to={it.to} hash={it.hash} className={`${itemClass(on)} ${cls}`}>
        {inner}
      </Link>
    );
  };

  return (
    <div className="andromeda-cinema min-h-screen w-full bg-[#09090F] text-[#F4F4F8] font-cinema-body">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-24 flex-col items-center gap-1.5 border-r border-white/[0.06] bg-[#0C0C14] px-2.5 py-5 md:flex">
        <Link
          to="/aluno"
          aria-label="Andromeda Play — início"
          className="mb-4 grid h-12 w-12 place-items-center"
        >
          <img src="/andromeda-mark-v3.png" alt="" className="w-12" />
        </Link>
        {items.map((it) => render(it, "w-[76px] py-2.5"))}
      </aside>

      <div className="min-w-0 pb-24 md:pb-0 md:pl-24">{children}</div>

      <nav
        aria-label="Navegação"
        className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-white/[0.06] bg-[#0C0C14]/95 px-2 pb-[max(10px,env(safe-area-inset-bottom))] pt-2 backdrop-blur md:hidden"
      >
        {items.map((it) => render(it, "min-w-[68px] py-1.5"))}
      </nav>
    </div>
  );
}
