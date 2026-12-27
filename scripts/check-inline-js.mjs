import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const htmlFiles = fs.readdirSync(root).filter(name => name.endsWith(".html"));
let failed = false;
const languageKey = "jinna-farms-language-v2";

for (const file of htmlFiles) {
  const source = fs.readFileSync(path.join(root, file), "utf8");
  const scripts = [...source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  let inlineIndex = 0;
  let pageFailed = false;
  if (!/<html\b[^>]*lang=["']en["']/i.test(source)) {
    failed = true;
    pageFailed = true;
    console.error(`FAIL ${file}: document must default to English (lang="en").`);
  }
  if (!source.includes(languageKey)) {
    failed = true;
    pageFailed = true;
    console.error(`FAIL ${file}: missing persistent site language preference key.`);
  }
  if (!source.includes("jinna-farms-theme") || !/themeToggle|jf-theme-toggle|theme-toggle/i.test(source)) {
    failed = true;
    pageFailed = true;
    console.error(`FAIL ${file}: missing persistent site theme toggle.`);
  }
  for (const match of scripts) {
    if (/\bsrc\s*=/.test(match[1])) continue;
    const code = match[2].trim();
    if (!code) continue;
    inlineIndex += 1;
    const tempFile = path.join(os.tmpdir(), `jinna-${path.basename(file)}-${inlineIndex}.js`);
    fs.writeFileSync(tempFile, code);
    const result = spawnSync(process.execPath, ["--check", tempFile], { encoding: "utf8" });
    fs.rmSync(tempFile, { force: true });
    if (result.status !== 0) {
      failed = true;
      pageFailed = true;
      console.error(`FAIL ${file} inline script ${inlineIndex}:`);
      console.error((result.stderr || result.stdout || "Unknown syntax error").trim());
    }
  }
  if (!pageFailed) console.log(`OK ${file} (English default + inline JavaScript)`);
}

const customerLogin = fs.readFileSync(path.join(root, "customer-login.html"), "utf8");
const referralSave = 'localStorage.setItem("jinna-pending-referral",referralCode)';
const referralSignupIndex = customerLogin.indexOf(referralSave);
const emailSignupIndex = customerLogin.indexOf('db.auth.signUp({email,password})');
if (referralSignupIndex < 0 || emailSignupIndex < 0 || referralSignupIndex > emailSignupIndex) {
  failed = true;
  console.error("FAIL customer-login.html: email signup must save the entered referral code before creating the account.");
}

const customerSignupNote = fs.readFileSync(path.join(root, "customer-login.html"), "utf8");
if (!customerSignupNote.includes('id="contactVerificationNote"')
    || !customerSignupNote.includes("not OTP-verified in Stage 1")
    || !customerSignupNote.includes("If a verification email is sent")) {
  failed = true;
  console.error("FAIL customer signup: email and unverified mobile contact limitations must be disclosed.");
}

const farmerRegister = fs.readFileSync(path.join(root, "farmer-register.html"), "utf8");
const farmerDashboard = fs.readFileSync(path.join(root, "farmer-products.html"), "utf8");
const customerHarvest = fs.readFileSync(path.join(root, "customer-harvest.html"), "utf8");
const adminPage = fs.readFileSync(path.join(root, "admin.html"), "utf8");
if (!farmerRegister.includes('id="pincode"') || !farmerRegister.includes('pincode: document.getElementById("pincode").value.trim()')
    || !farmerDashboard.includes('set_my_farm_pincode') || !customerHarvest.includes('String(f?.pincode||"")===pinNeedle')
    || !customerHarvest.includes("manualLocationFromFarmCluster") || !customerHarvest.includes("<=30?0:1")
    || !adminPage.includes('district, village, pincode, status')) {
  failed = true;
  console.error("FAIL farm PIN search: registration, farmer update, customer search or admin display is incomplete.");
}

const helpPage = fs.readFileSync(path.join(root, "help.html"), "utf8");
if (!helpPage.includes('from("help_videos")') || !helpPage.includes("youtube-nocookie.com/embed/")
    || !helpPage.includes('jf-language-change') || !adminPage.includes('id="helpVideosPanel"')
    || !adminPage.includes("extractYouTubeVideoId") || !adminPage.includes("loadHelpVideosAdmin")) {
  failed = true;
  console.error("FAIL help video library: admin management or bilingual public video display is incomplete.");
}

const deliveryPartnerPage = fs.readFileSync(path.join(root, "delivery-partner.html"), "utf8");
const trackingPage = fs.readFileSync(path.join(root, "track-booking.html"), "utf8");
if (!deliveryPartnerPage.includes("estimated_delivery_at") || !deliveryPartnerPage.includes("Save ETA")
    || !trackingPage.includes("job.estimated_delivery_at")
    || !deliveryPartnerPage.includes("Save Working Hours") || !deliveryPartnerPage.includes("availability.start_time")
    || !adminPage.includes("partner.availability?.start_time") || !adminPage.includes("partnerWithinWorkingHours(p,booking.delivery_date)")) {
  failed = true;
  console.error("FAIL delivery ETA: partner update or customer tracking display is incomplete.");
}

const otpWorkflowPattern = /\bid=["'][^"']*otp|\b(?:send|verify|confirm|generate)[A-Za-z_]*otp|\botp[_-]?(?:input|code|verify|send|confirm)/i;
for (const [file, source] of htmlFiles.map(name => [name, fs.readFileSync(path.join(root, name), "utf8")])) {
  if (otpWorkflowPattern.test(source)) {
    failed = true;
    console.error(`FAIL ${file}: OTP UI or workflow must remain deferred until Stage 3.`);
  }
}
if (!deliveryPartnerPage.includes('id="partnerRegisterForm"')
    || !deliveryPartnerPage.includes('id="companyRegisterForm"')
    || !deliveryPartnerPage.includes('signUp({email,password')
    || !deliveryPartnerPage.includes('signInWithPassword')
    || !deliveryPartnerPage.includes('finishPendingPortalApplication')
    || !deliveryPartnerPage.includes('status:"picked_up"')
    || !deliveryPartnerPage.includes('status:"delivered"')) {
  failed = true;
  console.error("FAIL Stage 1 delivery portal: partner/company registration, email login or manual no-OTP delivery workflow is incomplete.");
}

if (!farmerDashboard.includes('const redirectTo="https://salmankhan200166-code.github.io/Jinna-forms-tn/farmer-products.html";')
    || !farmerDashboard.includes("db.auth.resetPasswordForEmail(email,{redirectTo})")
    || !farmerDashboard.includes('onAuthStateChange')
    || !farmerDashboard.includes('event==="PASSWORD_RECOVERY"')) {
  failed = true;
  console.error("FAIL farmer password recovery: reset email must return to the deployed farmer login and show the new-password form.");
}

const cartPage = fs.readFileSync(path.join(root, "cart.html"), "utf8");
if (!cartPage.includes("basePrice*1.10") || !cartPage.includes("p.customer_price") || !cartPage.includes("Jinna Farms 10% included")) {
  failed = true;
  console.error("FAIL cart pricing: fallback customer price must include the 10% platform margin.");
}

const harvestPage = fs.readFileSync(path.join(root, "customer-harvest.html"), "utf8");
if (!harvestPage.includes('id="readyDateFilter"')
    || !harvestPage.includes("applyReadyDateFilter")
    || !harvestPage.includes("prebookingOpenDate")
    || !harvestPage.includes("d.setDate(d.getDate()-2)")
    || !harvestPage.includes("dateInput.min = harvestDate > today ? harvestDate : today")
    || !harvestPage.includes("Please inspect the goods at pickup / handover")) {
  failed = true;
  console.error("FAIL harvest pre-booking: ready-date filter, 2-day pre-booking window, past-date guard or customer inspection notice is incomplete.");
}

if (!farmerDashboard.includes(String.raw`!/^\d{4}-\d{2}-\d{2}$/.test(readyDate)`)) {
  failed = true;
  console.error("FAIL farmer product edits: ready date must use a valid YYYY-MM-DD pattern.");
}

const customerDashboard = fs.readFileSync(path.join(root, "customer-dashboard.html"), "utf8");
if (!customerLogin.includes('sessionStorage.setItem("jinna-new-device-login","1")')
    || !customerDashboard.includes('id="newDeviceAlert"')
    || !customerDashboard.includes('sessionStorage.getItem("jinna-new-device-login")')) {
  failed = true;
  console.error("FAIL customer sign-in security: new-device sign-in warning is incomplete.");
}

const serviceWorker = fs.readFileSync(path.join(root, "service-worker.js"), "utf8");
for (const file of htmlFiles) {
  if (!serviceWorker.includes('"./' + file + '"')) {
    failed = true;
    console.error("FAIL service-worker.js: " + file + " is missing from the offline app shell.");
  }
}

for (const [file, source] of htmlFiles.map(name => [name, fs.readFileSync(path.join(root, name), "utf8")])) {
  const tags = [...source.matchAll(/<(?:a|script|link|form|img|iframe)\b[^>]*>/gi)];
  for (const match of tags) {
    const attribute = match[0].match(/\b(?:href|src|action)\s*=\s*["']([^"']+)["']/i);
    if (!attribute) continue;
    const target = attribute[1].split(/[?#]/)[0].trim();
    if (!target || /^(?:https?:|mailto:|tel:|data:|blob:|javascript:|#|\/\/)/i.test(target)) continue;
    const resolved = path.resolve(root, path.dirname(file), target);
    if (!fs.existsSync(resolved)) {
      failed = true;
      console.error("FAIL " + file + ": local asset or page does not exist: " + target);
    }
  }
}

if (failed) process.exit(1);
console.log(`Validated inline JavaScript, English defaults, referral signup, local links and offline app shell across ${htmlFiles.length} HTML pages.`);
