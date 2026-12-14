// Records the 10-minute demo (backend docs/SALES_DEMO.md §4) as a ~2-minute video,
// or with REC_CUT=short as a ~1-minute landing-page cut.
//
//   1. Backend + frontend running locally (frontend on :5177).
//   2. Seed a fresh demo org (each recording uses up its project):
//        cd ../Taper_BE_staging_2 && DEMO_PASSWORD=… PYTHONPATH=. python3 scripts/seed_demo.py --domain take5.demo.tapeoutops.com
//   3. REC_PW=… node scripts/record-demo/record.mjs <domain> <projectId> <outDir>
//   4. swiftc -O scripts/record-demo/encode.swift -o /tmp/encode && /tmp/encode <outDir>/frames public/product/demo.mp4
//
// Only the browser page is captured (Chrome DevTools screencast) — never the desktop.
// Captions and the cursor are overlays added for the video; the app itself is unmodified.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'

const [, , DOMAIN, PID, OUT] = process.argv
const PW = process.env.REC_PW
// REC_CUT=short → ~1-minute landing-page cut (sign-ins and form-filling are cut out);
// default "full" → the ~2-minute walkthrough.
const SHORT = process.env.REC_CUT === 'short'
const BASE = process.env.REC_BASE || 'http://localhost:5177'
const BE_DIR = process.env.REC_BE_DIR || path.resolve('../Taper_BE_staging_2')
if (!DOMAIN || !PID || !OUT || !PW) {
  console.error('usage: REC_PW=… node scripts/record-demo/record.mjs <domain> <projectId> <outDir>')
  process.exit(1)
}
const REPORT = path.join(BE_DIR, 'tests/fixtures/signoff_reports/calibre_drc_fail.txt')
const FRAMES = path.join(OUT, 'frames')
fs.rmSync(FRAMES, { recursive: true, force: true })
fs.mkdirSync(FRAMES, { recursive: true })

const W = 1280
const H = 800
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const ctx = await browser.newContext({ viewport: { width: W, height: H }, acceptDownloads: true })

// Overlays: caption bar, fake cursor, title cards. Re-installed on every full page load.
await ctx.addInitScript(() => {
  const ensure = () => {
    if (document.getElementById('__demo_cap')) return
    const st = document.createElement('style')
    st.textContent = `
      #__demo_cap{position:fixed;left:calc(50% + 128px);top:78px;transform:translateX(-50%);z-index:2147483646;
        max-width:900px;padding:14px 22px;border-radius:14px;background:rgba(9,12,16,.92);color:#f1f5f9;
        font:600 19px/1.35 Inter,system-ui,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.5);
        border:1px solid rgba(52,211,153,.45);text-align:center;transition:opacity .35s;opacity:0;pointer-events:none}
      #__demo_cap small{display:block;margin-top:4px;font-weight:500;font-size:14px;color:#94a3b8}
      #__demo_cur{position:fixed;z-index:2147483646;width:22px;height:22px;margin:-4px 0 0 -4px;pointer-events:none;
        transition:left .55s cubic-bezier(.2,.7,.2,1),top .55s cubic-bezier(.2,.7,.2,1);left:640px;top:420px}
      #__demo_cur svg{filter:drop-shadow(0 2px 4px rgba(0,0,0,.6))}
      .__demo_ring{position:fixed;z-index:2147483646;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;
        border:3px solid #34d399;pointer-events:none;animation:__demo_ping .5s ease-out forwards}
      @keyframes __demo_ping{from{transform:scale(.3);opacity:1}to{transform:scale(1.4);opacity:0}}
      #__demo_card{position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;
        justify-content:center;background:radial-gradient(circle at 50% 40%,#0f2a22 0%,#07090c 70%);color:#fff;
        font-family:Inter,system-ui,sans-serif;text-align:center;transition:opacity .5s;opacity:0;pointer-events:none}
      #__demo_card h1{font-size:54px;font-weight:800;margin:0 0 14px;letter-spacing:-.02em}
      #__demo_card h1 b{color:#34d399}
      #__demo_card p{font-size:22px;color:#cbd5e1;margin:0;max-width:820px;line-height:1.45}`
    document.documentElement.appendChild(st)
    const cap = document.createElement('div'); cap.id = '__demo_cap'; document.documentElement.appendChild(cap)
    const card = document.createElement('div'); card.id = '__demo_card'; document.documentElement.appendChild(card)
    const cur = document.createElement('div'); cur.id = '__demo_cur'
    cur.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24"><path d="M3 2l7.5 19 2.6-7.4L21 11z" fill="#fff" stroke="#0b0f14" stroke-width="1.6" stroke-linejoin="round"/></svg>'
    document.documentElement.appendChild(cur)
    const pos = window.__demoPos
    if (pos) { cur.style.left = pos[0] + 'px'; cur.style.top = pos[1] + 'px' }
  }
  window.__demo = {
    caption(text, sub) {
      ensure()
      const c = document.getElementById('__demo_cap')
      if (!text) { c.style.opacity = '0'; return }
      c.innerHTML = text + (sub ? `<small>${sub}</small>` : '')
      c.style.opacity = '1'
    },
    card(title, sub) {
      ensure()
      const c = document.getElementById('__demo_card')
      if (!title) { c.style.opacity = '0'; return }
      c.innerHTML = `<h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}`
      c.style.opacity = '1'
    },
    move(x, y) { ensure(); window.__demoPos = [x, y]; const c = document.getElementById('__demo_cur'); c.style.left = x + 'px'; c.style.top = y + 'px' },
    ring(x, y) { const r = document.createElement('div'); r.className = '__demo_ring'; r.style.left = x + 'px'; r.style.top = y + 'px'; document.documentElement.appendChild(r); setTimeout(() => r.remove(), 600) },
  }
  document.addEventListener('DOMContentLoaded', ensure)
})

const page = await ctx.newPage()
const cdp = await ctx.newCDPSession(page)
const index = []
let n = 0
let paused = false
let gap = false
let offset = 0
let lastTs = null
cdp.on('Page.screencastFrame', async (f) => {
  cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
  if (paused) return
  const ts = f.metadata.timestamp
  if (gap && lastTs !== null) offset += ts - lastTs - 0.04 // hard cut: drop the paused stretch
  gap = false
  lastTs = ts
  const name = `f${String(n++).padStart(6, '0')}.jpg`
  fs.writeFileSync(path.join(FRAMES, name), Buffer.from(f.data, 'base64'))
  index.push(`${(ts - offset).toFixed(4)} ${name}`)
})
// Cut a stretch out of the video (short cut only): nothing between cutStart() and cutEnd() is kept.
const cutStart = () => { if (SHORT) paused = true }
const cutEnd = async () => { if (SHORT) { await wait(350); paused = false; gap = true } }

const wait = (ms) => page.waitForTimeout(ms)
const caption = (t, sub) => page.evaluate(([a, b]) => window.__demo?.caption(a, b), [t, sub])
const card = (t, sub) => page.evaluate(([a, b]) => window.__demo?.card(a, b), [t, sub])

async function pointAt(locator) {
  await locator.scrollIntoViewIfNeeded()
  const b = await locator.boundingBox()
  const x = b.x + Math.min(b.width / 2, 60)
  const y = b.y + b.height / 2
  await page.evaluate(([a, c]) => window.__demo.move(a, c), [x, y])
  await wait(650)
  return [x, y]
}
async function click(locator) {
  const [x, y] = await pointAt(locator)
  await page.evaluate(([a, c]) => window.__demo.ring(a, c), [x, y])
  await locator.click()
}
async function type(locator, text) {
  await click(locator)
  await locator.pressSequentially(text, { delay: 28 })
}
async function scrollTo(locator, offset = 110) {
  await locator.evaluate((el, off) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - off, behavior: 'smooth' }), offset)
  await wait(900)
}

async function signIn(who, label) {
  cutStart()
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
  await ctx.clearCookies()
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
  if (!SHORT) await caption(`Signing in as ${label}`)
  const email = page.locator('input[type=email]').first()
  for (let attempt = 1; attempt <= 3; attempt++) {
    await email.waitFor()
    await wait(500) // let the login page finish its own start-up (it can re-render once)
    await email.fill('')
    await type(email, `${who}@${DOMAIN}`)
    await page.locator('input[type=password]').first().fill(PW) // never typed visibly
    if ((await email.inputValue()) !== `${who}@${DOMAIN}`) continue
    await click(page.getByRole('button', { name: 'Sign In', exact: true }))
    try {
      await page.waitForURL(/dashboard|projects/, { timeout: 15000 })
      break
    } catch (e) {
      if (attempt === 3) throw e
      await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
    }
  }
  await page.goto(`${BASE}/projects/${PID}`)
  await page.getByText('Tapeout Readiness', { exact: true }).click()
  await page.getByText('Signoff gates').first().waitFor()
  await wait(800)
  await cutEnd()
}

const gateCard = () => page.locator('div').filter({ has: page.getByRole('heading', { name: 'DRC', exact: true }) })
  .filter({ hasText: 'Upload report' }).last()

async function addWaiver(title, rule, description, days) {
  const sec = page.getByTestId('readiness-waivers')
  await scrollTo(sec)
  await click(sec.getByRole('button', { name: 'Add waiver' }))
  await type(sec.getByPlaceholder('Title'), title)
  await type(sec.getByPlaceholder('Rule ID (optional)'), rule)
  await type(sec.getByPlaceholder('Description (optional)'), description)
  const d = new Date(Date.now() + days * 86400e3).toISOString().slice(0, 10)
  await sec.locator('input[type=date]').fill(d)
  await click(sec.getByRole('button', { name: 'Create waiver' }))
  await wait(1200)
}

function waiverRow(title) {
  return page.getByTestId('readiness-waivers').locator('li').filter({ hasText: title })
}

// ------------------------------------------------------------------ the demo
let step = "start"
try {
await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
await card('Tape-out is tomorrow.<br>One waiver <b>expired yesterday.</b>', 'Would your spreadsheet catch it?')
await wait(700) // card fully faded in before capture starts
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: W, maxHeight: H, everyNthFrame: 1 })
await wait(SHORT ? 3800 : 4200)
await card('TapeOut<b>Ops</b>', SHORT
  ? 'Sign-off gates, waivers and evidence — in one place you can prove.<br>1 minute, on sample data.'
  : 'Sign-off gates, waivers and evidence — in one place you can prove.<br>A 2-minute walkthrough on sample data.')
await wait(SHORT ? 2600 : 3400)
await card('')
await wait(500)

step = '1.'
// 1. Upload a failing Calibre report
await signIn('priya', 'Priya Raman <small>DRC / LVS engineer</small>')
await scrollTo(page.getByText('Signoff gates').first(), 90)
await caption('Every sign-off check is a gate', 'DRC, LVS, timing (STA), IR/EM, DFT, packaging, foundry — each with its evidence and owner')
await wait(SHORT ? 3800 : 4500)
await caption(SHORT ? 'Priya, the DRC engineer, attaches the Calibre DRC summary' : 'Priya uploads a Calibre DRC summary', 'TapeOutOps reads the verdict from the report itself')
const drc = gateCard()
const chooser = page.waitForEvent('filechooser')
await click(drc.getByText('Upload report'))
await (await chooser).setFiles(REPORT)
await page.waitForFunction(() => document.body.innerText.includes('16 DRC violation'), null, { timeout: 15000 })
await wait(600)
await scrollTo(drc, 160)
await caption('The DRC gate turns red: 16 violations across 3 rules', 'Rule names and counts parsed from the Calibre summary — nobody typed "fail"')
await pointAt(drc.getByText('M2.S.2').first())
await wait(SHORT ? 3800 : 4500)

step = '2.'
// 2. Raise waivers (full cut only)
if (!SHORT) {
await caption('She requests waivers for two rules', 'Each with a reason and an expiry date')
await addWaiver('M1 spacing near IO ring', 'M1.S.1', 'Foundry-accepted for MPW; re-check for production', 60)
await addWaiver('M2 spacing in analog block', 'M2.S.2', 'Matched-pair spacing, simulated and accepted', 60)
await scrollTo(page.getByTestId('readiness-waivers'))
await caption('Engineers can request waivers — but there is no Approve button for them', 'Only a Sign-off Authority decides')
await wait(4000)
}

step = '3.'
// 3. Separation of duties
await signIn('meera', 'Meera Iyer <small>Tapeout manager · Sign-off Authority</small>')
if (SHORT) {
  cutStart()
  await addWaiver('Antenna ratio on test pads', 'ANT.1', 'Test structures only', 30)
  await scrollTo(waiverRow('Antenna ratio on test pads'), 300)
  await cutEnd()
  await caption('Meera, a Sign-off Authority, raises a waiver — and tries to approve it herself')
  await wait(1500)
} else {
  await caption('Meera can approve waivers…')
  await addWaiver('Antenna ratio on test pads', 'ANT.1', 'Test structures only', 30)
  await caption('…so she raises one and tries to approve it herself')
}
await click(waiverRow('Antenna ratio on test pads').getByRole('button', { name: 'Approve' }))
await page.getByTestId('readiness-toast').waitFor({ timeout: 8000 })
await pointAt(page.getByTestId('readiness-toast'))
await caption('Blocked. Nobody approves their own work.', 'Separation of duties is enforced by the server, for every role')
await wait(SHORT ? 3800 : 4500)

if (!SHORT) {
await signIn('arjun', 'Arjun Mehta <small>Reviewer · Sign-off Authority</small>')
await scrollTo(page.getByTestId('readiness-waivers'))
await caption('Arjun reviews Priya\'s waivers and approves them')
await click(waiverRow('M1 spacing near IO ring').getByRole('button', { name: 'Approve' }))
await wait(1500)
await click(waiverRow('M2 spacing in analog block').getByRole('button', { name: 'Approve' }))
await wait(1800)
}

step = '4.'
// 4. Expired waiver keeps the gate red
cutStart()
await page.reload()
await page.getByText('Tapeout Readiness', { exact: true }).click()
await page.getByText('Signoff gates').first().waitFor()
await wait(1000)
await scrollTo(drc, 160)
await cutEnd()
if (SHORT) await caption('DEN.M3.1 had an approved waiver — it expired yesterday', 'So it no longer covers anything, and the DRC gate stays red')
else await caption('Two rules are now waived — but the gate is still red', 'DEN.M3.1 had a waiver too. It expired yesterday, so it no longer covers anything')
await pointAt(drc.getByText('DEN.M3.1').first())
await wait(SHORT ? 4200 : 5000)
await scrollTo(page.getByText(/approved waiver\(s\) expired/).first(), 420)
await caption('Readiness lists exactly what blocks tape-out', 'Including the expired waiver — submission stays blocked until it\'s renewed or fixed')
await pointAt(page.getByText(/approved waiver\(s\) expired/).first())
await wait(SHORT ? 4200 : 5000)

step = '5.'
// 5. Evidence integrity
await scrollTo(drc, 160)
await caption('Every uploaded report is stored with its SHA-256 checksum', 'Recorded at upload — and checked again on every download')
await pointAt(drc.getByRole('button', { name: /drc_fail|calibre|summary/i }).first())
await wait(SHORT ? 3000 : 3500)
execFileSync('python3', ['scripts/demo_tamper.py', 'latest'], { cwd: BE_DIR, env: { ...process.env, PYTHONPATH: '.' }, stdio: 'ignore' })
await caption('If a stored report is ever changed — by anyone…', 'For this demo we edit the stored file directly')
await wait(SHORT ? 2600 : 3000)
await click(drc.getByRole('button', { name: /drc_fail|calibre|summary/i }).first())
await page.waitForFunction(() => document.body.innerText.includes('recorded SHA-256'), null, { timeout: 10000 })
await scrollTo(page.getByText(/recorded SHA-256/).first(), 220)
await pointAt(page.getByText(/recorded SHA-256/).first())
await caption('…TapeOutOps refuses it: the file no longer matches its checksum', 'The failed check is written to the audit log')
await wait(SHORT ? 4200 : 5000)

step = '6.'
// 6. Audit trail (full cut only)
if (!SHORT) {
await signIn('owner', 'Ravi Kumar <small>Organization owner</small>')
await page.goto(`${BASE}/activity`)
await page.getByText('Verify integrity').first().waitFor()
await wait(800)
await caption('Every step above is in the audit trail', 'Who, when, before → after, and why')
await wait(3500)
await click(page.getByRole('button', { name: /Verify integrity/ }))
await page.getByText(/Intact|Broken|TAMPERED/i).first().waitFor({ timeout: 10000 })
await caption('The log is hash-chained, so edits to history are detectable', 'Verify integrity recomputes the whole chain')
await wait(5000)
}

step = "end"
// End card
await caption('')
await card('Know you\'re ready. <b>Prove</b> you\'re ready.', 'Keep Jira for the work. TapeOutOps connects the evidence, approvals and readiness decisions.<br><br>tapeoutops.com')
await wait(SHORT ? 4500 : 5000)

} catch (e) {
  await page.screenshot({ path: path.join(OUT, 'failure.png') }).catch(() => {})
  console.error(`FAILED at step "${step}" (${page.url()}): ${e.message.split('\n')[0]}`)
  await browser.close()
  process.exit(1)
}
await cdp.send('Page.stopScreencast')
await wait(300)
if (index.length) index.push(`${(Date.now() / 1000 - offset).toFixed(4)} ${index[index.length - 1].split(' ')[1]}`)
fs.writeFileSync(path.join(FRAMES, 'frames.txt'), index.join('\n') + '\n')
console.log(`recorded ${index.length} frames → ${FRAMES}`)
await browser.close()
