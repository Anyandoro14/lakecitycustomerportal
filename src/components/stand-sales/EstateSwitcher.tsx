import { Link } from "react-router-dom";

export function EstateSwitcher({ active }: { active: "kumvura" | "lakeview" }) {
  return (
    <nav
      aria-label="Choose estate release"
      data-testid="estate-switcher"
      className="mb-5 inline-flex flex-wrap items-center gap-1 rounded-full border border-[rgba(250,248,245,0.16)] bg-[rgba(7,38,28,0.68)] p-1 backdrop-blur-md"
    >
      <Link
        to="/stands/lakeview"
        aria-current={active === "lakeview" ? "page" : undefined}
        data-testid="switch-lakeview"
        className={
          active === "lakeview"
            ? "rounded-full bg-[var(--lc-gold)] px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#07261c] transition"
            : "rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--lc-soft)] transition hover:text-[var(--lc-cream)]"
        }
      >
        LakeView Park
      </Link>
      <Link
        to="/stands"
        aria-current={active === "kumvura" ? "page" : undefined}
        data-testid="switch-kumvura"
        className={
          active === "kumvura"
            ? "rounded-full bg-[var(--lc-gold)] px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#07261c] transition"
            : "rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--lc-soft)] transition hover:text-[var(--lc-cream)]"
        }
      >
        KuMvura Estate
      </Link>
    </nav>
  );
}
