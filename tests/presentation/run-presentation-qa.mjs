import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import puppeteer from "puppeteer";

const baseUrl = process.env.PRESENTATION_BASE_URL ?? "http://localhost:3100";
const root = resolve(import.meta.dirname, "..", "..");
const output = resolve(root, "qa-reports", "presentation");
mkdirSync(output, { recursive: true });

const browser = await puppeteer.launch({ headless: true });
const page = await browser.newPage();
const failures = [];
const browserErrors = [];

page.on("console", (message) => {
  if (message.type() === "error") browserErrors.push(`console: ${message.text()}`);
});
page.on("pageerror", (error) => browserErrors.push(`page: ${error.message}`));

function check(condition, message) {
  if (!condition) failures.push(message);
}

async function open(path, viewport = { width: 1440, height: 1000 }) {
  await page.setViewport(viewport);
  await page.goto(`${baseUrl}${path}`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("body");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 2,
  );
  check(!overflow, `${path} has horizontal overflow at ${viewport.width}px`);
}

async function text() {
  return page.$eval("body", (element) => element.innerText);
}

async function clickText(label) {
  const clicked = await page.evaluate((wanted) => {
    const element = [...document.querySelectorAll("button, a")].find(
      (candidate) =>
        candidate.textContent?.trim().includes(wanted) &&
        candidate instanceof HTMLElement &&
        candidate.offsetParent !== null,
    );
    if (!(element instanceof HTMLElement)) return false;
    element.click();
    return true;
  }, label);
  check(clicked, `Could not click: ${label}`);
}

async function chooseFirstOptions() {
  await page.evaluate(() => {
    for (const select of document.querySelectorAll("select")) {
      if (select.options.length < 2) continue;
      select.value = select.options[1].value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
  });
  await new Promise((resolveWait) => setTimeout(resolveWait, 80));
}

async function setField(name, value) {
  const selector = `[name="${name}"]`;
  await page.waitForSelector(selector);
  await page.$eval(
    selector,
    (input, nextValue) => {
      const prototype =
        input instanceof HTMLTextAreaElement
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
      setter?.call(input, nextValue);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    },
    value,
  );
}

try {
  await open("/");
  check(
    (await text()).includes("مزادات السيارات تبدأ هنا"),
    "Home hero copy is missing",
  );
  await page.screenshot({ path: resolve(output, "desktop-home.png"), fullPage: true });

  await open("/", { width: 390, height: 844 });
  await page.screenshot({ path: resolve(output, "mobile-home.png"), fullPage: true });
  await open("/", { width: 820, height: 1180 });

  await open("/login");
  await page.type("#email", "demo@mazadtar.sa");
  await page.type("#password", "Mazad@2026");
  await page.click("button[type='submit']");
  await page.waitForFunction(() => location.pathname === "/dashboard");
  check((await text()).includes("مرحبًا أبو سلطان"), "Presentation login did not reach dashboard");

  await open("/wallet", { width: 390, height: 844 });
  check((await text()).includes("2,500"), "Wallet balance is not 2,500 SAR");
  await clickText("إيداع");
  await page.waitForFunction(() => document.body.innerText.includes("سيتم تفعيل العمليات المالية"));

  await open("/auctions?status=upcoming");
  const upcomingText = await text();
  check(upcomingText.includes("مزادات قادمة"), "Upcoming auction wording is missing");
  check(!upcomingText.includes("تفتح قريب"), "Old upcoming auction wording is visible");

  await open("/auctions?status=live");
  const auctionHref = await page.$$eval("a[href^='/auctions/demo-auction-']", (anchors) =>
    anchors[0]?.getAttribute("href"),
  );
  check(Boolean(auctionHref), "No live auction route was found");
  if (auctionHref) {
    await open(auctionHref);
    const roomText = await text();
    check(!roomText.includes("معاينة"), "Auction room exposes presentation wording");
    await clickText("زايد الآن");
    await page.waitForSelector("#demo-bid-amount");
    const terms = await page.$("input[type='checkbox']");
    if (terms) await terms.click();
    await clickText("تأكيد المزايدة");
    await page.waitForFunction(() => document.body.innerText.includes("تم تسجيل مزايدتك"));
    check((await text()).includes("مزايدتك"), "Bid history did not update");
  }

  await open("/favorites");
  await page.waitForFunction(() =>
    document.body.innerText.includes("تويوتا") ||
    document.body.innerText.includes("قائمة المتابعة فاضية"),
  );
  check((await text()).includes("تويوتا"), "Favorites were not pre-populated");
  await open("/compare", { width: 820, height: 1180 });
  await page.waitForFunction(() =>
    document.body.innerText.includes("المزايدة الحالية") ||
    document.body.innerText.includes("اختر سيارتين للمقارنة"),
  );
  check((await text()).includes("المزايدة الحالية"), "Comparison was not pre-populated");

  await open("/dashboard/vehicles/new");
  await chooseFirstOptions();
  await setField("model", "كامري");
  await setField("trim", "Grande");
  await setField("vin", "JTDKN3DU0A0123456");
  await setField("plate_number", "أ ب ج 1234");
  await setField("odometer_value", "24500");
  await clickText("التالي");
  await page.waitForFunction(() => document.body.innerText.includes("المواصفات الفنية") && document.querySelectorAll("select").length > 0);

  await chooseFirstOptions();
  await setField("engine_size", "2.5");
  await setField("engine_power_hp", "204");
  await clickText("التالي");
  await page.waitForFunction(() => document.body.innerText.includes("حالة المركبة") && document.querySelectorAll("select").length > 0);

  await chooseFirstOptions();
  await setField("registration_expiry", "2027-12-31");
  await clickText("التالي");
  await page.waitForSelector("[name='description_ar']");
  await setField("description_ar", "سيارة بحالة ممتازة وصيانتها منتظمة وجاهزة للفحص والمزايدة.");
  await clickText("التالي");

  await page.waitForSelector("input[type='file'][multiple]");
  const imageInput = await page.$("input[type='file'][multiple]");
  await imageInput.uploadFile(
    resolve(root, "public", "brand", "icon-192.png"),
    resolve(root, "public", "brand", "icon-512.png"),
    resolve(root, "public", "brand", "mazad-tar-icon.png"),
  );
  await page.waitForFunction(() => {
    const input = document.querySelector("input[type='file'][multiple]");
    return (input?.parentElement?.querySelectorAll("ul li").length ?? 0) >= 3;
  });
  await clickText("التالي");

  await page.waitForFunction(() => document.querySelectorAll("input[type='file']").length >= 3);
  const documentInputs = await page.$$("input[type='file']");
  for (const input of documentInputs.slice(0, 3)) {
    await input.uploadFile(resolve(root, "public", "brand", "icon-192.png"));
  }
  await page.waitForFunction(() => document.body.innerText.includes("1 ملف"));
  await clickText("إرسال للمراجعة");
  await page.waitForFunction(() => document.body.innerText.includes("تم استلام طلبك بنجاح"));
  await page.screenshot({ path: resolve(output, "sell-car-success.png"), fullPage: true });

  await open("/register");
  check((await text()).includes("المرحلة التجريبية"), "Registration availability message is missing");
} catch (error) {
  failures.push(error instanceof Error ? error.stack ?? error.message : String(error));
} finally {
  await browser.close();
}

const report = {
  baseUrl,
  passed: failures.length === 0 && browserErrors.length === 0,
  failures,
  browserErrors,
  checkedAt: new Date().toISOString(),
};
writeFileSync(resolve(output, "report.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (!report.passed) process.exitCode = 1;
