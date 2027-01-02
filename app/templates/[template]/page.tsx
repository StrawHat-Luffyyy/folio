import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AccountButton } from "@/components/account-button";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { isTemplateId, templateIds, templateList } from "@/lib/site/templates/list";
import { TemplatePreview } from "./template-preview";

export const generateStaticParams = () => templateIds.map((template) => ({ template }));

export async function generateMetadata({ params }: PageProps<"/templates/[template]">): Promise<Metadata> {
  const { template } = await params;
  if (!isTemplateId(template)) return { title: "Page not found" };
  const { name, category, about } = templateList[template];
  return { title: `${name}, ${category.toLowerCase()} design`, description: about };
}

/** One design, to try at both sizes and start from. Everyone can see it, also without an account. */
export default function TemplatePage({ params }: PageProps<"/templates/[template]">) {
  return (
    <div className="flex min-h-dvh flex-col desk:h-dvh desk:min-h-[36rem]">
      <header className="flex shrink-0 items-center justify-between px-5 py-4 desk:px-8">
        <Logo />
        <AccountButton />
      </header>
      <main className="grid flex-1 gap-6 max-desk:content-start px-5 pb-16 desk:min-h-0 desk:grid-cols-[22rem_minmax(0,1fr)] desk:gap-8 desk:px-8 desk:pb-8">
        <Suspense fallback={<Loading />}>
          <Design params={params} />
        </Suspense>
      </main>
    </div>
  );
}

async function Design({ params }: Pick<PageProps<"/templates/[template]">, "params">) {
  const { template } = await params;
  if (!isTemplateId(template)) notFound();
  const { name, category, about } = templateList[template];
  return (
    // A new one for each design, so that words typed for one don't turn up in another's form.
    <TemplatePreview key={template} template={template}>
      <p className="text-sm text-muted">{category}</p>
      <h1 className="mt-1 text-screen">{name}</h1>
      <p className="mt-3 text-pretty text-soft">{about}</p>
      <nav aria-label="Other designs" className="mt-4 -ml-2 flex flex-wrap">
        {templateIds
          .filter((id) => id !== template)
          .map((id) => (
            <Link
              key={id}
              href={`/templates/${id}`}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-control px-2 text-sm text-soft transition-colors hover:text-fg"
            >
              {templateList[id].name}
              <Icon name="arrow" className="size-3.5" />
            </Link>
          ))}
      </nav>
    </TemplatePreview>
  );
}

function Loading() {
  return (
    <>
      <p role="status" className="sr-only">
        Loading the design…
      </p>
      <div aria-hidden="true" className="desk:pt-6">
        <div className="h-4 w-24 rounded-full bg-surface" />
        <div className="mt-4 h-8 w-40 rounded-full bg-raised" />
        <div className="lit mt-28 h-60 rounded-card border border-line bg-surface" />
      </div>
      <div aria-hidden="true" className="lit h-[75svh] rounded-card border border-line bg-surface desk:mt-11 desk:h-auto" />
    </>
  );
}
