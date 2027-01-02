"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { Plan } from "@/lib/billing/plan";
import type { History } from "@/lib/site/autosave";
import type { Build } from "@/lib/site/build";
import type { Publication } from "@/lib/site/store";
import { Editor } from "./editor";
import { EditorLoading } from "./editor-loading";
import { savedRevision, saveStatus, subscribe, unsavedSite } from "./open-sites";

type Page = { siteId: string; revision: number; history: History; canvas: string; build: Build | null; isRunning: boolean };
type Props = Page & {
  /** Always the newest, because publishing and the site's settings change it while the editor is open. */
  publication: Publication;
  plan: Plan;
  /** AI edits this month. */
  used: number;
};

/** What the editor starts from: edits that were left unsaved here, or else the saved page. */
function startFrom(page: Page, count: number) {
  const left = unsavedSite(page.siteId);
  const props = left
    ? {
        ...page,
        revision: left.autosave.revision,
        history: left.autosave.history,
        canvas: left.canvas,
        styles: left.styles,
        unsaved: left.autosave,
      }
    : page;
  return { props, page, count };
}

/**
 * Opens the editor on the newest copy of a site. The page around it can be older than what this tab
 * has saved since, and starting from that would look like a conflict.
 */
export function OpenEditor({ publication, plan, used, ...page }: Props) {
  const { siteId, revision, history } = page;
  const router = useRouter();
  const saved = useSyncExternalStore(subscribe, () => savedRevision(siteId), () => -1);
  const status = useSyncExternalStore(subscribe, () => saveStatus(siteId), () => "saved" as const);

  const isOld = saved > revision;
  const [shown, setShown] = useState(() =>
    isOld && !unsavedSite(siteId) ? null : startFrom(page, 0),
  );

  // An open editor carries on with what it has, unless there's something newer and nothing to lose.
  const isNewer = shown && revision > Math.max(saved, shown.props.revision) && status === "saved";
  const startsOver = shown && status === "stopped" && history !== shown.page.history;
  if (!isOld && (!shown || isNewer || startsOver)) {
    setShown(startFrom(page, (shown?.count ?? 0) + 1));
  }

  const needsRefresh = shown ? status === "stopped" : isOld;
  useEffect(() => {
    if (needsRefresh) router.refresh();
  }, [needsRefresh, router]);

  return shown ? <Editor key={shown.count} {...shown.props} publication={publication} plan={plan} used={used} /> : <EditorLoading />;
}
