"use strict";
// NODE_PATH=$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules node tools/run-selftest.js [--part 1..10]
// 1 data/guides/solutions, 2 saves/play, 3..9 one viewport each (both saves), 10 assets/safety.
// Run the browser test itself. Each iframe gets its own globals, real raster
// canvas, virtual focus tree and events. No network, native media or disk saves.
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const { createCanvas, Path2D, Image } = require("@napi-rs/canvas");
const root = path.resolve(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const scripts = html => [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)].map(([, attrs, textContent]) => {
  const src = attrs.match(/src="([^"]+)"/)?.[1];
  return { src, textContent, getAttribute: key => key === "src" ? src : null };
});
class Input {
  constructor(type, init) { Object.assign(this, { type }, init); }
  preventDefault() { this.defaultPrevented = true; }
}
function events(el) {
  const listeners = new Map();
  el.addEventListener = (type, fn) => {
    if (!listeners.has(type)) listeners.set(type, new Set());
    listeners.get(type).add(fn);
  };
  el.removeEventListener = (type, fn) => listeners.get(type)?.delete(fn);
  el.dispatchEvent = e => {
    e.target ||= el;
    for (const fn of listeners.get(e.type) || []) fn.call(el, e);
    if (e.bubbles) el.parentNode?.dispatchEvent(e);
    return !e.defaultPrevented;
  };
  return el;
}
function page(frame, load = read) {
  const intervals = new Set();
  const doc = events({}), ids = new Map(), observers = new Set();
  const change = el => {
    for (const o of observers) if (o.root.contains(el)) o.records.push(el);
  };
  function element(tag) {
    const el = events(tag === "canvas" ? createCanvas(300, 150) : {});
    const attrs = new Map(), children = [];
    Object.assign(el, {
      tagName: tag.toUpperCase(), children, value: "", style: {}, dataset: {},
      setAttribute(k, v) { attrs.set(k, String(v)); change(el); },
      getAttribute: k => attrs.get(k) ?? null, hasAttribute: k => attrs.has(k),
      removeAttribute(k) { if (attrs.delete(k)) change(el); },
      contains: node => el === node || children.some(c => c.contains(node)),
      append(...nodes) { nodes.forEach(n => el.appendChild(n)); },
      appendChild: n => el.insertBefore(n, null),
      insertBefore(n, next) {
        n.remove(); n.parentNode = el;
        children.splice(next ? children.indexOf(next) : children.length, 0, n);
        change(el);
        if (n.tagName === "SCRIPT" && n.src) {
          const file = new URL(n.src, location).pathname.slice(1);
          try { vm.runInContext(load(file), win, { filename: file }); }
          catch (e) { n.onerror(e); return n; }
          n.onload();
        }
        return n;
      },
      remove() {
        const p = el.parentNode;
        if (!p) return;
        el.dispose?.();
        if (el.contains(doc.activeElement)) el.blur();
        p.children.splice(p.children.indexOf(el), 1);
        el.parentNode = null; change(p);
      },
      focus() { doc.activeElement = el; },
      blur() { doc.activeElement = doc.body; el.dispatchEvent(new Input("blur")); },
      click() { el.dispatchEvent(new Input("click", { bubbles: true })); },
      setPointerCapture(id) { el.pointer = id; }, hasPointerCapture: id => el.pointer === id,
      releasePointerCapture() { delete el.pointer; },
    });
    let content = "";
    Object.defineProperties(el, {
      nextSibling: { get() { const a = el.parentNode?.children; return a?.[a.indexOf(el) + 1] || null; } },
      textContent: { get: () => content, set(v) { content = String(v); change(el); } },
    });
    if (tag === "iframe") {
      let html;
      el.contentDocument = { open() {}, write(s) { html = s; }, close() {
        const child = page(el, load);
        el.dispose = child.dispose;
        child.parent = win;
        child.document.write = s => child.runTags(s);
        child.runTags(html);
      } };
    }
    return el;
  }
  doc.body = doc.activeElement = element("body");
  doc.body.parentNode = doc;
  doc.createElement = element;
  doc.getElementById = id => ids.get(id) || null;
  doc.querySelectorAll = query => {
    const [id, sub] = query.split(" "), out = [];
    function visit(el) {
      if (sub === "button" ? el.tagName === "BUTTON" : el.getAttribute("role") === "dialog") out.push(el);
      el.children.forEach(visit);
    }
    visit(ids.get(id.slice(1)));
    return out;
  };
  doc.querySelector = q => doc.querySelectorAll(q)[0] || null;
  const html = load(frame ? "index.html" : "tests/index.html");
  for (const [, tag, id] of html.matchAll(/<(\w+)[^>]*?\bid="([^"]+)"/g)) {
    const el = element(tag); ids.set(id, el); el.id = id; doc.body.appendChild(el);
  }
  const location = new URL("https://local.test/" + (frame ? "" : "tests/"));
  const win = events({
    console, document: doc, navigator: { userAgent: "Node canvas" }, location, crypto, performance, Path2D, Image,
    atob, btoa, URL, TextEncoder, TextDecoder, Blob, setTimeout, clearTimeout, clearInterval,
    setInterval(...args) { const id = setInterval(...args).unref(); intervals.add(id); return id; },
    dispose() { intervals.forEach(clearInterval); intervals.clear(); },
    Event: Input, KeyboardEvent: Input, PointerEvent: Input, StorageEvent: Input,
    getComputedStyle: el => el.style, matchMedia: () => ({ matches: false }),
    get innerWidth() { return parseInt(frame.style.width); }, get innerHeight() { return parseInt(frame.style.height); },
    MutationObserver: class {
      observe(root) { this.root = root; this.records = []; observers.add(this); }
      takeRecords() { return this.records.splice(0); }
      disconnect() { observers.delete(this); }
    },
    Audio: class { constructor(src) { events(this); this.src = src; } play() { return Promise.resolve(); } pause() {} },
    fetch: async (url, init) => {
      const file = new URL(url, location).pathname.slice(1);
      try { return new Response(init?.method === "HEAD" ? (fs.accessSync(path.join(root, file)), null) : load(file)); }
      catch { return new Response(null, { status: 404 }); }
    },
    DOMParser: class {
      parseFromString(s) { return { body: { children: [] }, querySelectorAll: q => q === "script" ? scripts(s) : [] }; }
    },
    MessageChannel: class {
      constructor() { this.port1 = {}; this.port2 = { postMessage: () => setImmediate(this.port1.onmessage) }; }
    },
  });
  win.window = win;
  doc.parentNode = win;
  vm.createContext(win);
  win.runTags = s => {
    for (const tag of scripts(s)) {
      const file = tag.src?.split("?")[0];
      vm.runInContext(file ? load(file) : tag.textContent, win, { filename: path.join(root, file || "index.html") });
    }
  };
  return win;
}
module.exports = { page, read };
if (require.main === module) {
  const part = process.argv.length === 2 ? 0 : Number(process.argv[3]);
  if (process.argv.length > 2 && (process.argv[2] !== "--part" || !Number.isInteger(part) || part < 1 || part > 10))
    throw Error("Usage: node tools/run-selftest.js [--part 1..10]");
  const win = page();
  // The suite guards a separate origin save in addition to injecting a
  // scratch store in each game. Give its before/after check a canary.
  const saved = new Map([["dropthebean.save.v2", "untouched"]]);
  win.localStorage = {
    get length() { return saved.size; }, key: i => [...saved.keys()][i],
    getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)),
    removeItem: k => saved.delete(k), clear: () => saved.clear(),
  };
  win.navigator.serviceWorker = { getRegistrations: async () => [] };
  vm.runInContext(read("tests/selftest.js"), win, { filename: "tests/selftest.js" });
  win.selfTest.hooks.part = part;
  win.selfTest.run().then(() => {
    console.log(win.selfTest.report());
    console.log("Skipped checks: none. DOM, storage, input, audio and service worker registration are simulated.");
    if (win.selfTest.results().some(r => !r.ok)) process.exitCode = 1;
  });
}
