// Gọi trực tiếp web service gốc của Ủy ban Cạnh tranh Quốc gia:
//   https://vcc.gov.vn/VccaService.asmx/<Method>?sId=<id>
// Mỗi method trả XML dạng <string>{...},{...}</string>, bên trong là JSON.
// (Trước đây app đi qua proxy emlm.top, nay không dùng nữa.)
//
// Dữ liệu trả về giữ nguyên tên trường của API (ten, diachi, category_name...)
// vì các màn hình đang dùng trực tiếp; chỉ làm sạch chuỗi và đổi link sang https.
//
// File này KHÔNG import thư viện React Native để script
// scripts/update-vcc-snapshot.js dùng lại được trong Node.
// Màn hình dùng ./client.js (có thêm bộ nhớ đệm và dữ liệu dự phòng).

export const VCC_SERVICE_URL = "https://vcc.gov.vn/VccaService.asmx";
export const BHDC_WEB_URL = "https://bhdc.vcc.gov.vn";
export const VCC_COMPLAINT_URL =
  "https://vcc.gov.vn/?page=khieunaingay&do=khieunaitt&category_id=02cbd863-e479-4463-94ee-a26ea0eefbc7";
// Chuyên mục tin "Bán hàng đa cấp" (trùng mục Tin tức trên bhdc.vcc.gov.vn)
export const BHDC_NEWS_CATEGORY_ID = "fc296b89-976b-43d5-9a3d-00bf70b19567";

export const companyWebUrl = (id, page = "detail") =>
  `${BHDC_WEB_URL}/?page=doanhnghiepdacap&do=${page}&id=${id}`;

// Mạng bị chặn thường treo tới khi hết giờ, nên để ngắn để chuyển sang dự phòng
const REQUEST_TIMEOUT = 15000;

const NAMED_ENTITIES = {
  nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'",
  frasl: "/", ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’",
  ldquo: "“", rdquo: "”", hellip: "…",
};

// Giải mã một lớp HTML entity
export const decodeEntities = (text = "") =>
  String(text)
    .replace(/&amp;fras(?![a-z])/g, "/")
    .replace(/&fras(?![a-z])/g, "/")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&([a-zA-Z]+);/g, (match, name) =>
      NAMED_ENTITIES[name] !== undefined ? NAMED_ENTITIES[name] : match
    );

// Chuỗi hiển thị: bỏ entity, "⁄" -> "/", thừa khoảng trắng, "/" thừa ở cuối
export const cleanText = (value) =>
  decodeEntities(value == null ? "" : value)
    .replace(/⁄/g, "/")
    .replace(/\s+/g, " ")
    .replace(/\s*\/$/, "")
    .trim();

// Ảnh, tệp trên vcc.gov.vn đều chạy được qua https (iOS chặn http)
export const secureUrl = (url) => {
  const value = decodeEntities(url == null ? "" : url).trim();
  if (!value) return "";
  if (value.startsWith("/")) return "https://vcc.gov.vn" + value;
  return value.replace(/^http:\/\/(www\.)?vcc\.gov\.vn/i, "https://vcc.gov.vn");
};

const URL_FIELDS = ["logo", "files", "files_url"];

// Làm sạch mọi trường chuỗi của một bản ghi (giữ nguyên trường content)
const cleanRecord = (record) => {
  if (!record || typeof record !== "object") return record;
  const out = {};
  Object.keys(record).forEach((key) => {
    const value = record[key];
    if (Array.isArray(value)) out[key] = value.map(cleanRecord);
    else if (typeof value !== "string") out[key] = value;
    else if (URL_FIELDS.includes(key)) out[key] = secureUrl(value);
    else if (key === "content") out[key] = value;
    else out[key] = cleanText(value);
  });
  return out;
};

// "2026-10-29T09:49:05" -> "29/10/2026"
export const formatDate = (value) => {
  const m = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : cleanText(value);
};

export const parseServiceXml = (xml) => {
  const match = String(xml).match(/<string\b[^>]*>([\s\S]*?)<\/string>/i);
  if (!match) {
    // Một số method trả <string /> khi không có dữ liệu
    if (/<string\b[^>]*\/>/i.test(xml)) return [];
    throw new Error("Dữ liệu trả về không đúng định dạng");
  }
  let inner = match[1].trim();
  if (!inner) return [];
  if (!inner.startsWith("[")) inner = `[${inner}]`;
  try {
    return JSON.parse(inner);
  } catch (error) {
    // Service gốc đôi khi trả JSON thừa dấu phẩy cuối mảng: "...},]"
    return JSON.parse(inner.replace(/,(\s*[\]}])/g, "$1"));
  }
};

export const callService = async (method, sId = 0) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
  try {
    const response = await fetch(
      `${VCC_SERVICE_URL}/${method}?sId=${encodeURIComponent(sId)}`,
      { signal: controller.signal }
    );
    if (!response.ok) throw new Error("Máy chủ trả về lỗi " + response.status);
    return parseServiceXml(await response.text());
  } catch (error) {
    if (error && error.name === "AbortError") {
      throw new Error("Hết thời gian chờ kết nối tới máy chủ");
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
};

const callList = async (method, sId) => (await callService(method, sId)).map(cleanRecord);

// ---------------- Doanh nghiệp bán hàng đa cấp ----------------

export const getListCompany = () => callList("VccaListDNBHDC");

export const getCompanyDetail = async (id) => {
  const [detail] = await callList("VccaDNBHDCDetail", id);
  if (!detail) throw new Error("Không tìm thấy doanh nghiệp");
  return detail;
};

// Hồ sơ cập nhật: gom theo nhóm (category_name), giữ thứ tự xuất hiện của nhóm
export const getCompanyHoSo = async (id) => {
  const list = await callList("VccaDNBHDCHoso", id);
  const order = [];
  list.forEach((item) => {
    if (!order.includes(item.category_name)) order.push(item.category_name);
  });
  return order.flatMap((group) => list.filter((item) => item.category_name === group));
};

export const getCompanyAgency = (id) => callList("VccaDNBHDCChinhanh", id);

export const getCompanyRepresentative = (id) => callList("VccaDNBHDCNguoidaidien", id);

// Chủ sở hữu: cá nhân trước, pháp nhân sau (giống trên website)
export const getCompanyOwner = async (id) => {
  const list = await callList("VccaDNBHDCChusohuu", id);
  return [
    ...list.filter((item) => item.loai === "canhan"),
    ...list.filter((item) => item.loai !== "canhan"),
  ];
};

// ---------------- Tin tức bán hàng đa cấp ----------------

// Danh sách tin BHĐC. VccaListTin1 trả 1000 tin mới nhất của mọi chuyên mục,
// nên tin bán hàng đa cấp chỉ có từ khoảng 08/2020 trở lại đây.
// Danh sách chỉ có ngày tạo (create); ngày đăng chính xác nằm trong chi tiết.
export const getNewsList = async () => {
  const list = await callService("VccaListTin1");
  return list
    .filter((item) => item.category_id === BHDC_NEWS_CATEGORY_ID)
    .sort((a, b) => String(b.create).localeCompare(String(a.create)))
    .map(cleanRecord)
    .map((item) => ({ ...item, date: formatDate(item.create), summary: "" }));
};

// Chi tiết tin. Nội dung gốc bị mã hóa HTML một lần
// ("&lt;p&gt;Ng&amp;agrave;y...") nên giải mã thành HTML để hiển thị.
export const getNewsDetail = async (id) => {
  const [raw] = await callService("VccaTin", id);
  if (!raw) throw new Error("Không tìm thấy bài viết");
  const detail = cleanRecord(raw);
  const content = decodeEntities(raw.content || "").replace(
    /(src|href)="([^"]+)"/gi,
    (_, attr, url) => `${attr}="${secureUrl(url)}"`
  );
  return {
    ...detail,
    content,
    category: detail.category_id,
    date: formatDate(raw.date || raw.create),
  };
};

// Gộp ngày đăng, tóm tắt từ chi tiết vào một tin trong danh sách
export const mergeNewsDetail = (item, detail) => ({
  ...item,
  date: (detail && detail.date) || item.date,
  summary: detail && detail.summary && detail.summary !== item.title ? detail.summary : "",
});
