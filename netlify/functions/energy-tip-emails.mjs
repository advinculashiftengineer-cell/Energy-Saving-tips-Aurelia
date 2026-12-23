// Page at  https://YOUR-TRACKER-SITE/energy-tip  where the team's emails and the sending time are set.
// Protected by the TIP_PIN variable in Netlify (at least 6 characters).
import { getStore } from "@netlify/blobs";
import { createHash, timingSafeEqual } from "node:crypto";
import { VERSION, checkTracker, loadSettings, manila, mins, sendTip } from "./energy-tip.mjs";

export const config = { path: "/energy-tip" };

const MAX = 50, MAX_FAILS = 5, LOCK_MS = 15 * 60e3;
const RE = /^[^\s@,;<>"]{1,64}@[^\s@,;<>"]{1,200}\.[a-z]{2,}$/;
const hash = (t) => createHash("sha256").update(String(t)).digest();
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

// When the next email goes out, in words.
export function nextSend(time, log, now = Date.now()) {
  const { day, min } = manila(now), h = +time.slice(0, 2);
  const today = log?.day !== day && min < mins(time) + 60; // still ahead, or just passed and not sent yet
  return `${today ? "today" : "tomorrow"} at ${h % 12 || 12}:${time.slice(3)} ${h < 12 ? "AM" : "PM"}`;
}
export default async (req) => {
  if (req.method === "GET") return new Response(PAGE, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer" } });
  if (req.method !== "POST") return json({ error: "Not allowed" }, 405);
  const pin = (process.env.TIP_PIN || "").trim();
  if (pin.length < 6) return json({ error: "Set TIP_PIN (at least 6 characters) in Netlify, then redeploy." }, 503);
  let body;
  try { body = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
  if (!body || typeof body !== "object") return json({ error: "Bad request" }, 400);
  const store = getStore("energy-tip");

  const guard = (await store.get("guard", { type: "json" })) || { n: 0, t: 0 }, locked = guard.n >= MAX_FAILS && Date.now() - guard.t < LOCK_MS;
  if (locked) return json({ error: "Too many wrong PINs. Try again in 15 minutes." }, 429);
  if (!timingSafeEqual(hash(body.pin || ""), hash(pin))) {
    await store.setJSON("guard", { n: Date.now() - guard.t < LOCK_MS ? guard.n + 1 : 1, t: Date.now() });
    return json({ error: "Wrong PIN" }, 401);
  }
  if (guard.n) await store.delete("guard");

  if (body.action === "save") {
    if (!Array.isArray(body.to)) return json({ error: "Bad request" }, 400);
    const to = [...new Set(body.to.map((x) => String(x).trim().toLowerCase()).filter(Boolean))], bad = to.find((x) => !RE.test(x));
    if (bad) return json({ error: "Not a valid email: " + bad.slice(0, 80) }, 400);
    if (to.length > MAX) return json({ error: `Up to ${MAX} emails.` }, 400);
    if (!/^([01]\d|2[0-3]):(00|15|30|45)$/.test(body.time)) return json({ error: "Choose a sending time." }, 400);
    await store.setJSON("settings", { to, time: body.time, savedAt: new Date().toISOString() });
    return json({ to, time: body.time, next: nextSend(body.time, await store.get("log", { type: "json" })) });
  }
  if (body.action === "check") return json(await checkTracker());
  if (body.action === "test") {
    const also = String(body.testTo || "").trim().toLowerCase();
    if (also && !RE.test(also)) return json({ error: "Not a valid test email." }, 400);
    try { await sendTip(also ? [also] : [], true); return json({ ok: true }); } catch (e) { console.error(e); return json({ error: "Test not sent. " + String(e.message).slice(0, 200) }, 502); }
  }
  const set = await loadSettings(), has = (...n) => n.some((x) => process.env[x]);
  const missing = [!has("GMAIL_USER", "SMTP_USER", "EMAIL_USER") && "GMAIL_USER", !has("GMAIL_APP_PASSWORD", "GMAIL_PASS", "SMTP_PASS", "EMAIL_PASS") && "GMAIL_APP_PASSWORD", !has("GEMINI_API_KEY", "GOOGLE_API_KEY") && "GEMINI_API_KEY", !has("MONITOR_URL") && "MONITOR_URL", !has("MONITOR_PIN", "TEAM_PIN") && "MONITOR_PIN"].filter(Boolean);
  return json({ ...set, missing, version: VERSION, next: nextSend(set.time, await store.get("log", { type: "json" })) });
};

const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Energy tips settings</title><style>
*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;background:#17120e;color:#f7f4f1;font:16px/1.5 "Segoe UI",Roboto,Helvetica,Arial,sans-serif}
main{max-width:520px;margin:0 auto;padding:32px 16px}h1{font:500 22px/1.3 Georgia,serif;letter-spacing:2px;color:#efe6dc;margin:0 0 6px}p{margin:0 0 18px;color:#cabeb1}
section{background:#221b15;border:1px solid #3e3229;border-top:3px solid #d7b491;padding:20px}label{display:block;font-size:14px;color:#cabeb1;margin-bottom:6px}
.r{display:flex;gap:8px}input,select{flex:1;min-width:0;background:#17120e;color:#f7f4f1;border:1px solid #5a4a3d;border-radius:8px;padding:12px;font:inherit}
button{border:0;border-radius:8px;padding:12px 18px;font:inherit;font-weight:600;background:#d7b491;color:#1d1611;cursor:pointer}button:disabled{opacity:.6}
input:focus-visible,select:focus-visible,button:focus-visible{outline:2px solid #efe6dc;outline-offset:2px}.g{background:none;color:#f7f4f1;border:1px solid #5a4a3d}
select{width:100%}#nx{font-size:14px;margin:6px 0 20px}ul{list-style:none;margin:16px 0;padding:0;border-top:1px solid #3e3229}li{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #3e3229;overflow-wrap:anywhere}
li button{padding:8px 12px;font-size:14px;font-weight:400}#tl{margin-top:24px;padding-top:18px;border-top:1px solid #3e3229}#ck{margin-top:22px;padding-top:18px;border-top:1px solid #3e3229}#ct{margin:12px 0 0;overflow-wrap:anywhere;white-space:pre-line}#ct.e{color:#f0957c}#ct.k{color:#7fd0a0}#m{min-height:24px;margin:14px 0 0;color:#efe6dc}#m.e{color:#f0957c}#m.k{color:#7fd0a0}</style></head><body><main>
<h1>ENERGY TIPS SETTINGS</h1><p>When the daily energy-saving tips go out, and who receives them.</p>
<section><form id="f1"><label for="pin">PIN</label><div class="r"><input id="pin" type="password" autocomplete="current-password" required><button id="open">Open</button></div></form>
<div id="ed" hidden><label for="tm">Send every day at (Manila time)</label><select id="tm"></select><p id="nx"></p><form id="f2"><label for="em">Add an email address</label><div class="r"><input id="em" type="text" inputmode="email" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="name@example.com"><button class="g">Add</button></div></form>
<ul id="ls"></ul><div class="r"><button id="sv" type="button">Save</button></div><label for="tt" id="tl">Also send the test to (optional)</label><div class="r"><input id="tt" type="text" inputmode="email" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="you@work.com"><button id="ts" type="button" class="g">Send test to me</button></div></div><div id="ck" hidden><button id="cb" type="button" class="g">Check tracker</button><p id="ct" role="status"></p></div><p id="m" role="status"></p></section><p id="vr" style="font-size:13px;margin-top:14px"></p></main><script>
var L=[],pin="",dirty=false,$=function(i){return document.getElementById(i)},RE=/^[^\\s@,;<>"]{1,64}@[^\\s@,;<>"]{1,200}\\.[a-z]{2,}$/;
for(var i=0;i<96;i++){var H=Math.floor(i/4),M=("0"+i%4*15).slice(-2),o=document.createElement("option");o.value=("0"+H).slice(-2)+":"+M;o.textContent=(H%12||12)+":"+M+(H<12?" AM":" PM");$("tm").append(o)}
function fill(j){L=j.to;$("tm").value=j.time;$("nx").textContent="Next email: "+j.next+".";draw()}
$("tm").onchange=function(){dirty=true;msg("Press Save to keep this change.")};
function msg(t,c){$("m").textContent=t;$("m").className=c||""}
function draw(){$("ls").textContent="";if(!L.length){var e=document.createElement("li");e.textContent="No team emails yet. The email goes only to the sender.";$("ls").append(e)}
L.forEach(function(x){var li=document.createElement("li"),s=document.createElement("span"),b=document.createElement("button");s.textContent=x;b.type="button";b.className="g";b.textContent="Remove";b.setAttribute("aria-label","Remove "+x);b.onclick=function(){L=L.filter(function(y){return y!==x});dirty=true;draw();msg("Press Save to keep this change.")};li.append(s,b);$("ls").append(li)})}
function call(o){o.pin=pin;return fetch(location.pathname,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(o)}).then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(!r.ok)throw new Error(j.error||"Something went wrong. Try again.");return j})})}
function add(){var bad=[],n=0;$("em").value.toLowerCase().split(/[,;\\s]+/).filter(Boolean).forEach(function(x){if(!RE.test(x))bad.push(x);else if(L.indexOf(x)<0){L.push(x);n++}});if(n)dirty=true;$("em").value=bad.join(", ");draw();return bad}
$("f1").onsubmit=function(e){e.preventDefault();pin=$("pin").value;$("open").disabled=true;msg("Opening...");call({action:"load"}).then(function(j){$("f1").hidden=true;$("ed").hidden=false;$("ck").hidden=false;$("vr").textContent="Version "+j.version;fill(j);msg(j.missing.length?"Still missing in Netlify: "+j.missing.join(", ")+".":"",j.missing.length?"e":"")}).catch(function(x){msg(x.message,"e")}).then(function(){$("open").disabled=false})};
$("f2").onsubmit=function(e){e.preventDefault();var b=add();if(b.length)msg("Not a valid email: "+b.join(", "),"e");else if(dirty)msg("Press Save to keep this change.")};
$("sv").onclick=function(){var b=add();if(b.length){msg("Not a valid email: "+b.join(", "),"e");return}$("sv").disabled=true;msg("Saving...");call({action:"save",to:L,time:$("tm").value}).then(function(j){dirty=false;fill(j);msg("Saved. The next email goes out "+j.next+(L.length?" to "+L.length+(L.length===1?" person.":" people."):", only to the sender."),"k")}).catch(function(x){msg(x.message,"e")}).then(function(){$("sv").disabled=false})};
$("ts").onclick=function(){$("ts").disabled=true;msg("Sending the test. This can take up to 30 seconds...");var a=$("tt").value.trim();call({action:"test",testTo:a}).then(function(){msg("Test sent to your own Gmail"+(a?" and "+a:"")+". The team did not receive it.","k")}).catch(function(x){msg(x.message,"e")}).then(function(){$("ts").disabled=false})};
$("cb").onclick=function(){var c=$("ct");$("cb").disabled=true;c.className="";c.textContent="Checking the Utility Tracker...";call({action:"check"}).then(function(j){c.className=j.ok?"k":"e";c.textContent=j.text+(j.seen&&j.seen.length?"\\n\\nStorage found:\\n"+j.seen.join("\\n"):"")}).catch(function(x){c.className="e";c.textContent=x.message}).then(function(){$("cb").disabled=false})};
window.onbeforeunload=function(e){if(dirty)e.preventDefault()};
</script></body></html>`;
