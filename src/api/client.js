// Lớp dữ liệu cho các màn Doanh nghiệp BHĐC và Tin tức.
//
// Thứ tự lấy dữ liệu:
//   1. Gọi API gốc vcc.gov.vn (./vccService.js). Thành công -> lưu lại trên máy.
//   2. Lỗi mạng / máy chủ lỗi -> dùng dữ liệu tải thành công gần nhất trên máy.
//   3. Chưa từng tải được -> dùng bản chụp đóng gói trong app
//      (src/json/vccSnapshot.json, tạo bằng `node scripts/update-vcc-snapshot.js`).
// API gốc không truy cập được từ một số mạng ngoài Việt Nam, nên bước 2, 3
// giúp app vẫn có nội dung (kể cả khi Apple duyệt app).
//
// Kết quả lấy từ bước 2, 3 có thuộc tính `offlineDate` (dd/mm/yyyy) để màn hình
// hiện ghi chú "dữ liệu lưu ngày ...". Dùng getOfflineDate(result) để đọc.

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as service from "./vccService";
import SNAPSHOT from "../json/vccSnapshot.json";

export {
  VCC_COMPLAINT_URL,
  BHDC_WEB_URL,
  companyWebUrl,
} from "./vccService";

const CACHE_PREFIX = "vccCache:";
const NEWS_DETAIL_INDEX_KEY = CACHE_PREFIX + "newsDetailIndex";
const MAX_CACHED_NEWS_DETAILS = 60;
export const NEWS_PAGE_SIZE = 15;

const pad = (n) => (n < 10 ? "0" + n : "" + n);
const formatTimestamp = (ms) => {
  const d = new Date(ms);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};

// Gắn ngày lưu vào kết quả (không ảnh hưởng khi sao chép/JSON)
const markOffline = (value, offlineDate) => {
  if (value && typeof value === "object") {
    Object.defineProperty(value, "offlineDate", {
      value: offlineDate,
      enumerable: false,
      configurable: true,
    });
  }
  return value;
};

export const getOfflineDate = (value) =>
  (value && typeof value === "object" && value.offlineDate) || null;

const readCache = async (key) => {
  try {
    const raw = await AsyncStorage.getItem(CACHE_PREFIX + key);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
};

const writeCache = (key, data) =>
  AsyncStorage.setItem(
    CACHE_PREFIX + key,
    JSON.stringify({ savedAt: Date.now(), data })
  ).catch((e) => console.log("writeCache error", key, e));

// Dữ liệu dự phòng: bản lưu trên máy, sau đó tới bản chụp trong app
const offlineValue = async (key, snapshotValue) => {
  const cached = await readCache(key);
  if (cached && cached.data != null) {
    return markOffline(cached.data, formatTimestamp(cached.savedAt));
  }
  if (snapshotValue != null) {
    return markOffline(JSON.parse(JSON.stringify(snapshotValue)), SNAPSHOT.date);
  }
  return null;
};

const withFallback = async (key, loader, snapshotValue) => {
  try {
    const data = await loader();
    writeCache(key, data);
    return data;
  } catch (error) {
    console.log("API lỗi, dùng dữ liệu dự phòng:", key, error && error.message);
    const fallback = await offlineValue(key, snapshotValue);
    if (fallback != null) return fallback;
    throw error;
  }
};

const snap = (group, id) => (SNAPSHOT[group] ? SNAPSHOT[group][id] : undefined);

// ---------------- Doanh nghiệp ----------------

export const getListCompany = () =>
  withFallback("companyList", service.getListCompany, SNAPSHOT.companies);

export const getCompanyDetail = (id) =>
  withFallback("companyDetail:" + id, () => service.getCompanyDetail(id), snap("details", id));

export const getCompanyHoSo = (id) =>
  withFallback("hoso:" + id, () => service.getCompanyHoSo(id), snap("hoso", id));

export const getCompanyAgency = (id) =>
  withFallback("agency:" + id, () => service.getCompanyAgency(id), snap("agency", id));

export const getCompanyRepresentative = (id) =>
  withFallback(
    "representative:" + id,
    () => service.getCompanyRepresentative(id),
    snap("representatives", id)
  );

export const getCompanyOwner = (id) =>
  withFallback("owner:" + id, () => service.getCompanyOwner(id), snap("owners", id));

// ---------------- Tin tức ----------------

let newsList = null; // danh sách đang dùng (có thể là dữ liệu dự phòng)
const newsDetailMemory = new Map();

const rememberNewsDetail = async (id, detail) => {
  newsDetailMemory.set(id, detail);
  try {
    const index = JSON.parse((await AsyncStorage.getItem(NEWS_DETAIL_INDEX_KEY)) || "[]").filter(
      (x) => x !== id
    );
    index.push(id);
    const removed = index.splice(0, Math.max(0, index.length - MAX_CACHED_NEWS_DETAILS));
    await AsyncStorage.multiSet([
      [NEWS_DETAIL_INDEX_KEY, JSON.stringify(index)],
      [CACHE_PREFIX + "newsDetail:" + id, JSON.stringify({ savedAt: Date.now(), data: detail })],
    ]);
    if (removed.length) {
      await AsyncStorage.multiRemove(removed.map((x) => CACHE_PREFIX + "newsDetail:" + x));
    }
  } catch (e) {
    console.log("rememberNewsDetail error", e);
  }
};

// Chi tiết tin chỉ lấy từ bộ nhớ/dự phòng, không gọi mạng
const offlineNewsDetail = async (id) => {
  if (newsDetailMemory.has(id)) return newsDetailMemory.get(id);
  return offlineValue("newsDetail:" + id, snap("newsDetails", id));
};

export const getNewsDetail = async (id) => {
  if (newsDetailMemory.has(id)) return newsDetailMemory.get(id);
  try {
    const detail = await service.getNewsDetail(id);
    rememberNewsDetail(id, detail);
    return detail;
  } catch (error) {
    const fallback = await offlineNewsDetail(id);
    if (fallback) return fallback;
    throw error;
  }
};

const runLimited = async (items, limit, worker) => {
  const results = new Array(items.length);
  let next = 0;
  const run = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await worker(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
};

// API trả toàn bộ tin trong một lần gọi nên chia trang phía app.
// Khi trực tuyến, mỗi trang lấy thêm chi tiết từng tin để có ngày đăng và tóm
// tắt giống web. Khi đang dùng dữ liệu dự phòng thì không gọi mạng thêm.
export const fetchNewsPage = async (page = 1, { refresh = false } = {}) => {
  if (!newsList || refresh || page === 1) {
    newsList = await withFallback("newsList", service.getNewsList, SNAPSHOT.news);
  }
  const offlineDate = getOfflineDate(newsList);
  const start = (page - 1) * NEWS_PAGE_SIZE;
  const pageItems = newsList.slice(start, start + NEWS_PAGE_SIZE);
  const items = await runLimited(pageItems, 5, async (item) => {
    try {
      const detail = offlineDate ? await offlineNewsDetail(item.id) : await getNewsDetail(item.id);
      return detail ? service.mergeNewsDetail(item, detail) : item;
    } catch (e) {
      return item;
    }
  });
  return {
    items,
    page,
    hasMore: start + NEWS_PAGE_SIZE < newsList.length,
    offlineDate,
  };
};
