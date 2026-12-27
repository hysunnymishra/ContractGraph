import { spawn, spawnSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { createServer, createConnection } from "node:net";
import { setDefaultResultOrder } from "node:dns";
import { chromium, expect } from "@playwright/test";
import pg from "pg";
import { localContext, localStatus, root } from "./local-supabase.mjs";

setDefaultResultOrder("ipv4first");
let stage = "isolation", browser, server, pool, email, diagnosticPage;
const fixtureEmails = [];
const origin = "http://localhost:3000";
const testNonce = randomBytes(24).toString("hex");
const capture = process.env.CG_CAPTURE_SCREENSHOTS === "1";
const captureB = process.env.CG_CAPTURE_PHASE_64B === "1";
const defaultEmails = process.env.CG_DEFAULT_AUTH_EMAILS === "1";
const production = process.env.CG_AUTH_PRODUCTION === "1";
const screenshotDir = join(root, "docs/screenshots/phase-6-4");
const password = "Test-"+randomBytes(20).toString("base64url");
const newPassword = "New-"+randomBytes(20).toString("base64url");
async function shot(page, name) {
  if (!capture) return;
  mkdirSync(screenshotDir, { recursive: true });
  await page.screenshot({ path: join(screenshotDir, name+".png"), fullPage: true, animations: "disabled" });
}
async function shotB(page, name) {
  if (!captureB) return;
  if (!production) throw new Error();
  const dir = join(root, "docs/screenshots/phase-6-4b");
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: join(dir, name+".png"), fullPage: true, animations: "disabled" });
}
async function waitForServer() {
  for (let i=0;i<120;i++) {
    const listening = await new Promise(resolve => {
      const socket = createConnection({host:"127.0.0.1",port:3000});
      socket.setTimeout(1000);
      socket.once("connect",()=>{ socket.destroy(); resolve(true); });
      socket.once("error",()=>{ socket.destroy(); resolve(false); });
      socket.once("timeout",()=>{ socket.destroy(); resolve(false); });
    });
    if (listening) return;
    if (server.exitCode !== null) throw new Error();
    await new Promise(r=>setTimeout(r,1000));
  }
  throw new Error();
}
async function messageLink(mail, subject, recipient = email) {
  for (let i=0;i<45;i++) {
    const response = await fetch(mail+"/api/v1/messages");
    const list = await response.json();
    const msg = list.messages?.find(m => (defaultEmails ? (subject.includes("Confirm") ? /confirm/i.test(m.Subject) : /reset|recovery/i.test(m.Subject)) : m.Subject === subject) && m.To?.some(t=>t.Address === recipient));
    if (msg) {
      const detail = await (await fetch(mail+"/api/v1/message/"+encodeURIComponent(msg.ID))).json();
      const match = (detail.HTML || "").match(/href="([^"]+)"/);
      if (!match) throw new Error();
      const link = new URL(match[1].replaceAll("&amp;","&"));
      if (defaultEmails) {
        const api = new URL(localStatus().api);
        if (link.origin !== api.origin || link.pathname !== "/auth/v1/verify") throw new Error();
      } else if (link.origin !== origin || link.pathname !== "/auth/confirm") throw new Error();
      return link.href;
    }
    await new Promise(r=>setTimeout(r,1000));
  }
  throw new Error();
}
try {
  const { api, key, db } = localStatus();
  pool = new pg.Pool({connectionString:db,max:1});
  const status = JSON.parse(localContext().cli(["status","--output-format","json"]));
  const mailUrl = new URL(status.services.find(s=>s.service === "mail").endpoints.http.url);
  if (mailUrl.protocol !== "http:" || !["127.0.0.1","localhost","[::1]"].includes(mailUrl.hostname)) throw new Error();
  const mail = mailUrl.origin;
  // Refuse to attach to an existing application server.
  await new Promise((resolve,reject) => {
    const probe = createServer();
    probe.once("error",reject);
    probe.listen(3000,"127.0.0.1",()=>probe.close(resolve));
  });
  const env = { PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR,
    NODE_ENV: production ? "production" : "development", NEXT_TELEMETRY_DISABLED: "1", CG_LOCAL_AUTH_TEST: "1", CG_LOCAL_AUTH_BUILD: "1", CG_LOCAL_TEST_NONCE: testNonce,
    NEXT_PUBLIC_SUPABASE_URL: api, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
    APP_URL: origin, AUTH_FLOW_SECRET: randomBytes(48).toString("base64url"),
    ...(production ? { CG_LOCAL_AUTH_PRODUCTION: "1", CG_LOCAL_AUTH_BUILD: "1" } : {}) };
  const next = join(root,"node_modules/.bin/next");
  if (production) {
    stage = "isolated production build";
    const build = spawnSync(next, ["build","--webpack"], { cwd: root, env, stdio: "ignore", timeout: 600000 });
    if (build.status !== 0) throw new Error();
  }
  server = spawn(next, production ? ["start","--hostname","127.0.0.1","--port","3000"] :
    ["dev","--webpack","--hostname","127.0.0.1","--port","3000"], { cwd: root, env, stdio: "ignore" });
  stage = "local server readiness";
  await waitForServer();
  stage = "browser launch";
  browser = await chromium.launch({ args: ["--host-resolver-rules=MAP localhost 127.0.0.1"] });
  stage = "browser context";
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  diagnosticPage = page;
  stage = "public pages and protected routes";
  const initialResponse = await page.goto(origin);
  if (initialResponse?.headers()["x-contractgraph-local-test"] !== testNonce) throw new Error();
  await expect(page.getByRole("heading",{name:"Know what breaks before you ship."})).toBeVisible();
  if (capture) {
    await page.goto(origin+"/demo/settings");
    await page.getByRole("button",{name:"Clear workspace"}).click();
    await page.getByRole("dialog").getByRole("button",{name:"Clear workspace"}).click();
    await page.goto(origin+"/demo/dependencies");
    await page.getByText("Examples",{exact:true}).click();
    await page.getByRole("button",{name:"Load payment example"}).click();
    await expect(page.locator(".flow-node").filter({hasText:"Payment Service"})).toBeVisible();
    await page.getByRole("button",{name:"Fit view",exact:true}).first().click();
    await page.waitForTimeout(500);
    await page.screenshot({path:join(root,"public/product-demo-preview.png"),animations:"disabled"});
    await page.goto(origin);
  }
  await page.locator(".landing-product img").evaluate(img=>img.decode());
  await shot(page,"01-landing-page");
  await shotB(page,"01-landing-desktop");
  await page.getByRole("button",{name:"Simulate API change"}).click();
  await expect(page.getByText("Removed",{exact:true})).toBeVisible();
  await expect(page.getByRole("button",{name:/Payment Service/})).toContainText("Direct");
  await expect(page.getByRole("button",{name:/Checkout Workflow/})).toContainText("Potential");
  await expect(page.getByRole("button",{name:/Refund Workflow/})).toContainText("Potential");
  await shotB(page,"02-landing-simulated-impact");
  await page.getByRole("button",{name:/Reporting Integration/}).click();
  await expect(page.getByRole("button",{name:/Reporting Integration/})).not.toContainText("Potential");
  await page.getByRole("button",{name:"Reset demonstration"}).click();
  await expect(page.getByText("Original contract")).toBeVisible();
  await page.goto(origin+"/dashboard");
  await expect(page).toHaveURL(/\/login$/);
  await shot(page,"02-login");
  await shotB(page,"04-login");
  stage = "protected onboarding";
  await page.goto(origin+"/onboarding");
  await expect(page).toHaveURL(/\/login$/);
  stage = "invalid callback";
  await page.goto(origin+"/auth/callback?code=invalid");
  await expect(page).toHaveURL(/\/login\?error=callback$/);
  stage = "invalid confirmation";
  await page.goto(origin+"/auth/confirm?type=signup&token_hash=invalid");
  await expect(page.getByText("This link is invalid, expired or already used.", {exact:false})).toBeVisible();
  stage = "responsive authentication";
  for (const width of [1440,1280,1024,390]) {
    await page.setViewportSize({width,height: width === 390 ? 844 : 900});
    await page.goto(origin+"/login");
    await expect(page.getByRole("heading",{name:"Sign in"})).toBeVisible();
    if (await page.evaluate(()=>document.documentElement.scrollWidth > innerWidth)) throw new Error();
  }
  await page.setViewportSize({width:1440,height:900});
  stage = "signup";
  email = "fictional-"+randomUUID().slice(0,8)+"@example.test";
  fixtureEmails.push(email);
  await page.goto(origin+"/signup");
  await shot(page,"03-signup");
  await shotB(page,"05-signup");
  await page.getByLabel("Full name").fill("Fictional Engineer");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password",{exact:true}).fill(password);
  await page.getByLabel("Confirm password",{exact:true}).fill(password);
  await page.getByRole("button",{name:"Create account"}).click();
  await expect(page).toHaveURL(/\/verify-email$/);
  await shot(page,"04-verify-email");
  await shotB(page,"09-email-confirmation");
  const confirm = await messageLink(mail,"Confirm your ContractGraph account");
  stage = "unconfirmed and wrong password";
  await page.goto(origin+"/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password",{exact:true}).fill(password);
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(page.getByText("Confirm your email before signing in.", {exact:false})).toBeVisible();
  stage = "wrong password";
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password",{exact:true}).fill("incorrect-password");
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(page.getByText("Email or password is incorrect.")).toBeVisible();
  stage = "confirmation and onboarding";
  await page.goto(confirm);
  await expect(page).toHaveURL(/\/onboarding$/);
  await shot(page,"07-onboarding");
  await shotB(page,"06-onboarding");
  const second = await context.newPage();
  await second.goto(origin+"/onboarding");
  for (const p of [page,second]) {
    await p.getByLabel("Organization name").fill("Atlas Engineering");
    await p.getByLabel("Workspace name").fill("Platform workspace");
  }
  await Promise.all([page.getByRole("button",{name:"Create workspace"}).click(),second.getByRole("button",{name:"Create workspace"}).click()]);
  for (const p of [page,second]) await expect(p).toHaveURL(/\/dashboard$/);
  await second.close();
  await page.reload();
  await expect(page.getByRole("heading",{name:"Welcome, Fictional Engineer"})).toBeVisible();
  await shot(page,"08-authenticated-dashboard");
  await shotB(page,"07-authenticated-dashboard");
  const dashboardMobile = await context.newPage();
  await dashboardMobile.setViewportSize({width:390,height:844});
  await dashboardMobile.goto(origin+"/dashboard");
  await expect(dashboardMobile.getByRole("heading",{name:"Welcome, Fictional Engineer"})).toBeVisible();
  if (await dashboardMobile.evaluate(()=>document.documentElement.scrollWidth > innerWidth)) throw new Error();
  await shotB(dashboardMobile,"08-authenticated-dashboard-mobile");
  await dashboardMobile.close();
  const workspaceLink = page.getByRole("link",{name:/Platform workspace/});
  const workspacePath = await workspaceLink.getAttribute("href");
  await workspaceLink.click();
  await expect(page.getByRole("heading",{name:"Platform workspace"})).toBeVisible();
  await page.goto(origin+"/dashboard");
  const {rows} = await pool.query("select id from auth.users where email=$1",[email]);
  const userId = rows[0].id;
  const counts = await pool.query("select count(*)::int n from public.organizations where created_by=$1",[userId]);
  if (counts.rows[0].n !== 1) throw new Error();
  const workspaces = await pool.query("select count(*)::int n from public.workspaces where created_by=$1",[userId]);
  if (workspaces.rows[0].n !== 1) throw new Error();
  stage = "unauthorized workspace";
  const stranger = await browser.newContext();
  const strangerPage = await stranger.newPage();
  await strangerPage.goto(origin+"/signup");
  const strangerEmail = "fictional-"+randomUUID().slice(0,8)+"@example.test";
  fixtureEmails.push(strangerEmail);
  await strangerPage.getByLabel("Full name").fill("Fictional Visitor");
  await strangerPage.getByLabel("Email address").fill(strangerEmail);
  await strangerPage.getByLabel("Password",{exact:true}).fill(password);
  await strangerPage.getByLabel("Confirm password",{exact:true}).fill(password);
  await strangerPage.getByRole("button",{name:"Create account"}).click();
  await expect(strangerPage).toHaveURL(/\/verify-email$/);
  const strangerConfirm = await messageLink(mail,"Confirm your ContractGraph account",strangerEmail);
  stage = "expired confirmation";
  await pool.query("update auth.users set confirmation_sent_at=now()-interval '2 hours' where email=$1",[strangerEmail]);
  await strangerPage.goto(strangerConfirm);
  if (defaultEmails) await expect(strangerPage).toHaveURL(/\/login\?error=callback/);
  else await expect(strangerPage.getByText("This link is invalid, expired or already used.",{exact:false})).toBeVisible();
  await pool.query("update auth.users set confirmation_sent_at=now() where email=$1",[strangerEmail]);
  stage = "unauthorized workspace";
  await strangerPage.goto(strangerConfirm);
  await expect(strangerPage).toHaveURL(/\/onboarding$/);
  const denied = await strangerPage.goto(origin+workspacePath);
  if (denied.status() !== 404) throw new Error();
  await stranger.close();
  stage = "duplicate signup";
  const duplicate = await browser.newContext();
  const dp = await duplicate.newPage();
  await dp.goto(origin+"/signup");
  await dp.getByLabel("Full name").fill("Fictional Engineer");
  await dp.getByLabel("Email address").fill(email);
  await dp.getByLabel("Password",{exact:true}).fill(password);
  await dp.getByLabel("Confirm password",{exact:true}).fill(password);
  await dp.getByRole("button",{name:"Create account"}).click();
  await expect(dp).toHaveURL(/\/verify-email$/);
  const duplicateCount = await pool.query("select count(*)::int n from auth.users where email=$1",[email]);
  if (duplicateCount.rows[0].n !== 1) throw new Error();
  await duplicate.close();
  stage = "invalid session cookie";
  const expired = await browser.newContext();
  await expired.addCookies([{name:"sb-test-auth-token",value:"invalid",url:origin}]);
  const ep = await expired.newPage();
  await ep.goto(origin+"/dashboard");
  await expect(ep).toHaveURL(/\/login$/);
  await expired.close();
  stage = "used confirmation and logout";
  const used = await browser.newContext();
  const usedPage = await used.newPage();
  await usedPage.goto(confirm);
  if (defaultEmails) await expect(usedPage).toHaveURL(/\/login\?error=callback/);
  else await expect(usedPage.getByText("This link is invalid, expired or already used.", {exact:false})).toBeVisible();
  await used.close();
  await page.goto(origin+"/dashboard");
  await page.locator(".account-menu summary").click();
  await page.getByRole("button",{name:"Sign out"}).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto(origin+"/dashboard");
  await expect(page).toHaveURL(/\/login$/);
  stage = "verified login and recovery authorization";
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password",{exact:true}).fill(password);
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto(origin+"/reset-password?type=recovery");
  await expect(page.getByText("This recovery link is invalid or expired.",{exact:false})).toBeVisible();
  await expect(page.getByRole("button",{name:"Update password"})).toHaveCount(0);
  await page.goto(origin+"/dashboard");
  await page.locator(".account-menu summary").click();
  await page.getByRole("button",{name:"Sign out"}).click();
  await expect(page).toHaveURL(/\/login$/);
  stage = "resend confirmation";
  await page.goto(origin+"/verify-email");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button",{name:"Resend confirmation"}).click();
  await expect(page.getByRole("status")).toContainText("If confirmation is needed");
  stage = "password recovery";
  await page.goto(origin+"/forgot-password");
  await shot(page,"05-forgot-password");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button",{name:"Send recovery email"}).click();
  await expect(page.getByRole("status")).toContainText("If an account exists");
  const recovery = await messageLink(mail,"Reset your ContractGraph password");
  if (defaultEmails) {
    // A different browser cannot exchange the code without the initiating verifier.
    const other = await browser.newContext();
    const otherPage = await other.newPage();
    let callback;
    otherPage.on("request", request => {
      const url = new URL(request.url());
      if (url.origin === origin && url.pathname === "/auth/callback" && url.searchParams.has("code")) callback = url.href;
    });
    await otherPage.goto(recovery);
    await expect(otherPage).toHaveURL(/\/login\?error=callback/);
    await other.close();
    if (!callback) throw new Error();
    // Exchange the still-unused code in the initiating browser.
    await page.goto(callback);
  } else await page.goto(recovery);
  await expect(page).toHaveURL(/\/reset-password$/);
  await shot(page,"06-reset-password");
  await shotB(page,"10-password-recovery");
  await page.getByLabel("Password",{exact:true}).fill(newPassword);
  await page.getByLabel("Confirm password",{exact:true}).fill(newPassword);
  await page.getByRole("button",{name:"Update password"}).click();
  await expect(page).toHaveURL(/\/login\?reset=1$/);
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password",{exact:true}).fill(newPassword);
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  if (process.env.CG_TEST_EXPIRED_SESSIONS === "1") {
    stage = "expired access token and refresh";
    const revokedContext = await browser.newContext();
    const revokedPage = await revokedContext.newPage();
    await revokedPage.goto(origin+"/login");
    await revokedPage.getByLabel("Email address").fill(email);
    await revokedPage.getByLabel("Password",{exact:true}).fill(newPassword);
    await revokedPage.getByRole("button",{name:"Sign in",exact:true}).click();
    await expect(revokedPage).toHaveURL(/\/dashboard$/);
    const cookies = await revokedContext.cookies();
    const sessionCookie = cookies.find(c=>/^sb-.+-auth-token$/.test(c.name));
    if (!sessionCookie?.value.startsWith("base64-")) throw new Error();
    const session = JSON.parse(Buffer.from(sessionCookie.value.slice(7),"base64url").toString("utf8"));
    const claims = JSON.parse(Buffer.from(session.access_token.split(".")[1],"base64url").toString("utf8"));
    const delay = claims.exp*1000-Date.now()+2500;
    if (!claims.session_id || delay < 0 || delay > 140000) throw new Error();
    await pool.query("update auth.refresh_tokens set revoked=true where session_id=$1",[claims.session_id]);
    await pool.query("delete from auth.sessions where id=$1",[claims.session_id]);
    await new Promise(r=>setTimeout(r,delay));
    stage = "valid expired-token refresh";
    await page.reload();
    await expect(page).toHaveURL(/\/dashboard$/);
    stage = "revoked expired-token redirect";
    await revokedPage.reload();
    await expect(revokedPage).toHaveURL(/\/login$/);
    await revokedContext.close();
  }
  stage = "demo isolation and mobile";
  await page.goto(origin+"/demo");
  await expect(page.locator("[data-workspace-ready=true]")).toBeVisible();
  await expect(page.getByText("Local workspace",{exact:true})).toBeVisible();
  const mobile = await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
  const mp = await mobile.newPage();
  await mp.goto(origin+"/login");
  await shot(mp,"09-mobile-login");
  await mp.goto(origin);
  await shot(mp,"10-mobile-landing");
  await expect(mp.getByRole("link",{name:"Sign in",exact:true})).toBeVisible();
  await expect(mp.getByRole("navigation",{name:"Product navigation"}).getByRole("link",{name:"Get started",exact:true})).toBeVisible();
  await shotB(mp,"03-landing-mobile");
  if (await mp.evaluate(()=>document.documentElement.scrollWidth > innerWidth)) throw new Error();
  await mobile.close();
  await context.close();
  console.log("Local browser authentication scenarios passed.");
} catch {
  console.error("Local browser authentication check failed at:", stage);
  if (diagnosticPage && !diagnosticPage.isClosed()) {
    const path = new URL(diagnosticPage.url()).pathname;
    const allowed = ["/", "/signup", "/login", "/verify-email", "/onboarding", "/dashboard", "/forgot-password", "/reset-password", "/auth/callback", "/auth/confirm"];
    console.error("Current route:", allowed.includes(path) ? path : "other");
    const known = ["Unable to register now.", "Authentication is temporarily unavailable.", "Check the highlighted fields."];
    const errorText = await diagnosticPage.locator(".form-error").allTextContents();
    console.error("Form error category:", known.findIndex(message => errorText.some(text => text.includes(message))));
  }
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  if (server) server.kill("SIGTERM");
  if (pool) {
    try {
      await pool.query("delete from public.organizations where created_by in (select id from auth.users where email=any($1::text[]))",[fixtureEmails]);
      await pool.query("delete from auth.users where email=any($1::text[])",[fixtureEmails]);
    } catch { console.error("Local fixture cleanup failed."); process.exitCode=1; }
    await pool.end();
  }
}
