# Hướng dẫn build và đưa bản iOS lên App Store (EAS, chạy được trên Windows)

App dùng Expo nên build iOS trên cloud của Expo (EAS), không cần máy Mac.

- Version: `1.0.4` (bản đang phát hành: 1.0.3). Build number do EAS tự tăng (`appVersionSource: remote`, `autoIncrement`).
- Bundle id: `com.org.emlmplus`, Apple Team ID: `B8T4TRWH8J` (đã khai báo trong `app.json`).
- EAS project id: `07be9449-8119-456a-877c-40cbb327e764`.

## 0. Trước khi build

1. Gửi khách hàng duyệt nội dung Hỏi & đáp (xem `HoiDap-can-duyet.md`).
2. Cập nhật bản chụp dữ liệu dự phòng (doanh nghiệp + tin tức) cho mới nhất:

   ```
   node scripts/update-vcc-snapshot.js
   ```

## 1. Đăng nhập

Đăng nhập Expo bằng **tài khoản sở hữu project** trên (tài khoản `huy14071999` hiện không có quyền với project này):

```
eas login
eas whoami
```

## 2. Build

```
eas build --platform ios --profile production
```

Khi EAS hỏi đăng nhập Apple, dùng tài khoản thuộc team `B8T4TRWH8J`. EAS sẽ tự tạo/dùng lại chứng chỉ và provisioning profile cho `com.org.emlmplus`.

## 3. Upload lên App Store Connect

```
eas submit --platform ios --latest
```

Sau khi bản build xử lý xong trên App Store Connect (10–30 phút): tạo phiên bản 1.0.4, gắn build, điền "What's New", rồi **Submit for Review**.

## 4. Ghi chú cho reviewer (App Review Information → Notes)

> This app provides public information about multi-level marketing regulations in Vietnam, using data published by the Vietnam Competition Commission (Ủy ban Cạnh tranh Quốc gia, vcc.gov.vn).
>
> The "Doanh nghiệp bán hàng đa cấp" (registered companies) and "Tin tức" (news) sections load data from the official web service at vcc.gov.vn. This service may be unreachable from some networks outside Vietnam. When it cannot be reached, the app shows the most recent data bundled with the app, with a yellow notice stating the date of the data.
>
> All other sections (law documents, Q&A, notes, introduction) are bundled with the app and work offline. No login is required.

Nên đính kèm video quay màn hình app chạy ở Việt Nam.

## 5. Thay đổi trong bản 1.0.4

- Pháp luật: Nghị định 137/2026/NĐ-CP, Luật 19/2023/QH15, Thông tư 27/2026/TT-BCT (thay 3 văn bản cũ).
- Hỏi & đáp: 63 câu viết lại theo Nghị định 137/2026/NĐ-CP.
- Doanh nghiệp, Tin tức: lấy trực tiếp từ API gốc vcc.gov.vn (bỏ proxy emlm.top), có dữ liệu dự phòng.
- Chi tiết doanh nghiệp: hiển thị Hồ sơ cập nhật (mở được tệp PDF), Người đại diện; mục Khiếu nại mở trang phản ánh của Ủy ban Cạnh tranh Quốc gia; bỏ mục "Đánh giá doanh nghiệp" (chưa có dữ liệu).
- Tin tức: chỉ lấy chuyên mục Bán hàng đa cấp, ngày đăng khớp với bhdc.vcc.gov.vn, sửa lỗi màn hình bị lỗi khi danh sách rỗng.
