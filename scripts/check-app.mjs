// Functional browser checks. Uses an isolated, headless Chrome and the built application.
// Run: pnpm build && pnpm exec node scripts/check-app.mjs
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { spawn, execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const root = path.resolve("dist");
const mime = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
};
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(
    new URL(req.url, "http://localhost").pathname,
  );
  const file = path.join(root, pathname === "/" ? "index.html" : pathname);
  if (!file.startsWith(root + path.sep)) {
    res.writeHead(403).end();
    return;
  }
  try {
    const body = fs.readFileSync(file);
    res.writeHead(200, {
      "Content-Type": mime[path.extname(file)] || "application/octet-stream",
    });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${server.address().port}`;
const chrome = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/chromium",
].find((p) => p && fs.existsSync(p));
if (!chrome) throw new Error("Set CHROME_PATH to a Chrome or Edge executable.");
const profile = path.resolve(`.taste-skill/chrome-functional-${process.pid}`);
fs.mkdirSync(profile, { recursive: true });
const portFile = path.join(profile, "DevToolsActivePort");
try {
  fs.unlinkSync(portFile);
} catch {}
const child = spawn(
  chrome,
  [
    "--headless=new",
    `--user-data-dir=${profile}`,
    "--remote-debugging-port=0",
    "--no-first-run",
    "--disable-extensions",
    "--disable-gpu",
    "--no-default-browser-check",
    "about:blank",
  ],
  { stdio: "ignore", windowsHide: true },
);
const kill = () => {
  try {
    if (process.platform === "win32")
      execFileSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
        stdio: "ignore",
      });
    else child.kill();
  } catch {}
};
const timeout = setTimeout(() => {
  kill();
  console.error("Browser check timed out.");
  process.exit(1);
}, 120000);
let socket;
try {
  let port;
  for (let i = 0; i < 100 && !port; i++) {
    await sleep(100);
    try {
      port = Number(fs.readFileSync(portFile, "utf8").split("\n")[0]);
    } catch {}
  }
  assert.ok(port, "Headless browser started");
  const version = await (
    await fetch(`http://127.0.0.1:${port}/json/version`, {
      signal: AbortSignal.timeout(5000),
    })
  ).json();
  socket = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((r, j) => {
    socket.addEventListener("open", r, { once: true });
    socket.addEventListener("error", j, { once: true });
  });
  let id = 0;
  const pending = new Map();
  const errors = [];
  socket.addEventListener("message", (event) => {
    const m = JSON.parse(event.data);
    if (m.id) {
      pending.get(m.id)?.(m);
      pending.delete(m.id);
    }
    if (m.method === "Runtime.exceptionThrown")
      errors.push(
        m.params.exceptionDetails.exception?.description ||
          m.params.exceptionDetails.text,
      );
  });
  let sessionId;
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const n = ++id;
      pending.set(n, (m) =>
        m.error ? reject(new Error(m.error.message)) : resolve(m.result),
      );
      socket.send(JSON.stringify({ id: n, method, params, sessionId }));
    });
  const target = await send("Target.createTarget", { url: "about:blank" });
  const attached = await send("Target.attachToTarget", {
    targetId: target.targetId,
    flatten: true,
  });
  sessionId = attached.sessionId;
  console.log("Connected to isolated browser.");
  const evaluate = async (expression) => {
    const result = await send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (result.exceptionDetails)
      throw new Error(
        result.exceptionDetails.exception?.description ||
          result.exceptionDetails.text,
      );
    return result.result.value;
  };
  const waitFor = async (expression) => {
    for (let i = 0; i < 60; i++) {
      if (await evaluate(`Boolean(${expression})`)) return;
      await sleep(80);
    }
    throw new Error(`Timed out: ${expression}`);
  };
  const click = async (expression) => {
    await evaluate(`(${expression}).click()`);
    await sleep(150);
  };
  const button = (label) =>
    `[...document.querySelectorAll('button')].find(b=>b.offsetParent!==null&&b.textContent.trim()===${JSON.stringify(label)})`;
  const fill = async (selector, value) => {
    await evaluate(
      `(()=>{const el=document.querySelector(${JSON.stringify(selector)});Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,${JSON.stringify(value)});el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));})()`,
    );
    await sleep(60);
  };
  const stored = () =>
    evaluate(`JSON.parse(localStorage.getItem('fts-personal-v1'))`);
  const screenshot = async (name) => {
    const data = await send("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: false,
    });
    fs.writeFileSync(
      `.taste-skill/${name}.png`,
      Buffer.from(data.data, "base64"),
    );
  };
  await send("Runtime.enable");
  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await send("Page.navigate", { url });
  await waitFor(`document.querySelector('.balance-number')`);
  await evaluate(`document.fonts.ready.then(()=>true)`);
  await sleep(200);
  await screenshot("app-desktop");
  await waitFor(`Boolean(navigator.serviceWorker.controller)`);
  await send("Network.enable");
  await send("Network.emulateNetworkConditions", {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
  });
  await send("Page.reload");
  await waitFor(`document.querySelector('.balance-number')`);
  await send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });
  console.log("PASS offline reopening");
  let db = await stored();
  const initial = db.transactions.length;
  await click(`document.querySelector('.desktop-add')`);
  await fill('[aria-label="Transaction amount"]', "123.45");
  await fill('input[name="description"]', "Browser test expense");
  await evaluate(`document.querySelector('form').requestSubmit()`);
  await waitFor(`!document.querySelector('[role="dialog"]')`);
  db = await stored();
  assert.equal(db.transactions.length, initial + 1);
  assert.equal(db.transactions.at(-1).amount, 12345);
  console.log("PASS quick expense entry");
  await send("Page.reload");
  await waitFor(`document.querySelector('.balance-number')`);
  assert.equal((await stored()).transactions.length, initial + 1);
  console.log("PASS persistence after refresh");
  await click(`document.querySelector('.sidebar nav button:nth-child(2)')`);
  await fill('[aria-label="Search transactions"]', "Browser test expense");
  await waitFor(`document.querySelectorAll('.transaction-row').length===1`);
  await click(`document.querySelector('.transaction-row')`);
  await fill('[aria-label="Transaction amount"]', "150.50");
  await evaluate(`document.querySelector('form').requestSubmit()`);
  await waitFor(`!document.querySelector('[role="dialog"]')`);
  assert.equal(
    (await stored()).transactions.find(
      (t) => t.description === "Browser test expense",
    ).amount,
    15050,
  );
  console.log("PASS search and edit");
  await click(`document.querySelector('.transaction-row')`);
  await click(button("Delete transaction"));
  await click(button("Confirm deletion"));
  await waitFor(`!document.querySelector('[role="dialog"]')`);
  assert.equal((await stored()).transactions.length, initial);
  console.log("PASS transaction deletion");
  await click(
    `[...document.querySelectorAll('.sidebar .nav-item')].find(b=>b.textContent.includes('Bills & subscriptions'))`,
  );
  await click(button("Mark paid"));
  await click(button("Confirm payment"));
  await waitFor(`!document.querySelector('[role="dialog"]')`);
  db = await stored();
  assert.equal(db.transactions.length, initial + 1);
  assert.equal(db.bills.find((b) => b.id === "rent").due, "2027-02-01");
  console.log("PASS bill payment and recurrence");
  await click(
    `[...document.querySelectorAll('.sidebar .nav-item')].find(b=>b.textContent.includes('Savings goals'))`,
  );
  await click(button("Add contribution"));
  await fill('[name="amount"]', "100");
  await evaluate(`document.querySelector('form').requestSubmit()`);
  await waitFor(`!document.querySelector('[role="dialog"]')`);
  db = await stored();
  assert.equal(db.transactions.at(-1).type, "transfer");
  assert.equal(db.contributions.at(-1).amount, 10000);
  console.log("PASS savings contribution transfer");
  await click(
    `[...document.querySelectorAll('.sidebar .nav-item')].find(b=>b.textContent.includes('Settings'))`,
  );
  await evaluate(
    `(()=>{const el=document.querySelector('#theme');el.value='dark';el.dispatchEvent(new Event('change',{bubbles:true}))})()`,
  );
  await waitFor(`document.documentElement.dataset.theme==='dark'`);
  await sleep(250);
  await screenshot("app-dark");
  console.log("PASS theme preference");
  await evaluate(
    `(()=>{const el=document.querySelector('#theme');el.value='light';el.dispatchEvent(new Event('change',{bubbles:true}))})()`,
  );
  await click(
    `[...document.querySelectorAll('.sidebar .nav-item')].find(b=>b.textContent.trim()==='Budgets')`,
  );
  await click(`document.querySelector('.budget-row')`);
  await fill('[name="amount"]', "5100");
  await evaluate(`document.querySelector('form').requestSubmit()`);
  await waitFor(`!document.querySelector('[role="dialog"]')`);
  assert.equal(
    (await stored()).budgets.find((b) => b.id === "2026-12-housing").amount,
    510000,
  );
  console.log("PASS category budget editing");
  await click(
    `[...document.querySelectorAll('.sidebar .nav-item')].find(b=>b.textContent.trim()==='Accounts')`,
  );
  await click(button("Add account"));
  await fill('[name="name"]', "Travel wallet");
  await fill('[name="openingBalance"]', "250");
  await evaluate(`document.querySelector('form').requestSubmit()`);
  await waitFor(`!document.querySelector('[role="dialog"]')`);
  assert.equal(
    (await stored()).accounts.find((a) => a.name === "Travel wallet")
      .openingBalance,
    25000,
  );
  console.log("PASS account creation");
  await click(
    `[...document.querySelectorAll('.sidebar .nav-item')].find(b=>b.textContent.includes('Settings'))`,
  );
  await click(button("Add category"));
  await fill('[name="name"]', "Gifts");
  await evaluate(`document.querySelector('form').requestSubmit()`);
  await waitFor(`!document.querySelector('[role="dialog"]')`);
  assert.ok((await stored()).categories.some((c) => c.name === "Gifts"));
  console.log("PASS category creation");
  await evaluate(`document.querySelector('.toast .icon-button')?.click()`);
  for (const width of [1024, 768, 390, 360, 320]) {
    await send("Emulation.setDeviceMetricsOverride", {
      width,
      height: width < 600 ? 844 : 1000,
      deviceScaleFactor: 1,
      mobile: width < 600,
    });
    await click(
      `[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(width > 760 ? "Overview" : "Home")})`,
    );
    await sleep(100);
    assert.ok(
      await evaluate(`document.documentElement.scrollWidth<=${width}`),
      `No horizontal overflow at ${width}`,
    );
    if (width === 390) await screenshot("app-mobile");
    console.log(`PASS responsive overview at ${width}px`);
  }
  await send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  for (const label of ["Transactions", "Budgets", "Insights"]) {
    await click(
      `[...document.querySelectorAll('.bottom-nav button')].find(b=>b.textContent.trim()===${JSON.stringify(label)})`,
    );
    assert.ok(
      await evaluate("document.documentElement.scrollWidth<=390"),
      `${label} mobile overflow`,
    );
  }
  console.log("PASS mobile navigation");
  await click(`document.querySelector('.add-nav')`);
  assert.ok(
    await evaluate(
      `(()=>{const r=document.querySelector('.entry-footer').getBoundingClientRect();return r.top>0&&r.bottom<=innerHeight})()`,
    ),
    "Save action is visible without scrolling",
  );
  await screenshot("app-mobile-entry");
  await click(`document.querySelector('.close-sheet')`);
  await click(`document.querySelector('[aria-label="Open settings"]')`);
  assert.ok(
    await evaluate(`document.querySelector('h1').textContent==='Settings'`),
  );
  console.log("PASS mobile settings access");
  await click(button("Set up my workspace"));
  await fill('[name="name"]', "Alex");
  await fill('[name="openingBalance"]', "1000");
  await evaluate(`document.querySelector('form').requestSubmit()`);
  await waitFor(`!document.querySelector('[role="dialog"]')`);
  db = await stored();
  assert.equal(db.preferences.demo, false);
  assert.equal(db.accounts.length, 1);
  assert.equal(db.transactions.length, 0);
  assert.equal(db.accounts[0].openingBalance, 100000);
  console.log("PASS fresh workspace onboarding");
  assert.deepEqual(errors, [], "No browser runtime errors");
  console.log("PASS no browser runtime errors");
  fs.writeFileSync(
    ".taste-skill/functional-results.json",
    JSON.stringify(
      {
        passed: true,
        checks: 21,
        viewports: [1440, 1024, 768, 390, 360, 320],
        runtimeErrors: errors,
      },
      null,
      2,
    ),
  );
} finally {
  socket?.close();
  clearTimeout(timeout);
  kill();
  server.close();
}
