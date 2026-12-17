export async function api(path, body) {
  const response = await fetch("/api/" + path, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? {} : { "X-Grocio": "1", "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
    redirect: "error",
  });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error), { status: response.status, state: result.state });
  return result;
}

export const key = item => item.id + ":" + item.unit;
export const rowKey = change => key(change.before || change.after);
export const byKey = (items, id) => items.find(item => key(item) === id);
export const uuid = () => crypto.randomUUID();
export const round = value => Math.round(value * 1000) / 1000;

const channel = new BroadcastChannel("grocio");
let database;
let record;
let stream;
let connected = false;
let signedOut = false;
let running = false;
let requested = false;
let session = 0;
const notify = () => window.dispatchEvent(new Event("grocio"));
export const state = () => record?.base;
export const proxy = () => record?.proxy;
export const hasPassword = () => record?.password ?? !record?.proxy;
export const pending = () => record?.queue.length || 0;
export const online = () => connected;
export const signed = () => !signedOut && !!state();
export const conflicts = () => record?.queue.filter(entry => entry.blocked) || [];

export function items() {
  const rows = new Map(state()?.items.map(item => [key(item), item]));
  for (const entry of record?.queue || []) {
    if (entry.blocked) continue;
    for (const change of entry.op.changes) {
      if (change.after) rows.set(rowKey(change), change.after);
      else rows.delete(rowKey(change));
    }
  }
  return [...rows.values()];
}

// A single read/write transaction also serializes tabs sharing a browser profile.
function update(mutate) {
  return new Promise((resolve, reject) => {
    const tx = database.transaction("data", mutate ? "readwrite" : "readonly");
    const table = tx.objectStore("data");
    const read = table.get("household");
    let next;
    read.onsuccess = () => {
      next = read.result;
      if (mutate) {
        next = mutate(next);
        if (next) table.put(next, "household");
        else table.delete("household");
      }
    };
    tx.onabort = () => reject(new Error("storage"));
    tx.oncomplete = () => {
      record = next;
      if (mutate) channel.postMessage(next ? "change" : "logout");
      notify();
      resolve();
    };
  });
}

function stop() {
  session++;
  stream?.close();
  stream = null;
  signedOut = true;
  connected = false;
  notify();
}

export async function logout() {
  if (!proxy() && hasPassword()) await api("logout", {});
  stop();
  await update(() => undefined);
}

export async function init() {
  database = await new Promise((resolve, reject) => {
    const request = indexedDB.open("grocio-shopping", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("data");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("storage"));
  });
  channel.onmessage = async event => {
    if (event.data === "logout") {
      const error = proxy() ? "proxy" : hasPassword() ? "" : "cleared";
      stop();
      window.dispatchEvent(new CustomEvent("account", { detail: { error } }));
    }
    await update();
    if (event.data === "login") reconnect();
    else if (signed() && pending()) drain();
  };
  window.addEventListener("offline", () => { connected = false; notify(); });
  window.addEventListener("online", reconnect);
  window.addEventListener("pageshow", event => { if (event.persisted) reconnect(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) reconnect(); });
  setInterval(() => { if (!document.hidden && !connected && !signedOut && navigator.onLine) reconnect(); }, 12000);
  await update();
  await reconnect();
}

export async function accept(base) {
  const generation = session;
  await update(data => {
    if (data && generation === session && base.rev >= data.base.rev) data.base = base;
    return data;
  });
}

export function networkError(error) {
  if (error.status === 401 || error.status === 403) {
    stop();
    window.dispatchEvent(new CustomEvent("account", { detail: { error: error.message } }));
  } else if (!error.status || error.status >= 500) {
    connected = false;
    notify();
  }
}

let connecting;
export async function reconnect(login = false) {
  if (connecting) {
    if (login !== true) return connecting;
    await connecting;
  }
  const generation = session;
  connecting = (async () => {
    try {
      const status = await api("status");
      if (generation !== session) return;
      if (!status.signed) {
        stop();
        window.dispatchEvent(new CustomEvent("account", { detail: status }));
        return;
      }
      const base = await api("state");
      if (generation !== session) return;
      connected = true;
      signedOut = false;
      await update(data => ({
        base: data?.base.rev > base.rev && data.base.epoch === base.epoch ? data.base : base,
        proxy: status.proxy, password: status.password, queue: data?.queue || [],
      }));
      if (generation !== session) return;
      if (login === true) channel.postMessage("login");
      stream?.close();
      stream = new EventSource("/api/events");
      stream.addEventListener("expired", () => networkError({ status: 401, message: "login" }));
      stream.addEventListener("auth", async () => {
        try {
          const next = await api("status");
          if (generation !== session) return;
          if (!next.signed) {
            stop();
            window.dispatchEvent(new CustomEvent("account", { detail: next }));
            return;
          }
          await update(data => data && ({ ...data, proxy: next.proxy, password: next.password }));
        } catch (error) { networkError(error); }
      });
      stream.onmessage = async event => {
        if (Number(event.data) === state()?.rev && connected) return;
        try {
          const latest = await api("state");
          if (generation !== session) return;
          connected = true;
          if (latest.rev > (state()?.rev || 0)) await accept(latest);
          notify();
          drain();
        } catch (error) { networkError(error); }
      };
      stream.onerror = () => {
        connected = false;
        notify();
        if (navigator.onLine && stream?.readyState === EventSource.CLOSED) setTimeout(() => { if (!signedOut && !connected) reconnect(); }, 1500);
      };
      drain();
    } catch (error) {
      networkError(error);
      if (!state() && !signedOut) window.dispatchEvent(new CustomEvent("account", { detail: { error: "offline" } }));
    }
  })();
  await connecting;
  connecting = null;
}

function operation(changes, epoch, names) {
  const id = uuid();
  return { names, op: { id, epoch, changes: changes.map(({ before, after }) => ({
    before: before || null, after: after ? { ...after, stamp: id } : null,
  })) } };
}

export async function edit(changes, names = {}) {
  const entry = operation(changes, state().epoch, names);
  await update(data => {
    if (data) {
      const keys = new Set(entry.op.changes.map(rowKey));
      entry.blocked = data.queue.some(other => other.blocked && touches(other, keys));
      data.queue.push(entry);
    }
    return data;
  });
  drain();
  return entry.op;
}

const touches = (entry, keys) => entry.op.changes.some(change => keys.has(rowKey(change)));

// Block dependent writes, but continue sending edits to unrelated products.
async function process(entry) {
  const generation = session;
  let latest, blocked;
  try {
    latest = await api("edit", entry.op);
  } catch (error) {
    if (error.status !== 409 && error.status !== 400) throw error;
    latest = error.state;
    blocked = true;
  }
  if (generation !== session) return;
  await update(data => {
    if (!data) return;
    if (latest && latest.rev >= data.base.rev) data.base = latest;
    if (blocked && data.queue.some(other => other.op.id === entry.op.id)) {
      const keys = new Set(entry.op.changes.map(rowKey));
      for (const other of data.queue) {
        if (!touches(other, keys)) continue;
        other.blocked = true;
        other.op.changes.forEach(change => keys.add(rowKey(change)));
      }
    } else data.queue = data.queue.filter(other => other.op.id !== entry.op.id);
    return data;
  });
}

async function drain() {
  requested = true;
  if (running) return;
  running = true;
  try {
    while (requested && signed() && connected) {
      requested = false;
      let entry;
      while (connected && signed() && (entry = record.queue.find(value => !value.blocked))) await process(entry);
    }
  } catch (error) { networkError(error); }
  finally { running = false; }
}

export function conflictGroups() {
  const groups = [];
  for (const entry of conflicts()) {
    const keys = new Set(entry.op.changes.map(rowKey));
    const group = { keys, entries: [] };
    for (const other of groups.filter(g => [...keys].some(k => g.keys.has(k)))) {
      other.keys.forEach(k => group.keys.add(k));
      group.entries.push(...other.entries);
      groups.splice(groups.indexOf(other), 1);
    }
    group.entries.push(entry);
    groups.push(group);
  }
  return groups;
}

export async function resolveGroup(group, changes, rev) {
  const ids = new Set(group.entries.map(e => e.op.id));
  let stale = false;
  await update(data => {
    if (!data || data.base.rev !== rev || !group.entries.every(e => data.queue.some(other => other.op.id === e.op.id)) ||
        data.queue.some(other => !ids.has(other.op.id) && touches(other, group.keys))) {
      stale = true;
      return data;
    }
    data.queue = data.queue.filter(entry => !ids.has(entry.op.id));
    if (changes.length) data.queue.push(operation(changes, data.base.epoch, group.entries[0].names));
    return data;
  });
  if (stale) throw new Error("conflict");
  drain();
}
