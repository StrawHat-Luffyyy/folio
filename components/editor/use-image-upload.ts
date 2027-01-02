import { useEffect, useRef, useState } from "react";
import { reportError } from "@/lib/analytics/client";
import { addImage, findImage, replaceImage, type ImageShape } from "@/lib/site/edit";
import { imageProblems, isImage, MAX_UPLOAD, uploadAnswer, type UploadedImage } from "@/lib/site/image";
import type { Selected } from "./canvas-dom";
import type { Edit } from "./editor";
import { finishTyping } from "./open-sites";
import type { Message } from "./toast";

/** What an uploaded image is for: to take another's place, or as a new one in a section. */
export type ImagePlace = { replace: string } | { section: string; shape: ImageShape };

/** Uploads an image and puts it on the page as one edit. One at a time, so each has its own undo step. */
export function useImageUpload(
  siteId: string,
  options: {
    edit: Edit;
    /** The page can't be changed right now. */
    locked: boolean;
    onMessage: (message: Message) => void;
    onSelect: (selected: Selected) => void;
  },
) {
  const [isUploading, setUploading] = useState(false);
  const running = useRef<AbortController | null>(null);
  useEffect(() => () => running.current?.abort(), []);
  // An upload takes a while, and the editor can have changed when it's done.
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });

  async function upload(place: ImagePlace, file: File) {
    const say = (text: string) => latest.current.onMessage({ text, canUndo: false });
    if (running.current) return say("Wait until the other image is uploaded.");
    const stop = new AbortController();
    running.current = stop;
    setUploading(true);
    try {
      // The server checks both again. Here it saves sending a file that can't be used.
      if (!isImage(new Uint8Array(await file.slice(0, 16).arrayBuffer()))) return say(imageProblems.type);
      if (file.size > MAX_UPLOAD) return say(imageProblems.size);
      latest.current.onMessage({ text: "Uploading your image…", canUndo: false, stays: true });

      const response = await fetch(`/editor/${siteId}/image`, {
        method: "POST",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
        signal: stop.signal,
      });
      if (response.status === 401) return say(imageProblems.signedOut);
      if (response.status === 404) return say(imageProblems.gone);
      // From the host, before our own code could answer.
      if (response.status === 413) return say(imageProblems.size);
      if (!response.ok) return say(imageProblems.failed);
      const answer = uploadAnswer.parse(await response.json());
      if (answer.status === "problem") return say(answer.problem);
      await loaded(answer.src);
      if (!stop.signal.aborted) put(place, answer);
    } catch (error) {
      if (stop.signal.aborted) return;
      // What `fetch` throws without a connection, and reading a file that is gone by now.
      const isExpected = error instanceof TypeError || error instanceof DOMException;
      if (!isExpected) reportError(error);
      say(error instanceof TypeError ? imageProblems.offline : imageProblems.failed);
    } finally {
      running.current = null;
      setUploading(false);
    }
  }

  function put(place: ImagePlace, image: UploadedImage) {
    const { edit, locked, onMessage, onSelect } = latest.current;
    if (locked) {
      return onMessage({ text: "The page is being built. Add your image when it’s done.", canUndo: false });
    }
    finishTyping();
    if ("replace" in place) {
      edit("image", (now) => replaceImage(now, place.replace, image), "Image replaced.");
      return;
    }
    const next = edit("image", (now) => addImage(now, place.section, image, place.shape), "Image added.");
    const id = next && findImage(next, place.section, image.src);
    if (id) onSelect({ kind: "element", id, reveal: true });
  }

  return { isUploading, upload };
}

/** Gets the image before it is shown, so the old one doesn't leave a hole. Slow ones can come later. */
async function loaded(src: string) {
  const image = new Image();
  image.src = src;
  await Promise.race([image.decode().catch(() => {}), new Promise((done) => setTimeout(done, 5000))]);
}
