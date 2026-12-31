import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, extname } from "node:path";
import { spawn } from "node:child_process";
import { createDemo } from "../src/data.ts";

const root = resolve("dist");
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const server = createServer((request, response) => {
  const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  const path = join(root, pathname === "/" ? "index.html" : pathname);
  if (!path.startsWith(root + "\\")) { response.writeHead(403).end(); return; }
  try { response.writeHead(200, { "Content-Type": mime[extname(path)] || "application/octet-stream" }).end(readFileSync(path)); }
  catch { response.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const url = `http://127.0.0.1:${server.address().port}`;
const chrome = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find(path => path && existsSync(path));
if (!chrome) throw new Error("Set CHROME_PATH to Chrome or Edge to run the offline browser check.");
const profile = mkdtempSync(join(tmpdir(), "fts-offline-"));
const child = spawn(chrome, ["--headless=new", `--user-data-dir=${profile}`, "--remote-debugging-port=0", "--no-first-run", "--disable-extensions", "--disable-gpu", "about:blank"], { stdio: "ignore", windowsHide: true });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let socket;
try {
  let port;
  for (let i = 0; i < 100 && !port; i++) {
    await sleep(100);
    try { port = Number(readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]); } catch {}
  }
  assert.ok(port, "browser started");
  const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
  socket = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.addEventListener("open", resolve, { once: true }); socket.addEventListener("error", reject, { once: true }); });
  let id = 0;
  let sessionId;
  const pending = new Map();
  socket.addEventListener("message", event => {
    const message = JSON.parse(event.data);
    if (message.id) { pending.get(message.id)?.(message); pending.delete(message.id); }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const callId = ++id;
    pending.set(callId, message => message.error ? reject(new Error(message.error.message)) : resolve(message.result));
    socket.send(JSON.stringify({ id: callId, method, params, sessionId }));
  });
  const target = await send("Target.createTarget", { url: "about:blank" });
  sessionId = (await send("Target.attachToTarget", { targetId: target.targetId, flatten: true })).sessionId;
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");
  const evaluate = async expression => {
    const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
    return result.result.value;
  };
  const waitFor = async expression => {
    for (let i = 0; i < 100; i++) { if (await evaluate(`Boolean(${expression})`)) return; await sleep(100); }
    throw new Error(`Timed out waiting for ${expression}`);
  };
  await send("Page.navigate", { url });
  await waitFor("document.readyState === 'complete' && navigator.serviceWorker?.controller");
  const env = existsSync(".env.local") ? readFileSync(".env.local", "utf8") : "";
  const deployment = env.match(/^VITE_CONVEX_URL=(.+)$/m)?.[1]?.trim().replace(/^['\"]|['\"]$/g, "") || "local";
  const prefix = `fts-personal-offline-v1:${encodeURIComponent(deployment)}:`;
  const data = createDemo();
  data.preferences.name = "Offline Tester";
  data.preferences.firstName = "Offline";
  data.preferences.lastName = "Tester";
  const cached = { userId: "offline-test-user", identifier: "offline@example.com", data, revision: 3, pending: false, updatedAt: Date.now() };
  await evaluate(`localStorage.setItem(${JSON.stringify(`${prefix}workspace:${cached.userId}`)}, ${JSON.stringify(JSON.stringify(cached))}); localStorage.setItem(${JSON.stringify(`${prefix}active`)}, ${JSON.stringify(cached.userId)});`);
  await send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await send("Page.reload", { ignoreCache: false });
  await waitFor("document.body?.textContent?.includes('Offline. Changes are saved on this device')");
  assert.equal(await evaluate("document.body.textContent.includes('Offline Tester')"), true);
  await evaluate("document.querySelector('[aria-label=\"Hide amounts\"]').click()");
  await waitFor(`JSON.parse(localStorage.getItem(${JSON.stringify(`${prefix}workspace:${cached.userId}`)}))?.pending === true`);
  await send("Page.reload", { ignoreCache: false });
  await waitFor("document.querySelector('[aria-label=\"Show amounts\"]')");
  console.log("Offline reload and edits persisted in the cached account workspace.");
} finally {
  socket?.close();
  child.kill();
  server.close();
  // The temporary profile is inside the system temp directory and is unique to this run.
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
