# DApp

App cá nhân (Android + iOS) gồm: việc cần làm hằng ngày, tủ lạnh, công thức món ăn và gợi ý món từ mạng.

Xây bằng **Expo SDK 58** + **Expo Router**, dữ liệu lưu trên máy bằng **SQLite** (`expo-sqlite`) qua **Drizzle ORM**.

## Trạng thái

| Tab | Trạng thái |
|---|---|
| Việc cần làm | ✅ Thêm, sửa (chạm vào tên), tick xong, dời sang mai, xoá, chuyển ngày. Việc chưa xong của các ngày trước tự hiện ở "Hôm nay". |
| Tủ lạnh | ✅ Thêm, sửa, xoá đồ trong ngăn mát, ngăn đá và tủ bếp, kèm số lượng, đơn vị và hạn sử dụng. Gợi ý tên từ nguyên liệu đã có. Cảnh báo món sắp hết hạn (≤ 3 ngày) và đã hết hạn, kèm bộ lọc theo vị trí. |
| Công thức | ✅ Thêm, sửa, xoá công thức: nguyên liệu, các bước, số người, thời gian. Mỗi món hiện thiếu bao nhiêu nguyên liệu so với tủ lạnh, kèm bộ lọc "Nấu được ngay" và "Yêu thích". Tìm món không cần gõ dấu. Có nút đưa nguyên liệu còn thiếu vào Việc cần làm hôm nay. |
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
  features/recipes/     # công thức: truy vấn (kèm so khớp với tủ lạnh), lưu, xoá
  app/recipes/          # tab Công thức có stack riêng: danh sách → chi tiết [id] → editor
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

- **Dữ liệu tự cập nhật**: màn hình nào cần dữ liệu từ nhiều bảng (ví dụ công thức + tủ lạnh) thì dùng `useDbQuery` (`src/db/use-db-query.ts`). `useLiveQuery` của Drizzle chỉ theo dõi bảng chính của câu truy vấn, nên không đủ cho trường hợp này.
- **Đường dẫn `/recipes`**: bộ sinh typed routes của SDK này ghi trang danh sách là `/recipes/index`, nhưng đường dẫn đúng khi chạy là `/recipes`. Đường dẫn đúng được khai báo một lần trong `src/features/recipes/routes.ts`.

## Kiểm tra

```bash
npm run typecheck
npm run lint
npx expo-doctor
```
