// The only module that knows the server's routes.

export const docId = decodeURIComponent(location.pathname.split("/")[2] ?? "");

const jsonHeaders = { "content-type": "application/json" };

// A lone half of a surrogate pair, from a draft saved before anchors stopped cutting emoji in two, would make the server refuse the whole body.
const jsonBody = (value) => JSON.stringify(value, (key, field) => (typeof field === "string" ? field.toWellFormed() : field));

// Marks this page's polls as a real tab; stray pollers without it never count as one.
const tabId = crypto.randomUUID?.() ?? String(Math.random()).slice(2);

export async function fetchDocument() {
  const response = await fetch(`/api/docs/${docId}`);
  if (!response.ok) throw new Error(`Document ${docId} is not open on this edit-md server.`);
  return response.json();
}

export async function fetchLabels() {
  const response = await fetch(`/api/docs/${docId}/labels`);
  if (!response.ok) throw new Error("no labels for this document");
  return (await response.json()).labels;
}

export async function fetchSkills() {
  const response = await fetch(`/api/docs/${docId}/skills`);
  if (!response.ok) throw new Error("no skills for this document");
  return (await response.json()).skills;
}

export async function fetchButtons() {
  const response = await fetch(`/api/docs/${docId}/buttons`);
  if (!response.ok) throw new Error("no send buttons for this document");
  return (await response.json()).buttons;
}

export async function fetchGlossary() {
  const response = await fetch(`/api/docs/${docId}/glossary`);
  if (!response.ok) throw new Error("no glossary for this document");
  return response.json();
}

/** `layer` is "repo" or "user"; answers with the glossary as it now stands. */
export async function rememberMishearing(heard, meant, layer) {
  const response = await fetch(`/api/docs/${docId}/glossary`, { method: "POST", headers: jsonHeaders, body: jsonBody({ heard, meant, layer }) });
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(answer.error ?? `The server did not remember it (${response.status}).`);
  return answer;
}

/** @param target a link as the document writes it; null for the document itself. @param reveal Ctrl+click or Shift+click: shown selected in its folder instead. @param bar the top bar's part clicked: name, folder or root. */
export async function openPath(target, linkText, reveal = false, bar = null) {
  const response = await fetch(`/api/docs/${docId}/open-path`, { method: "POST", headers: jsonHeaders, body: jsonBody({ target, linkText, reveal, bar }) });
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(answer.error ?? `The server did not open it (${response.status}).`);
  return answer;
}

export async function fetchSource() {
  const response = await fetch(`/api/docs/${docId}/source`);
  if (!response.ok) throw new Error(`The server has no source for ${docId} (${response.status}).`);
  return response.text();
}

/** @param outcome "shown", "offered", or "missing" with an error. */
export const answerShow = (id, outcome, error) => fetch(`/api/docs/${docId}/shown`, { method: "POST", headers: jsonHeaders, body: jsonBody({ id, outcome, error }) });

export async function undoChange(index, hash) {
  const response = await fetch(`/api/docs/${docId}/undo`, { method: "POST", headers: jsonHeaders, body: jsonBody({ index, hash }) });
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(answer.error ?? `The server did not undo it (${response.status}).`);
  return answer;
}

/** 🔏 (plan 29): the server writes the sealed block; a refusal says why, as ↶'s does. */
export async function seal(request) {
  const response = await fetch(`/api/docs/${docId}/seal`, { method: "POST", headers: jsonHeaders, body: jsonBody(request) });
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(answer.error ?? `The server did not seal it (${response.status}).`);
  return answer;
}

export async function unseal(id, hash) {
  const response = await fetch(`/api/docs/${docId}/unseal`, { method: "POST", headers: jsonHeaders, body: jsonBody({ id, hash }) });
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(answer.error ?? `The server did not delete it (${response.status}).`);
  return answer;
}

export async function restoreSeal(id, hash) {
  const response = await fetch(`/api/docs/${docId}/restore`, { method: "POST", headers: jsonHeaders, body: jsonBody({ id, hash }) });
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(answer.error ?? `The server did not put it back (${response.status}).`);
  return answer;
}

export async function fetchSeals() {
  const response = await fetch(`/api/docs/${docId}/seals`);
  if (!response.ok) throw new Error(`No sealed words for this document (${response.status}).`);
  return response.json();
}

/** The Markdown of a selection, by the anchor an annotation would carry; `widened` when it covers more than was selected. */
export async function fetchSourceOf(anchor, scope) {
  const response = await fetch(`/api/docs/${docId}/source-of`, { method: "POST", headers: jsonHeaders, body: jsonBody({ anchor, scope }) });
  if (!response.ok) throw new Error(`The server has no Markdown for the selection (${response.status}).`);
  return response.json();
}

export const cancelRun = (threadId) => fetch(`/api/docs/${docId}/runs/${encodeURIComponent(threadId)}/cancel`, { method: "POST" });

export const reloadDocument = () => fetch(`/api/docs/${docId}/reload`, { method: "POST" });

export async function postEvent(event) {
  const response = await fetch(`/api/docs/${docId}/events`, { method: "POST", headers: jsonHeaders, body: jsonBody(event) });
  if (!response.ok) throw new Error(`The server refused the event (${response.status}).`);
  return response.json();
}

const inbox = new AbortController();

// Closing (or reloading) fires pagehide: the server then decides within seconds instead of waiting out a long silence.
addEventListener("pagehide", () => {
  if (!inbox.signal.aborted) navigator.sendBeacon(`/api/docs/${docId}/leaving`);
});

// The open long-poll doubles as the tab's heartbeat: once it lapses before a submit, the server reports "aborted".
// The first, short poll replays what the agent pushed before this page load; `onCaughtUp` runs once it has.
// A failure of the page's own handling is told apart from the server being gone, and stays on the dot until a reload.
export async function pollInbox(onMessages, onLink, onCaughtUp = () => {}) {
  let after = 0;
  let isReplay = true;
  let pageError = null;
  while (!inbox.signal.aborted) {
    let messages;
    try {
      const response = await fetch(`/api/docs/${docId}/inbox?after=${after}&timeout=${isReplay ? 1 : 25}&tab=${tabId}`, { signal: inbox.signal });
      if (response.status === 404) {
        onLink(false, "This document is no longer open on the server.");
        await sleep(5000);
        continue;
      }
      messages = response.status === 200 ? await response.json() : [];
    } catch {
      if (inbox.signal.aborted) return;
      onLink(false, "edit-md server unreachable");
      await sleep(2000);
      continue;
    }
    onLink(true, pageError);
    if (messages.length > 0) after = messages[messages.length - 1].seq;
    try {
      if (messages.length > 0) await onMessages(messages, isReplay);
      if (isReplay) onCaughtUp();
    } catch (error) {
      console.error("edit-md: the page failed handling the server's messages", error);
      pageError = `page error: ${error?.message ?? error} — reload the page (F5)`;
      onLink(true, pageError);
    }
    isReplay = false;
  }
}

export const stopInbox = () => inbox.abort();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
