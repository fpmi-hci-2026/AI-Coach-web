// Рендер HTML-отчёта ЛР9 в PDF через Chromium (Playwright).
// Запуск из AI-Coach-web/e2e:
//   node scripts/render-report.mjs ../AI-Coach.wiki/lr9/report-lr9.html ../AI-Coach.wiki/lr9/report-lr9.pdf
import { chromium } from "@playwright/test";
import path from "node:path";
import { pathToFileURL } from "node:url";

const [, , htmlArg, pdfArg] = process.argv;

if (!htmlArg || !pdfArg) {
  console.error("Usage: node scripts/render-report.mjs <input.html> <output.pdf>");
  process.exit(1);
}

const htmlPath = path.resolve(htmlArg);
const pdfPath = path.resolve(pdfArg);

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(pathToFileURL(htmlPath).href, { waitUntil: "load" });
await page.evaluate(async () => {
  await document.fonts.ready;
});
await page.emulateMedia({ media: "print" });
await page.pdf({
  path: pdfPath,
  format: "A4",
  printBackground: true,
  preferCSSPageSize: true,
});
await browser.close();
console.log(`PDF written: ${pdfPath}`);
