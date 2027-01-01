/** A section's headline and lead. The accent is the headline's quieter half, on its own line. */
export function SectionHeading({
  title,
  accent,
  lead,
}: {
  title: string;
  accent?: string;
  lead: string;
}) {
  return (
    <div className="reveal">
      <h2 className="text-title text-balance">
        {title} {accent && <span className="block text-soft">{accent}</span>}
      </h2>
      <p className="mt-6 max-w-[34em] text-[1.0625rem] text-pretty text-soft">{lead}</p>
    </div>
  );
}
