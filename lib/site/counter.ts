/** Where published pages report a view. */
export const COUNTER_PATH = "/s/view";

/**
 * The only script on a published page. It says once that the page was opened, and where the visitor
 * came from: the host only, never the page. It keeps nothing in the browser. A page that is only loaded ahead doesn't count yet.
 */
export function counterScript(siteId: string): string {
  // It becomes code, so nothing but an id may get in.
  if (!/^[0-9a-f-]{36}$/.test(siteId)) throw new Error("That isn't a site id.");
  return (
    `(()=>{const send=()=>navigator.sendBeacon("${COUNTER_PATH}",JSON.stringify({site:"${siteId}",` +
    `source:new URLSearchParams(location.search).get("utm_source"),referrer:document.referrer.split("/")[2]}));` +
    `document.prerendering?document.addEventListener("prerenderingchange",send,{once:true}):send()})()`
  );
}
