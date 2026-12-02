#!/usr/bin/env node
/*
 * Tạo bản chụp dữ liệu Doanh nghiệp BHĐC + Tin tức từ API gốc vcc.gov.vn,
 * đóng gói vào app làm dữ liệu dự phòng khi không kết nối được máy chủ.
 *
 * Chạy (cần Node 18+, máy có truy cập được vcc.gov.vn):
 *     node scripts/update-vcc-snapshot.js
 * Kết quả: src/json/vccSnapshot.json
 *
 * Nên chạy lại trước mỗi lần build bản phát hành.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const OUTPUT = path.join(ROOT, "src/json/vccSnapshot.json");
const NEWS_COUNT = 30;

// Nạp src/api/vccService.js (ES module, không có import) để dùng lại đúng
// logic gọi API và làm sạch dữ liệu của app.
const loadService = () => {
  const src = fs
    .readFileSync(path.join(ROOT, "src/api/vccService.js"), "utf8")
    .replace(/^export /gm, "");
  const names = [...src.matchAll(/^const (\w+) =/gm)].map((m) => m[1]);
  // eslint-disable-next-line no-new-func
  return new Function(`${src}\nreturn {${names.join(", ")}};`)();
};
const service = loadService();

// --- Dự phòng khi API lỗi: đọc trang chi nhánh trên bhdc.vcc.gov.vn ---
// (vd: API VccaDNBHDCChinhanh của Oriflame luôn trả lỗi 500)
const toText = (html) =>
  service.cleanText(String(html).replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " "));

const fetchAgencyFromWeb = async (id) => {
  const res = await fetch(service.companyWebUrl(id, "chinhanh"));
  if (!res.ok) throw new Error("web HTTP " + res.status);
  const html = await res.text();
  const body = html.slice(html.indexOf('<div role="main"'), html.indexOf("<footer"));
  const items = [];
  for (const row of body.match(/<tr[\s\S]*?<\/tr>/gi) || []) {
    if (/<form|<select/i.test(row)) continue;
    const cells = [...row.matchAll(/<(td|th)([^>]*)>([\s\S]*?)<\/\1>/gi)];
    if (cells.length !== 3 || cells[0][1].toLowerCase() !== "td") continue;
    if (!/^\d+$/.test(toText(cells[0][3]))) continue;
    items.push({ ten: toText(cells[1][3]), option: toText(cells[2][3]) });
  }
  return items;
};

const today = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
};

(async () => {
  const snapshot = {
    date: today(),
    companies: [],
    details: {},
    hoso: {},
    agency: {},
    representatives: {},
    owners: {},
    news: [],
    newsDetails: {},
  };
  const warnings = [];

  snapshot.companies = await service.getListCompany();
  console.log(`Doanh nghiệp: ${snapshot.companies.length}`);
  for (const company of snapshot.companies) {
    const id = company.id;
    snapshot.details[id] = await service.getCompanyDetail(id);
    snapshot.hoso[id] = await service.getCompanyHoSo(id);
    try {
      snapshot.agency[id] = await service.getCompanyAgency(id);
    } catch (error) {
      snapshot.agency[id] = await fetchAgencyFromWeb(id);
      warnings.push(
        `${company.ten} / chi nhánh: API lỗi (${error.message}), lấy ${snapshot.agency[id].length} mục từ website`
      );
    }
    snapshot.representatives[id] = await service.getCompanyRepresentative(id);
    snapshot.owners[id] = await service.getCompanyOwner(id);
    process.stdout.write(".");
  }
  console.log();

  const newsList = (await service.getNewsList()).slice(0, NEWS_COUNT);
  for (const item of newsList) {
    const detail = await service.getNewsDetail(item.id);
    snapshot.newsDetails[item.id] = detail;
    snapshot.news.push(service.mergeNewsDetail(item, detail));
  }
  console.log(`Tin tức: ${snapshot.news.length}`);

  fs.writeFileSync(OUTPUT, JSON.stringify(snapshot));
  console.log(
    `Đã ghi ${path.relative(ROOT, OUTPUT)} (${(fs.statSync(OUTPUT).size / 1024).toFixed(0)} KB), ngày ${snapshot.date}`
  );
  warnings.forEach((w) => console.log("Lưu ý:", w));
})().catch((error) => {
  console.error("Lỗi tạo bản chụp:", error);
  process.exit(1);
});
