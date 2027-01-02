import { DashboardFrame } from "../dashboard/frame";

export default function Loading() {
  return (
    <DashboardFrame title="Your account" hasBack>
      <p role="status" className="mt-2 text-soft">
        Loading…
      </p>
      <div aria-hidden="true" className="mt-10 grid gap-10">
        <div className="h-32 rounded-card bg-surface" />
        <div className="h-96 rounded-card bg-surface" />
      </div>
    </DashboardFrame>
  );
}
