"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ComponentProps } from "react";
import { Editor } from "./editor";
import { EditorLoading } from "./editor-loading";
import { flush, savedRevision, saveStatus, subscribe } from "./open-sites";

/**
 * Opens the editor on the newest copy of a site. The page around it can be older than what this tab
 * has saved since, and starting from that would look like a conflict.
 */
export function OpenEditor(props: ComponentProps<typeof Editor>) {
  const { siteId, revision, history } = props;
  const router = useRouter();
  const saved = useSyncExternalStore(subscribe, () => savedRevision(siteId), () => -1);
  const status = useSyncExternalStore(subscribe, () => saveStatus(siteId), () => "saved" as const);

  const isOld = saved > revision;
  // Edits from before leaving the editor, such as to log in again. Opening now would drop them.
  const isWaiting = status === "saving" || status === "retrying" || status === "signed-out";
  const canOpen = !isOld && !isWaiting;
  const [shown, setShown] = useState(canOpen ? { props, count: 0 } : null);

  // An open editor carries on with what it has, unless there's something newer and nothing to lose.
  const isNewer = shown && revision > Math.max(saved, shown.props.revision) && status === "saved";
  const startsOver = shown && status === "stopped" && history !== shown.props.history;
  if (canOpen && (!shown || isNewer || startsOver)) {
    setShown({ props, count: (shown?.count ?? 0) + 1 });
  }

  const needsSave = !shown && isWaiting;
  useEffect(() => {
    if (needsSave) flush(siteId);
  }, [needsSave, siteId]);

  const needsRefresh = shown ? status === "stopped" : isOld && !isWaiting;
  useEffect(() => {
    if (needsRefresh) router.refresh();
  }, [needsRefresh, router]);

  return shown ? <Editor key={shown.count} {...shown.props} /> : <EditorLoading />;
}
