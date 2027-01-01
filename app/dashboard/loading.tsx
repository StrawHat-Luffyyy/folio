import { DashboardFrame, grid } from "./frame";

export default function Loading() {
  return (
    <DashboardFrame>
      <p role="status" className="sr-only">
        Loading your sites…
      </p>
      <div aria-hidden="true" className={grid}>
        {[0, 1, 2].map((n) => (
          <div key={n} className={n ? "max-sm:hidden" : ""}>
            <div className="lit aspect-[16/10] rounded-card border border-line bg-surface" />
            <div className="mt-4 h-4 w-2/3 rounded-full bg-raised" />
            <div className="mt-3 h-3 w-1/3 rounded-full bg-surface" />
          </div>
        ))}
      </div>
    </DashboardFrame>
  );
}
