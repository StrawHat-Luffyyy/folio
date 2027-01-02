import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createAutosave, type History, type Save, type SaveResult } from "./autosave";
import { createSite, setPageInfo } from "./change";
import type { Site } from "./types";

const page = (title: string): Site => setPageInfo(createSite().site, { title }).site;
const [a, b, c, d] = ["A", "B", "C", "D"].map(page);
const start: History = { site: a, past: [] };
const edited: History = { site: b, past: [a] };
const editedTwice: History = { site: c, past: [a, b] };

/** An autosave whose answers the test gives, one by one. */
function setUp(history = start) {
  const sent: Save[] = [];
  const answers: ((answer: SaveResult | Error) => Promise<void>)[] = [];
  const autosave = createAutosave({
    siteId: "site",
    revision: 4,
    history,
    send(save) {
      sent.push(save);
      return new Promise((resolve, reject) => {
        answers.push(async (answer) => {
          if (answer instanceof Error) reject(answer);
          else resolve(answer);
          await vi.advanceTimersByTimeAsync(0);
        });
      });
    },
  });
  return { autosave, sent, answer: (answer: SaveResult | Error) => answers.shift()!(answer) };
}

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const offline = new TypeError("Failed to fetch");

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("when it saves", () => {
  test("waits for a pause, then sends a few quick edits as one save", async () => {
    const { autosave, sent, answer } = setUp();
    autosave.change(edited);
    await wait(900);
    autosave.change(editedTwice);
    await wait(900);
    expect(sent).toHaveLength(0);
    expect(autosave.state.status).toBe("saving");

    await wait(100);
    expect(sent).toMatchObject([{ siteId: "site", revision: 4, draft: c, undone: 0, added: [a, b] }]);
    await answer({ status: "saved", revision: 5 });
    expect(autosave.state.status).toBe("saved");
    expect(autosave.revision).toBe(5);
  });

  test("sends one save at a time, and what came meanwhile right after", async () => {
    const { autosave, sent, answer } = setUp();
    autosave.change(edited);
    await wait(1000);
    autosave.change(editedTwice);
    autosave.flush();
    await wait(60_000);
    expect(sent).toHaveLength(1);

    await answer({ status: "saved", revision: 5 });
    expect(autosave.state.status).toBe("saving");
    expect(sent[1]).toMatchObject({ revision: 5, draft: c, undone: 0, added: [b] });
    await answer({ status: "saved", revision: 6 });
    expect(autosave.state.status).toBe("saved");
    await wait(60_000);
    expect(sent).toHaveLength(2);
  });

  test("saves at once when asked, and never without a change", async () => {
    const { autosave, sent } = setUp();
    autosave.flush();
    expect(sent).toHaveLength(0);
    autosave.change(edited);
    autosave.flush();
    expect(sent).toHaveLength(1);
  });

  test("an edit that was undone before it was saved needs no save", async () => {
    const { autosave, sent } = setUp();
    autosave.change(edited);
    autosave.change({ site: page("A"), past: [] });
    await wait(5000);
    expect(sent).toHaveLength(0);
    expect(autosave.state.status).toBe("saved");
  });
});

describe("what it sends", () => {
  const send = async (from: History, to: History) => {
    const { autosave, sent } = setUp(from);
    autosave.change(to);
    await wait(1000);
    return sent[0];
  };

  test("undoing a saved edit takes its step away", async () => {
    expect(await send(editedTwice, { site: b, past: [a] })).toMatchObject({ undone: 1, added: [] });
  });

  test("undoing and then editing replaces the step", async () => {
    expect(await send(editedTwice, { site: d, past: [a, page("B")] })).toMatchObject({
      undone: 1,
      added: [b],
    });
  });

  test("steps that were pushed out at the old end don't count as undone", async () => {
    const steps = Array.from({ length: 23 }, (_, i) => page(`Step ${i}`));
    const from = { site: steps[20], past: steps.slice(0, 20) };
    expect(await send(from, { site: a, past: steps.slice(3) })).toMatchObject({
      undone: 0,
      added: steps.slice(20),
    });
  });

  test("sends the whole list when an old step was pushed out and newer ones were undone", async () => {
    const steps = Array.from({ length: 21 }, (_, i) => page(`Step ${i}`));
    const from = { site: steps[20], past: steps.slice(0, 20) };
    // One edit pushed step 0 out, and then Undo was pressed twice.
    expect(await send(from, { site: steps[19], past: steps.slice(1, 19) })).toMatchObject({
      undone: 20,
      added: steps.slice(1, 19),
    });
  });

  test("sends the page alone when it changed and the undo steps didn't", async () => {
    // 21 quick edits push the first page out, and then 20 undos stop at the second.
    expect(await send(start, { site: b, past: [] })).toMatchObject({ draft: b, undone: 0, added: [] });
  });
});

describe("when a save fails", () => {
  test("tries the very same save again, with longer waits, before anything newer", async () => {
    const { autosave, sent, answer } = setUp();
    autosave.change(edited);
    await wait(1000);
    await answer(offline);
    expect(autosave.state.status).toBe("retrying");
    autosave.change(editedTwice);

    await wait(1999);
    expect(sent).toHaveLength(1);
    await wait(1);
    expect(sent[1]).toBe(sent[0]);
    await answer(offline);
    await wait(3999);
    expect(sent).toHaveLength(2);
    await wait(1);
    expect(sent[2]).toBe(sent[0]);

    await answer({ status: "saved", revision: 5 });
    expect(sent[3]).toMatchObject({ revision: 5, draft: c, added: [b] });
    expect(sent[3].saveId).not.toBe(sent[0].saveId);
  });

  test("doesn't wait when the connection is back", async () => {
    const { autosave, sent, answer } = setUp();
    autosave.change(edited);
    await wait(1000);
    await answer(offline);
    autosave.flush();
    expect(sent).toHaveLength(2);
  });

  test("stops for good when the site changed somewhere else", async () => {
    const { autosave, sent, answer } = setUp();
    autosave.change(edited);
    await wait(1000);
    await answer({ status: "conflict" });
    autosave.change(editedTwice);
    autosave.flush();
    await wait(60_000);
    expect(autosave.state.status).toBe("conflict");
    expect(sent).toHaveLength(1);
    // The editor shows these again if it's reopened.
    expect(autosave.history).toBe(editedTwice);
  });

  test("keeps the edits while signed out and sends them after signing in", async () => {
    const { autosave, sent, answer } = setUp();
    autosave.change(edited);
    await wait(1000);
    await answer({ status: "signed-out" });
    autosave.change(editedTwice);
    await wait(60_000);
    expect(autosave.state.status).toBe("signed-out");
    expect(sent).toHaveLength(1);

    autosave.flush();
    await answer({ status: "saved", revision: 5 });
    await answer({ status: "saved", revision: 6 });
    expect(sent[2]).toMatchObject({ draft: c, added: [b] });
    expect(autosave.state.status).toBe("saved");
  });

  test("gives a refused save up, says why, and tries again with the next edit", async () => {
    const { autosave, sent, answer } = setUp();
    autosave.change(edited);
    await wait(1000);
    await answer({ status: "refused", reason: "Too big." });
    expect(autosave.state).toEqual({ status: "refused", reason: "Too big." });
    autosave.flush();
    expect(sent).toHaveLength(1);

    autosave.change(editedTwice);
    await wait(1000);
    expect(sent[1]).toMatchObject({ revision: 4, draft: c, added: [a, b] });
  });

  test("sends nothing more once it's stopped", async () => {
    const { autosave, sent } = setUp();
    autosave.change(edited);
    autosave.stop();
    autosave.flush();
    await wait(60_000);
    expect(sent).toHaveLength(0);
  });
});

describe("when the AI needs the page", () => {
  test("settling saves at once, and waits for the answer", async () => {
    const { autosave, sent, answer } = setUp();
    autosave.change(edited);
    const settled = autosave.settle();
    expect(sent).toHaveLength(1);
    await answer({ status: "saved", revision: 5 });
    expect(await settled).toBe(true);
    expect(await autosave.settle()).toBe(true);
  });

  test("settling waits for edits made while a save was on its way", async () => {
    const { autosave, sent, answer } = setUp();
    autosave.change(edited);
    const settled = autosave.settle();
    autosave.change(editedTwice);
    await answer({ status: "saved", revision: 5 });
    await wait(0);
    expect(sent).toHaveLength(2);
    await answer({ status: "saved", revision: 6 });
    expect(await settled).toBe(true);
  });

  test.each<SaveResult | Error>([{ status: "conflict" }, { status: "signed-out" }, offline])(
    "settling says so when saving didn't work",
    async (result) => {
      const { autosave, answer } = setUp();
      autosave.change(edited);
      const settled = autosave.settle();
      await answer(result);
      expect(await settled).toBe(false);
    },
  );

  test.each<SaveResult | Error>([{ status: "signed-out" }, offline])("settling waits for a save that is sent again", async (result) => {
    const { autosave, answer } = setUp();
    autosave.change(edited);
    await wait(1000);
    await answer(result);
    const settled = autosave.settle();
    await answer({ status: "saved", revision: 5 });
    expect(await settled).toBe(true);
  });

  test("settling says so when sending again didn't work either", async () => {
    const { autosave, answer } = setUp();
    autosave.change(edited);
    await wait(1000);
    await answer(offline);
    const settled = autosave.settle();
    await answer(offline);
    expect(await settled).toBe(false);
  });

  test.each<SaveResult | Error>([{ status: "saved", revision: 5 }, { status: "conflict" }, offline])(
    "an answer that comes after the server's own page changes nothing",
    async (late) => {
      const { autosave, sent, answer } = setUp();
      autosave.change(edited);
      await wait(1000);
      autosave.adopt(9, { site: c, past: [a] });
      autosave.change({ site: d, past: [a, c] });
      await answer(late);
      expect(autosave.revision).toBe(9);
      expect(autosave.state.status).toBe("saving");
      await wait(1000);
      expect(sent.at(-1)).toMatchObject({ revision: 9, draft: d, undone: 0, added: [c] });
      await answer({ status: "saved", revision: 10 });
      expect(autosave.state.status).toBe("saved");
    },
  );

  test("carries on from a page the server saved", async () => {
    const { autosave, sent } = setUp();
    autosave.adopt(9, { site: c, past: [a] });
    await wait(5000);
    expect(sent).toHaveLength(0);
    autosave.change({ site: d, past: [a, c] });
    await wait(1000);
    expect(sent).toMatchObject([{ revision: 9, draft: d, undone: 0, added: [c] }]);
  });
});
