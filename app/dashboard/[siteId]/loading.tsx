import { DashboardFrame } from "../frame";

export default function Loading() {
  return (
    <DashboardFrame title="Site settings" hasBack>
      <p role="status" className="mt-2 text-soft">
        Loading…
      </p>
      <div aria-hidden="true" className="mt-10 grid gap-10">
        {[0, 1, 2].map((n) => (
          <div key={n} className="h-32 rounded-card bg-surface" />
        ))}
      </div>
    </DashboardFrame>
  );
}
