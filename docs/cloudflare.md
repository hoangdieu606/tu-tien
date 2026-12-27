# Đăng nhập Google và đưa Tu Tiên lên Cloudflare

## 1. Thử trên máy trước

Nếu đã chạy bản trước, dừng Wrangler, mở terminal trong repo và chạy các lệnh sau.

```sh
git pull --ff-only origin main
npm run db:migrate:local
npm run dev
```

Nếu Wrangler hỏi xác nhận, kiểm tra `Resource location: local` rồi nhập Y. Migration `0007_editor_applications.sql` bổ sung bảng đơn xin biên tập, giữ các tài khoản và quyền cũ. Không cần nhập lại dữ liệu cũ. Với máy mới, dùng Node.js 24, chạy `npm ci` và `npm run setup:local` trước `npm run dev`. Wrangler đi kèm dự án.

Mở [thư viện](http://localhost:8787/tu-tien/). Để thử khi chưa có Google, mở terminal thứ hai, chạy `npm run admin:local`, bấm tim rồi dùng mã editor. Thử bỏ tim trên trang truyện. Dùng mã admin trong cửa sổ riêng để thử **Biên tập → Truyện → Xóa truyện**, sau đó **Thùng rác → Khôi phục**. Mã chỉ dùng một lần trên localhost và hết hạn sau 10 phút.

## 2. Bật đăng nhập Google

1. Trong [Google Cloud Console](https://console.cloud.google.com/), tạo hoặc chọn dự án. Trong Google Auth Platform, thiết lập Branding và Audience. Nếu cho phép người dùng bên ngoài tổ chức, chọn External. Khi ở chế độ Testing, thêm tài khoản cần thử vào Test users nếu Google yêu cầu.
2. Mở Clients, tạo OAuth client loại **Web application**. Thêm từng origin vào **Authorized JavaScript origins**. Không thêm đường dẫn `/tu-tien` hoặc dấu gạch chéo ở cuối. Nếu Wrangler dùng cổng khác, thêm đúng origin đó.

   - `http://localhost`
   - `http://localhost:8787`
   - `https://iqviet.net`

3. Sao chép Client ID có đuôi `.apps.googleusercontent.com`. Luồng này dùng Google Identity Services với callback JavaScript. Không cần Client Secret hoặc redirect URI.
4. Tạo tệp `.dev.vars` cạnh `wrangler.jsonc` với hai giá trị thật của bạn. Tệp này đã được Git bỏ qua. Không đưa khóa hoặc email admin lên GitHub.

```dotenv
GOOGLE_CLIENT_ID="THAY_BANG_CLIENT_ID.apps.googleusercontent.com"
ADMIN_EMAIL="THAY_BANG_EMAIL_QUAN_TRI"
```

5. Khởi động lại `npm run dev` và truy cập bằng đúng origin đã đăng ký. Bấm tim và đăng nhập Google. Kiểm tra bấm lại để bỏ tim, tải lại trang và thử cùng tài khoản trên trình duyệt khác. Tài khoản admin phải có email Gmail hoặc Google Workspace do Google xác minh, trùng với ADMIN_EMAIL. Tài khoản đọc thông thường có thể thả tim mà không cần xin quyền biên tập.
6. Khi mở cho công chúng, kiểm tra trạng thái phát hành, thông tin ứng dụng và các yêu cầu xác minh của Google. Nếu Google báo `origin_mismatch`, so sánh chính xác giao thức, tên miền và cổng với thanh địa chỉ.

## 3. Chuẩn bị Cloudflare

Các lệnh ở phần này dành cho tài khoản Cloudflare quản lý iqviet.net. Lệnh tạo tài nguyên, migration từ xa và deploy có tác động thật. Kiểm tra đúng tài khoản và tài nguyên trước khi chạy.

- Cần quyền Workers, D1, R2 và Worker Routes cho zone iqviet.net. Bật R2 trong Cloudflare nếu chưa có. DNS của iqviet.net cần đi qua proxy Cloudflare để Worker Route hoạt động. Nếu trang đang phục vụ bằng cấu hình khác, kiểm tra trước khi thay đổi.
- Đăng nhập Wrangler rồi kiểm tra tài khoản và tài nguyên đã có.

```sh
npx wrangler login
npx wrangler whoami
npx wrangler d1 list
npx wrangler r2 bucket list
```

Chỉ chạy từng lệnh tạo khi tài nguyên tương ứng chưa tồn tại. Dùng database và bucket dành riêng cho Tu Tiên. Không dùng chung DB với website khác.

```sh
npx wrangler d1 create tu-tien --no-update-config
npx wrangler r2 bucket create tu-tien-images --no-update-config
```

### Tự động chuẩn bị cấu hình

Nếu vừa tạo bucket `tu-tien-images` và đã trả lời Yes cho Wrangler thêm binding `tu_tien_images`, không tạo lại bucket và không cần push thay đổi đó. Từ PowerShell đã đăng nhập Wrangler tại thư mục dự án, chạy lệnh sau.

```sh
git pull --ff-only origin main
npm run cloudflare:prepare
```

Lệnh chuẩn bị sẽ làm các việc sau.

- Nếu cần sửa `wrangler.jsonc`, sao lưu bản gốc vào `.wrangler/backups/`. Giữ một binding R2 tên `IMAGES` và một binding D1 tên `DB`. Khi chạy dev, dùng tài nguyên local.
- Dùng Wrangler trên máy để đọc thông tin bucket và tìm UUID của D1 `tu-tien`. Nếu D1 chưa có, kiểm tra tài khoản, tạo riêng D1 bằng lệnh ở trên rồi chạy lại `npm run cloudflare:prepare`.
- Tạo `wrangler.production.jsonc` đã được Git bỏ qua, giữ lại cấu hình production có sẵn nếu khác. Chạy thử đóng gói bằng `--dry-run`. Lệnh này không áp dụng migration từ xa, không tạo tài nguyên và không xuất bản.

Khi cần hoàn tác thay đổi cục bộ, sao chép tệp sao lưu được in trong terminal về `wrangler.jsonc`. Đừng chia sẻ tệp chứa thông tin xác thực. Nếu tệp production có sẵn khác cấu hình mới, so sánh hai bản trước khi đổi tên bản cũ và chạy lại.

Kiểm tra route `iqviet.net/tu-tien*` trong Workers & Pages, kể cả các đường dẫn cùng tiền tố. Không gán Worker này cho `iqviet.net/*` hoặc thay Custom Domain của website chính. Cấu hình giữ `workers_dev = false`.

## 4. Kiểm tra, tạo bảng và triển khai

```sh
npm run build
npm test
npx wrangler d1 migrations list DB --remote --config wrangler.production.jsonc
npx wrangler d1 migrations apply DB --remote --config wrangler.production.jsonc
```

`npm run build` chỉ đóng gói thử. Nếu có dữ liệu thật, sao lưu D1 trước khi áp dụng migration. Dùng `CHROMIUM_PATH` trỏ đến Chrome/Chromium khi muốn chạy kiểm thử giao diện trên máy thiếu `/usr/bin/chromium`.

Để triển khai lần đầu, tạo `.env.production` ở thư mục gốc, chỉ gồm GOOGLE_CLIENT_ID và ADMIN_EMAIL của môi trường thật, cùng định dạng như mục 2. Tệp này cũng được Git bỏ qua. Kiểm tra cấu hình và route trước khi chạy lệnh sau.

```sh
npx wrangler deploy --config wrangler.production.jsonc --secrets-file .env.production
```

Khi cần thay từng giá trị sau này, nhập giá trị lúc Wrangler hỏi.

```sh
npx wrangler secret put GOOGLE_CLIENT_ID --config wrangler.production.jsonc
npx wrangler secret put ADMIN_EMAIL --config wrangler.production.jsonc
```

<a id="chuyen-thu-vien"></a>
## 5. Chuyển thư viện một lần từ localhost

Nếu đã có D1, R2 và website chạy trên Cloudflare, hãy dừng `npm run dev` và mở PowerShell trong chính thư mục đã dùng để biên tập. Giữ nguyên `.wrangler/state/v3`. Sao lưu D1 trên Cloudflare trước khi nâng cấp nếu đã có dữ liệu thật. Chạy từng lệnh, dừng nếu có lỗi.

```powershell
git pull --ff-only origin main
npm run db:migrate:local
npx wrangler d1 migrations apply DB --remote --config wrangler.production.jsonc
npx wrangler deploy --config wrangler.production.jsonc
npm run cloudflare:transfer
```

- Kiểm tra D1 đích là `tu-tien` và xem danh sách migration trước khi xác nhận. Lệnh deploy ở đây cập nhật Worker đã có hai secret. Lần triển khai đầu tiên dùng mục 4.
- Lệnh cuối dùng phiên đăng nhập Wrangler trên máy để xem trước. Xem lại tên, đường dẫn từng truyện và số ảnh mới. Nếu thiếu cấu hình production, chạy `npm run cloudflare:prepare` trước. Không cần API key riêng.
- Khi danh sách đúng, chạy lệnh sau để ghi lên Cloudflare.

```powershell
npm run cloudflare:transfer -- --apply
```

Lệnh chép các truyện đã xuất bản, các đường dẫn cũ, đại cảnh giới, tiểu cảnh giới, cờ và hồ sơ nhân vật. Ảnh bìa, ảnh cảnh giới và chân dung tự tải được đối chiếu nội dung trước khi ghi truyện. Ảnh mặc định đi kèm Worker. Ảnh dùng chung chỉ cần chép một lần. Dữ liệu local được giữ nguyên. Tài khoản, phiên, mã thử, tim, thùng rác và ảnh không còn sử dụng không được chuyển.

Nếu đường dẫn hiện tại hoặc cũ đã được dùng ở đích, kể cả trong thùng rác, lệnh bỏ qua truyện đó. Khi thiếu ảnh nguồn hay gặp ảnh cùng khóa khác nội dung, lệnh dừng. Nếu mạng ngắt giữa chừng, những truyện đã chuyển vẫn được giữ. Chạy lại từ bước xem trước để tiếp tục. Đây là thao tác thêm mới, không đồng bộ hai chiều. Đừng nhập JSON trước cho cùng bộ truyện nếu muốn chuyển ảnh tự động.

Sau khi chuyển, mở thư viện và kiểm tra từng truyện, ảnh và biểu đồ. Để đổi URL đã xuất bản, đăng nhập admin rồi chọn **Biên tập → Truyện → Đường dẫn → Lưu và xuất bản**.

## 6. Nhập dữ liệu mẫu và kiểm tra sau triển khai

- D1 và R2 local không tự đồng bộ. Trang chủ sẽ là thư viện trống nếu D1 mới chỉ có bảng. Đăng nhập admin, thêm truyện và tải ảnh. Để lấy mẫu Phàm Nhân Tu Tiên có sẵn trong repo, chạy lệnh sau trên máy tại thư mục dự án. Lệnh chỉ tạo tệp JSON nội dung trong thư mục dist sau build.

```sh
node --input-type=module -e "import {guide} from './data/pham-nhan-tu-tien.mjs'; import {writeFileSync} from 'node:fs'; writeFileSync('dist/pham-nhan.json', JSON.stringify(guide,null,2))"
```

- Dán nội dung tệp vào **Biên tập → + Thêm truyện mới → Nhập từ AI**. Kiểm tra các tab, đặt ảnh bìa và bấm **Lưu và xuất bản**. Mẫu này lấy dữ liệu repo, chưa gồm các chỉnh sửa riêng của bạn trong D1 local. Trình nhập chỉ lấy nội dung biên tập, bỏ qua ảnh, nguồn nội bộ, số chương và metadata. Không sao chép phiên đăng nhập hay mã thử local lên production.
- Kiểm tra trang chính iqviet.net, thư viện `/tu-tien/`, trang truyện, đăng nhập ở hai tài khoản khác nhau, một tim mỗi tài khoản và phân quyền admin. Không được thấy ô nhập mã local trên host thật.
- Đo CPU và theo dõi lỗi tại Workers & Pages sau triển khai. Kiểm thử local và build thử không xác nhận mức CPU 10 ms khi chạy trên Cloudflare.

## 7. Vận hành sau khi đã triển khai

- **Nội dung**. Đăng nhập trên [trang Biên tập](https://iqviet.net/tu-tien/admin), thêm hoặc sửa truyện và ảnh, bấm **Lưu và xuất bản**. Worker ghi vào D1 và R2 production. Không cần Git, lệnh chuyển thư viện hay deploy. Bản local là dữ liệu độc lập.
- **Quyền biên tập**. Đăng nhập Google không gửi đơn. Tài khoản mới phải chủ động điền và gửi đơn. Mỗi tài khoản có một đơn. Chỉ admin xem thông tin ở **Biên tập → Quyền biên tập**. Các yêu cầu cũ chưa có hồ sơ vẫn hiển thị và người đăng ký có thể bổ sung. Không chia sẻ bảng editor_applications hoặc bản sao D1 có chứa thông tin riêng.
- **Giao diện và code**. Sau khi kéo code về, chạy `npm test` (có build), thử bằng `npm run dev` rồi chạy `npx wrangler deploy --config wrangler.production.jsonc`. Khi chỉ đổi CSS, JavaScript hoặc mẫu HTML thì không cần thay đổi D1. Nếu cập nhật các gói phụ thuộc, chạy `npm ci` trước khi kiểm thử.
- **Nếu có migration**. Chạy `npm run db:migrate:local` trước khi thử local. Với bản cập nhật này, sao lưu dữ liệu nếu đã có truyện thật, áp dụng migration đến `0007_editor_applications.sql` trước khi deploy Worker. Không nhập lại truyện.

```powershell
npx wrangler d1 migrations list DB --remote --config wrangler.production.jsonc
npx wrangler d1 migrations apply DB --remote --config wrangler.production.jsonc
npx wrangler deploy --config wrangler.production.jsonc
```

## 8. Vị trí và hạn mức Cloudflare

Chạy truy vấn chỉ đọc này trong PowerShell để xem `meta.served_by_region` và `meta.served_by_primary`.

```powershell
npx wrangler d1 execute DB --remote --config wrangler.production.jsonc --command "SELECT 1" --json
```

Nếu máy chủ chính ở APAC thì nên giữ nguyên cho độc giả Việt Nam. D1 mặc định chọn gần nơi gửi yêu cầu tạo, trừ khi đã chỉ định khác. [Gợi ý vị trí](https://developers.cloudflare.com/d1/configuration/data-location/) `--location=apac` dùng khi tạo mới và không bảo đảm thành phố. Nếu vùng xa, đo thời gian thực trước khi cân nhắc [bản sao đọc](https://developers.cloudflare.com/d1/best-practices/read-replication/). Bản hiện tại truy vấn D1 trực tiếp, chưa dùng Sessions API cần thiết để đọc từ bản sao.

- [Workers Free](https://developers.cloudflare.com/workers/platform/limits/) có 100.000 lượt gọi Worker mỗi ngày trên tài khoản, đặt lại lúc 07 giờ Việt Nam. Giới hạn CPU là 10 ms mỗi yêu cầu. Theo dõi Requests, CPU time và Errors trong Workers & Pages → iqviet-tu-tien → Metrics, nhất là khi truyện dài và cache chưa có HTML. Thời gian khởi động lúc deploy không phải CPU khi xử lý trang.
- [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) phục vụ trực tiếp CSS, JS, phông chữ và ảnh có sẵn. Ảnh tự tải qua `/tu-tien/media/` gọi Worker khi trình duyệt cần tải. Cache ở máy chủ giảm lượt đọc R2 nhưng vẫn tính lượt gọi Worker.
- Mỗi trang công khai thường dùng một lượt HTML và một truy vấn D1 để biết phiên bản hiện tại. Khi đã đăng nhập, thêm một lượt API riêng cho trạng thái tim mỗi trang. Khách chưa đăng nhập chỉ gọi API này khi tương tác với tim hoặc đăng nhập. Đổi tab và mở hồ sơ nhân vật dùng dữ liệu đã có, đôi khi tải thêm ảnh.
- Ví dụ dành 80.000 lượt Worker/ngày cho khách đọc, dự phòng 20.000 cho bot, quản trị, tương tác và Worker khác. Chia 80.000 cho số lượt Worker trung bình mỗi phiên. Nếu một người quay lại nhiều lần, số người dùng duy nhất sẽ thấp hơn số phiên.
- [D1 Free](https://developers.cloudflare.com/d1/platform/pricing/) giới hạn 5 triệu hàng đọc và 100.000 hàng ghi mỗi ngày. Xem số hàng thực tế bằng `npx wrangler d1 info tu-tien --config wrangler.production.jsonc`. Tìm kiếm theo một phần tên có thể phải quét nhiều hàng khi thư viện lớn.
