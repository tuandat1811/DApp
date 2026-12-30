# DApp

App cá nhân (Android + iOS) gồm: việc cần làm hằng ngày, tủ lạnh, công thức món ăn và gợi ý món từ mạng.

Xây bằng **Expo SDK 58** + **Expo Router**, dữ liệu lưu trên máy bằng **SQLite** (`expo-sqlite`) qua **Drizzle ORM**.

## Trạng thái

| Tab | Trạng thái |
|---|---|
| Việc cần làm | ✅ Thêm, tick xong, xoá, xem theo ngày. Chạm vào một việc để mở chi tiết: sửa tên, chuyển sang ngày khác (Hôm nay, Ngày mai, Cuối tuần, Tuần sau hoặc chọn ngày), **đặt giờ nhắc** (báo chuông đúng giờ, như hẹn giờ nấu) hoặc xoá. Việc chưa xong của các ngày trước tự hiện ở "Hôm nay". |
| Tủ lạnh | ✅ Thêm, sửa, xoá đồ trong ngăn mát, ngăn đá và tủ bếp, kèm số lượng, đơn vị và hạn sử dụng. Gợi ý tên từ nguyên liệu đã có. Cảnh báo món sắp hết hạn (≤ 3 ngày) và đã hết hạn, kèm bộ lọc theo vị trí. |
| Đi chợ | ✅ Danh sách đi chợ: gõ tự nhiên ("500 g thịt bò"), cùng nguyên liệu thì tự cộng dồn (kể cả g ↔ kg, ml ↔ l). Tick món đã mua, rồi bấm "Cất vào tủ lạnh" để chuyển cả loạt vào tủ. |
| Công thức | ✅ Thêm, sửa, xoá công thức: nguyên liệu, các bước, số người, thời gian. Mỗi món hiện thiếu bao nhiêu nguyên liệu so với tủ lạnh, kèm bộ lọc "Nấu được ngay" và "Yêu thích". Tìm món không cần gõ dấu. Nút đưa nguyên liệu còn thiếu vào Đi chợ. **Chế độ nấu**: từng bước một, chữ to, màn hình không tắt. **Hẹn giờ**: bước nào có ghi thời gian ("Nấu trong 15 phút") thì có nút ⏱ ngay dưới bước đó, bấm là đếm ngược và báo chuông khi hết giờ. **Đã nấu**: trừ nguyên liệu đã dùng khỏi tủ (đồ sắp hết hạn bị trừ trước), có thể chỉnh từng món trước khi lưu. |
| Khám phá | ✅ Xếp các món trong sổ theo số nguyên liệu còn thiếu so với tủ, ưu tiên món dùng đồ sắp hết hạn. Gợi ý món trên mạng (TheMealDB) theo từng nguyên liệu trong tủ hoặc theo tên món, xem trước rồi lưu vào sổ. Nhập công thức từ link trang web. |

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
  features/todos/       # màn hình to-do: truy vấn dữ liệu + item, giờ nhắc (todo-reminders, reminder-watcher)
  features/pantry/      # tủ lạnh: truy vấn, form thêm/sửa, tính hạn sử dụng
  features/ingredients/ # tìm / tạo nguyên liệu chuẩn hoá (dùng chung cho tủ lạnh và công thức)
  features/recipes/     # công thức: truy vấn (kèm so khớp với tủ lạnh), lưu, xoá, trừ tủ khi "Đã nấu"
  features/shopping/    # danh sách đi chợ: thêm / cộng dồn, cất vào tủ
  app/recipes/          # tab Công thức có stack riêng: danh sách → chi tiết [id] → editor
  app/discover/         # tab Khám phá: gợi ý → xem trước món trên mạng (meal/[id])
  features/discover/    # TheMealDB, nhập từ link (JSON-LD), tách dòng nguyên liệu, từ điển Việt ↔ Anh, xếp hạng gợi ý
  features/timers/      # hẹn giờ nấu: tìm thời gian trong bước, đếm ngược, báo chuông (expo-notifications)
  features/push/        # thông báo đẩy cho bản web (iPhone): đăng ký máy, mã hoá và gửi
  features/settings/    # chọn ngôn ngữ
  i18n/                 # chữ trong app: vi.ts (gốc), en.ts, đơn vị hiển thị, lưu lựa chọn ngôn ngữ
  db/
    schema.ts           # toàn bộ bảng
    client.ts           # mở database (openDb / getDb)
    migrations/         # do drizzle-kit sinh ra — đừng sửa tay
  lib/date.ts           # ngày dạng "YYYY-MM-DD" theo giờ máy
  lib/units.ts          # quy đổi đơn vị cùng loại (g/kg, ml/l)
```

## Đổi schema database

1. Sửa `src/db/schema.ts`.
2. Chạy `npm run db:generate` để sinh migration mới trong `src/db/migrations/`.
3. Mở lại app: migration tự chạy lúc khởi động (`useMigrations` trong `src/app/_layout.tsx`).

## Giao diện

Bố cục tham khảo app iOS [Artichoke](https://apps.apple.com/app/id6823972246): tiêu đề gọn, lưới ảnh, danh sách phẳng. App luôn nền đen chữ trắng, không theo chế độ sáng/tối của máy (`src/hooks/use-color-scheme.ts`). Màu và font nằm ở `src/constants/theme.ts`.

- **Đầu trang** (`src/components/screen-header.tsx`): tiêu đề bên trái, nút tròn bên phải, hẹn giờ đang chạy ở dưới.
- **Công việc**: dải ngày (`src/features/todos/day-strip.tsx`), dấu chấm là ngày có việc.
- **Công thức, Khám phá**: lưới ảnh (`src/features/recipes/recipe-tile.tsx`); món chưa có ảnh hiện ô trống có icon.
- **Danh sách**: hàng phẳng, tiêu đề nhóm chữ hoa (`section-heading.tsx`), ô thêm món ở dòng đầu (`add-row.tsx`).
- **Thanh tab**: bản web là thanh nổi chỉ có icon (`app-tabs.web.tsx`); điện thoại dùng thanh tab của hệ thống.
- **Icon** (`src/components/icon.tsx`): điện thoại dùng `expo-symbols`; bản web vẽ SVG trong `icon.web.tsx` vì font icon nặng khoảng 1 MB. Thêm icon thì thêm ở cả hai file.
- **Font**: Nunito, có dấu tiếng Việt, được tải trong `src/app/_layout.tsx`.

## Ghi chú kỹ thuật

- **Nguyên liệu chuẩn hoá**: tủ lạnh, công thức và danh sách đi chợ cùng trỏ về bảng `ingredients` (có `aliases`), để so khớp "đồ đang có" với công thức.
- **Web**: Drizzle chạy trên API bất đồng bộ của expo-sqlite (driver `sqlite-proxy`, xem `src/db/client.ts`), trên cả điện thoại. Lệnh SQLite đồng bộ trên web cần `SharedArrayBuffer`, mà iPhone không cho dùng (nhất là khi app được thêm vào màn hình chính), nên **đừng dùng** `drizzle-orm/expo-sqlite`, các hàm `...Sync` của expo-sqlite, hay `.run()`/`.get()` không `await`. Transaction viết dạng `await db.transaction(async (tx) => { await ... })`.

- **Dữ liệu tự cập nhật**: màn hình nào cần dữ liệu từ nhiều bảng (ví dụ công thức + tủ lạnh) thì dùng `useDbQuery` (`src/db/use-db-query.ts`). `useLiveQuery` của Drizzle chỉ theo dõi bảng chính của câu truy vấn, nên không đủ cho trường hợp này.
- **Đường dẫn `/recipes`**: bộ sinh typed routes của SDK này ghi trang danh sách là `/recipes/index`, nhưng đường dẫn đúng khi chạy là `/recipes`. Đường dẫn đúng được khai báo một lần trong `src/features/recipes/routes.ts` (tương tự `/discover` trong `src/features/discover/routes.ts`). Khi mở một công thức từ tab khác thì dùng `router.push(..., { withAnchor: true })`, để nút quay lại về danh sách công thức.

## Ngôn ngữ (Việt / Anh)

- Chọn ở nút **VI / EN** góc trên bên phải màn hình Việc cần làm: **Theo máy** (mặc định: tiếng Việt nếu máy để tiếng Việt, còn lại tiếng Anh), **Tiếng Việt** hoặc **English**. Lựa chọn được lưu bằng `expo-sqlite/kv-store`.
- **Chữ giao diện** nằm ở `src/i18n/vi.ts` (bản gốc) và `src/i18n/en.ts`. Kiểu `Messages` lấy từ bản tiếng Việt, nên thiếu một câu tiếng Anh là lỗi TypeScript. Component lấy chữ bằng `const t = useT()`; hàm thường (định dạng ngày, số, hạn sử dụng) dùng `getT()`.
- Đổi ngôn ngữ thì cả cây tab được dựng lại (`key={locale}` trong `src/app/_layout.tsx`). Lý do: React Compiler nhớ kết quả của các hàm định dạng, nên nếu không dựng lại thì có chỗ vẫn giữ chữ cũ.
- **Tên nguyên liệu** luôn lưu bằng tiếng Việt để tủ lạnh, công thức và đi chợ khớp nhau. Ở chế độ tiếng Anh, tên được hiển thị bằng tiếng Anh nếu từ điển biết (`ingredientLabel`). Gõ tên tiếng Anh ("6 eggs") thì được đổi về tên tiếng Việt khi lưu (`findOrCreateIngredient`).
- **Đơn vị** cũng lưu nguyên như khi nhập, chỉ đổi lúc hiển thị (`src/i18n/units.ts`): "quả" → "pcs", "tbsp" → "muỗng canh"…
- **Nội dung** do bạn viết hoặc tải về (tên món, các bước, công thức từ TheMealDB) giữ nguyên ngôn ngữ gốc, không dịch.

## Hẹn giờ nấu

- **Nút ⏱** hiện dưới mỗi bước có ghi thời gian, ở trang công thức và ở chế độ nấu. App đọc được "15 phút", "1 giờ 30 phút", "nửa tiếng", "1 tiếng rưỡi", "2 phút 30 giây", "10-12 minutes" (lấy số nhỏ), "1 hour"… (`src/features/timers/durations.ts`). Một bước ghi hai thời gian thì có hai nút.
- Bấm nút để bắt đầu; bấm lại để huỷ. Giờ đang chạy hiện ngay trong khung đầu trang của mọi tab, kèm nút ✕ để huỷ.
- **Khi hết giờ**: lúc app đang mở thì hiện màn hình "Hết giờ!" và rung liên tục tới khi bấm **Tắt báo thức**. Lúc app ở nền hoặc đã tắt thì điện thoại hiện thông báo có chuông (kênh Android riêng "Hẹn giờ nấu ăn", mức ưu tiên cao nhất).
- Lần đầu bấm, app xin quyền gửi thông báo. Nếu bạn từ chối, máy sẽ không kêu khi app ở nền; giờ đã hết trong lúc đó sẽ báo "Hết giờ!" ngay khi bạn mở lại app (nếu hết chưa quá 1 tiếng). Bật lại thông báo trong Cài đặt của máy.
- Giờ đang chạy được lưu (`expo-sqlite/kv-store`), nên tắt app rồi mở lại vẫn còn.
- Trên Android, thông báo có thể đến trễ vài giây vì hệ thống gom việc để tiết kiệm pin.
- **Bản web** có tiếng chuông khi app đang mở. Khi app đóng thì cần bật **Thông báo** (xem "Thông báo trên bản web"). Giờ hết trong lúc trang đóng hoặc ở tab khác sẽ báo "Hết giờ!" khi bạn quay lại trang.

## Nhắc việc (to-do)

- Chạm vào một việc → mục **Nhắc nhở**: chọn **Không nhắc** hoặc **Nhắc lúc…**, rồi chọn giờ cụ thể bằng bộ chọn giờ của máy: bánh xe cuộn ngay trong sheet trên iOS, đồng hồ của Android (mở ngay khi bấm "Nhắc lúc…", chạm vào giờ để đổi lại), ô chọn giờ của trình duyệt trên web (`src/features/todos/time-picker.tsx`, `@react-native-community/datetimepicker`, có sẵn trong Expo Go). Giờ mặc định là khoảng 1 tiếng nữa.
- Giờ nhắc gắn với ngày của việc (lưu dạng "HH:MM" ở cột `todos.remind_time`): chuyển việc sang ngày khác thì giờ nhắc đi theo. Việc có giờ nhắc hiện "⏰ 08:00" trong danh sách.
- Đến giờ thì báo giống hẹn giờ nấu: app đang mở thì hiện màn hình "Nhắc việc" và rung; app ở nền hoặc đã tắt thì điện thoại hiện thông báo có chuông. Dùng chung kênh Android "Hẹn giờ & nhắc việc".
- Tick xong hoặc xoá việc thì huỷ luôn chuông. Bỏ tick thì chuông được đặt lại nếu giờ nhắc còn ở phía trước.
- Chọn một giờ đã qua thì app báo "Giờ này đã qua nên sẽ không nhắc" và sẽ không kêu.
- Thông báo của điện thoại được lưu id ở `todos.alarm_id` để huỷ được (`src/features/todos/todo-reminders.ts`). Khi app đang mở, `ReminderWatcher` tự báo đúng giờ; trên web hoặc khi tắt thông báo, giờ nhắc bị lỡ lúc app đóng sẽ báo khi bạn mở lại (nếu chưa quá 1 tiếng).
- Trên app điện thoại, thông báo là loại cục bộ, không cần server và dùng được trong Expo Go. Bản web thì khác: xem "Thông báo trên bản web".

## Gợi ý món trên mạng

- **TheMealDB** (`themealdb.com`): miễn phí, không cần tài khoản hay API key, nội dung bằng tiếng Anh. API chỉ tìm được theo **một** nguyên liệu mỗi lần, nên app cho chọn nguyên liệu trong tủ (món sắp hết hạn xếp trước, có dấu ⏳).
- **Từ điển Việt ↔ Anh** (`src/features/discover/ingredient-dictionary.ts`): khoảng 40 nguyên liệu phổ biến. Nguyên liệu trong tủ chỉ hiện làm gợi ý khi có trong từ điển. Khi lưu món, tên nguyên liệu được đổi sang tiếng Việt (nếu biết) để khớp với tủ lạnh. Thêm cặp mới vào từ điển nếu thiếu.
- **Nhập từ link**: đọc dữ liệu công thức schema.org (JSON-LD) mà hầu hết trang ẩm thực nhúng sẵn. App tải trang trực tiếp trước. Nếu trang chặn (ví dụ Cloudflare trả 403, như Budget Bytes), app mở trang trong **trình duyệt trong app** (`react-native-webview`, màn hình `src/app/discover/import.tsx`): trang tải như trình duyệt thường, bạn tự qua bước xác minh nếu có, rồi app đọc công thức từ trang đang mở. **Chỉ chạy trên app điện thoại**: bản web bị trình duyệt chặn (CORS).
- Khi nhập, giá tiền trong ngoặc ("$0.99") bị bỏ, đơn vị đứng sau tên ("3 garlic cloves") được tách ra, và tên tiếng Anh được đổi sang tiếng Việt nếu từ điển biết ("medium yellow onion" → hành tây).
- Món đã lưu từ TheMealDB được nhận ra qua `external_id`, nên không bị lưu hai lần.

## Đồng bộ (Supabase) và bản web cho iPhone

Mỗi máy vẫn lưu dữ liệu trong SQLite và chạy được khi mất mạng. Khi đăng nhập (Cài đặt → Đồng bộ), các máy dùng chung dữ liệu qua Supabase: trigger SQLite ghi lại mọi thay đổi vào `sync_changes`, rồi `src/features/sync` gửi lên và kéo về các dòng đổi sau lần trước (theo `rev`). Các dòng khớp nhau bằng `uid`; khi hai máy cùng sửa một dòng, bản gửi sau cùng thắng. Ảnh chụp từ máy không được đồng bộ.

Cài một lần:

1. Tạo dự án Supabase, mở **SQL Editor** và chạy `supabase/migrations/20261211000000_sync.sql`.
2. Chép `.env.example` thành `.env.local`, điền URL và publishable key của dự án. Với bản build EAS, đặt hai biến này trong EAS (`npx eas-cli@latest env:create`).
3. Trong Supabase → Authentication → URL Configuration, đặt **Site URL** là địa chỉ bản web, để link xác nhận email mở đúng chỗ.

Đổi danh sách bảng hoặc cột cần đồng bộ: sửa `src/features/sync/tables.ts`, rồi viết migration mới. `node scripts/generate-sync-sql.mjs` sinh lại SQL từ danh sách đó; đừng sửa migration 0005 đã phát hành.

Bản web là PWA trên EAS Hosting (https://dapp.expo.app). Mỗi lần push lên `main`, EAS Workflows tự export và deploy lên production (`.eas/workflows/deploy-web.yml`, biến môi trường lấy từ environment `production` trên EAS); thêm `[eas skip]` vào commit message để bỏ qua. Deploy tay: `npx expo export -p web` rồi `npx eas-cli@latest deploy --prod`. Trên iPhone, mở link bằng Safari → Chia sẻ → **Thêm vào Màn hình chính**.

## Thông báo trên bản web (iPhone)

Trang web không tự đặt chuông cho sau này được, nên khi app đóng thì server phải gửi thông báo đẩy (Web Push). Trên iPhone cần iOS 16.4 trở lên, app phải được **thêm vào Màn hình chính** và đã đăng nhập Đồng bộ. Bật ở Cài đặt → Thông báo → **Bật thông báo**; nút **Gửi thử** gửi một thông báo qua đúng đường của giờ nhắc thật.

Đường đi: `pg_cron` trong Supabase chạy `push_send_due()` mỗi 15 giây → tìm việc đến giờ nhắc (bảng `todos` đã đồng bộ, theo múi giờ của từng máy) và hẹn giờ nấu (`push_timers`) → gọi `/api/push` (`src/app/api/push+api.ts`) → Apple/Google → `public/sw.js` hiện thông báo. `/api/push` chỉ giữ khoá ký, không đọc được dữ liệu.

Cài một lần:

1. Chạy `node scripts/setup-push.mjs`: tạo khoá, lưu vào `.env.local` và EAS (environment `production`), rồi viết file `supabase/push-setup.local.sql`. **Giữ lại ba khoá này**: đổi khoá thì mọi máy phải bật lại thông báo.
2. Mở file đó, chép toàn bộ vào Supabase → **SQL Editor** rồi chạy. File có chứa mã bí mật nên không được commit.
3. Deploy lại bản web (push lên `main`).

Nếu không nhận được thông báo, chạy trong SQL Editor: `select * from cron.job_run_details order by start_time desc limit 5;` (lịch có chạy không) và `select status_code, content from net._http_response order by id desc limit 5;` (server trả lời gì).

## Kiểm tra

```bash
npm run typecheck
npm run lint
npx expo-doctor
```
