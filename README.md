# DApp

App cá nhân (Android + iOS) gồm: việc cần làm hằng ngày, tủ lạnh, công thức món ăn và gợi ý món từ mạng.

Xây bằng **Expo SDK 58** + **Expo Router**, dữ liệu lưu trên máy bằng **SQLite** (`expo-sqlite`) qua **Drizzle ORM**.

## Trạng thái

| Tab | Trạng thái |
|---|---|
| Việc cần làm | ✅ Thêm, sửa (chạm vào tên), tick xong, dời sang mai, xoá, chuyển ngày. Việc chưa xong của các ngày trước tự hiện ở "Hôm nay". |
| Tủ lạnh | ✅ Thêm, sửa, xoá đồ trong ngăn mát, ngăn đá và tủ bếp, kèm số lượng, đơn vị và hạn sử dụng. Gợi ý tên từ nguyên liệu đã có. Cảnh báo món sắp hết hạn (≤ 3 ngày) và đã hết hạn, kèm bộ lọc theo vị trí. |
| Công thức | ⏳ Đã có bảng `recipes`, `recipe_ingredients`, `recipe_steps`, chưa có giao diện |
| Khám phá | ⏳ Chưa làm |

## Chạy app

```bash
npm install
npx expo start          # quét QR bằng Expo Go trên điện thoại
npx expo start --web    # xem nhanh trên trình duyệt
```

Expo Go đã có sẵn `expo-sqlite`, nên chưa cần development build.

## Cấu trúc

```
src/
  app/                  # màn hình (Expo Router): index = Việc cần làm, fridge, recipes, discover
  components/           # component dùng chung, thanh tab (app-tabs.tsx native, app-tabs.web.tsx web)
  features/todos/       # màn hình to-do: truy vấn dữ liệu + item
  features/pantry/      # tủ lạnh: truy vấn, form thêm/sửa, tính hạn sử dụng
  features/ingredients/ # tìm / tạo nguyên liệu chuẩn hoá (dùng chung cho tủ lạnh và công thức)
  db/
    schema.ts           # toàn bộ bảng
    client.ts           # mở database (openDb / getDb)
    migrations/         # do drizzle-kit sinh ra — đừng sửa tay
  lib/date.ts           # ngày dạng "YYYY-MM-DD" theo giờ máy
```

## Đổi schema database

1. Sửa `src/db/schema.ts`.
2. Chạy `npm run db:generate` để sinh migration mới trong `src/db/migrations/`.
3. Mở lại app: migration tự chạy lúc khởi động (`useMigrations` trong `src/app/_layout.tsx`).

## Giao diện: "Chill Coffee Shop"

Màu và font nằm ở `src/constants/theme.ts`.

- **Bảng phấn**: mỗi màn hình mở đầu bằng một bảng phấn quán cà phê, có khung gỗ (`src/components/chalkboard.tsx`). Đây là điểm nhấn duy nhất, các phần còn lại giữ đơn giản.
- **Màu sáng (ban ngày)**: nền giấy kraft `#E9DCC6`, thẻ màu sữa `#FBF6EE`, nút màu espresso `#4A2C1D`.
- **Màu tối ("sau giờ đóng cửa")**: nền rang đậm `#1C1512`, nút màu caramel `#D9A066`.
- **Màu trạng thái**: matcha = đã xong, đỏ cherry = hết hạn hoặc xoá, caramel = sắp hết hạn.
- **Font**: Patrick Hand (chữ phấn, chỉ dùng cho tiêu đề trên bảng) và Be Vietnam Pro (chữ nội dung). Cả hai đều hỗ trợ đầy đủ dấu tiếng Việt và được tải trong `src/app/_layout.tsx`.

## Ghi chú kỹ thuật

- **Nguyên liệu chuẩn hoá**: tủ lạnh, công thức và danh sách đi chợ cùng trỏ về bảng `ingredients` (có `aliases`), để so khớp "đồ đang có" với công thức.
- **Web**: SQLite trên web cần `SharedArrayBuffer`, nên trang phải gửi header COOP/COEP. Header được đặt trong plugin `expo-router` ở `app.json`, nên `web.output` phải là `static` (chế độ `single` không gửi các header này). Cũng vì vậy mà database được mở bất đồng bộ (`openDb()`) thay vì lúc import.

## Kiểm tra

```bash
npm run typecheck
npm run lint
npx expo-doctor
```
