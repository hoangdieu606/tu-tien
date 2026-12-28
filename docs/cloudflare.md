# Đăng nhập Google và đưa Tu Tiên lên Cloudflare

[Nâng cấp website đang chạy để bật bình luận, kiểm duyệt và Tu vi](#cong-dong)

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
- **Nếu có migration**. Chạy `npm run db:migrate:local` trước khi thử local. Bản cộng đồng cần migration đến `0012_library_banner.sql` và [cấu hình Turnstile](#cong-dong). Nếu còn migration chưa chạy, sao lưu dữ liệu rồi áp dụng trước khi deploy Worker. Không nhập lại truyện.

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
- [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) phục vụ trực tiếp CSS, JS, phông chữ và ảnh có sẵn. Ảnh R2 qua `/tu-tien/media/` vẫn gọi Worker dù có cache ở máy chủ. [Dùng tên miền ảnh riêng](#anh-r2) để các lần tải ảnh thành công đi thẳng qua Cloudflare đến R2. Lượt đọc khi cache chưa có ảnh vẫn tính vào [hạn mức R2](https://developers.cloudflare.com/r2/pricing/).
- Mỗi trang công khai thường dùng một lượt HTML và một truy vấn D1 để biết phiên bản hiện tại. Khách đọc và mở hộp đăng nhập không gọi API tài khoản. Khi đã đăng nhập, trình duyệt có thể dùng lại trạng thái tim trong cùng tab trong 60 giây. Đổi tab và mở hồ sơ nhân vật dùng dữ liệu đã có, đôi khi tải thêm ảnh.
- Ví dụ dành 80.000 lượt Worker/ngày cho khách đọc, dự phòng 20.000 cho bot, quản trị, tương tác và Worker khác. Chia 80.000 cho số lượt Worker trung bình mỗi phiên. Nếu một người quay lại nhiều lần, số người dùng duy nhất sẽ thấp hơn số phiên.
- [D1 Free](https://developers.cloudflare.com/d1/platform/pricing/) giới hạn 5 triệu hàng đọc và 100.000 hàng ghi mỗi ngày. Xem số hàng thực tế bằng `npx wrangler d1 info tu-tien --config wrangler.production.jsonc`. Tìm kiếm theo một phần tên có thể phải quét nhiều hàng khi thư viện lớn.

<a id="anh-r2"></a>
## 9. Dùng img.iqviet.net cho ảnh R2

**Trước khi bật**, kiểm tra `tu-tien-images` chỉ chứa ảnh được phép công khai. Ai biết URL đều có thể xem tệp, kể cả ảnh tải lên khi soạn bản nháp, ảnh cũ đã gỡ hoặc ảnh của truyện trong thùng rác. Nếu có tệp riêng tư, giữ chế độ hiện tại và tách tệp đó trước khi kết nối. Đường dẫn cũ vẫn hoạt động.

### Kết nối một lần trên Cloudflare

1. Vào [Cloudflare Dashboard](https://dash.cloudflare.com/). Kiểm tra zone `iqviet.net` và bucket cùng tài khoản. Vào **iqviet.net → DNS → Records**, kiểm tra tên `img` còn trống. Nếu đang được dùng cho dịch vụ khác, dừng lại và giữ bản ghi cũ.
2. Mở **R2 Object Storage → tu-tien-images → Settings → Custom Domains → Add**.
3. Nhập **img.iqviet.net**. Chọn **Continue**, xem bản ghi DNS được đề xuất, rồi chọn **Connect Domain**. Chờ trạng thái **Active**. Cloudflare tự thêm bản ghi và cấp SSL. Không tạo CNAME thủ công, không cần bật `r2.dev` hay thêm CORS cho thẻ ảnh.
4. Giữ nguyên route `iqviet.net/tu-tien*`. Không gán Worker cho tên miền ảnh. Nếu đang có Worker hoặc Access dùng ký tự đại diện cho mọi tên miền con, kiểm tra xem có chặn ảnh hay không. [Hướng dẫn chính thức của Cloudflare](https://developers.cloudflare.com/r2/buckets/public-buckets/#connect-a-bucket-to-a-custom-domain).

### Bật trong cấu hình của website đã triển khai

Mở PowerShell trong thư mục dự án trên máy đã đăng nhập Wrangler. Chạy từng lệnh, dừng nếu có lỗi. Nếu máy thiếu `wrangler.production.jsonc`, chạy `npm run cloudflare:prepare` sau khi kéo code. Nếu nâng cấp cùng bản cộng đồng, [áp dụng migration đến 0012](#cong-dong) trước khi deploy. Không cần nhập lại truyện.

```powershell
git pull --ff-only origin main
npm run cloudflare:images
npx wrangler deploy --config wrangler.production.jsonc
```

Lệnh thứ hai đọc trạng thái tên miền và SSL bằng Wrangler. Khi đạt, lệnh sao lưu tệp cũ trong `.wrangler/backups/` và đặt `vars.IMAGE_ORIGIN` trong cấu hình production trên máy. Lệnh cuối mới triển khai. Nếu đổi máy, chạy lại bước bật trong cấu hình trước khi deploy. Các secret Google và admin đã đặt trên Worker vẫn được giữ.

- **Ảnh**. Vào một truyện đã có ảnh tự tải, mở F12 → Network → Img và tải lại trang. Kiểm tra URL dạng `https://img.iqviet.net/<tên-tệp>.webp` trả về ảnh. Có thể chọn ảnh trong bucket để lấy đúng tên tệp. Truy cập riêng `https://img.iqviet.net/` có thể trả 404 vì R2 không liệt kê nội dung. Ảnh đi kèm repo vẫn ở `/tu-tien/assets/`. Nếu tải từ tên miền mới lỗi, trình duyệt thử lại qua `/tu-tien/media/` một lần.
- **Kích thước**. Ảnh cũ dùng lại nguyên tệp. Ảnh tải mới qua Biên tập được giữ tỉ lệ, không phóng to. Cạnh dài tối đa là 960 px cho bìa, 320 px cho chân dung và 256 px cho cảnh giới. Ưu tiên ảnh tĩnh WebP. Mỗi tệp mới có URL riêng và cho phép cache một năm. Muốn giảm dung lượng ảnh cũ, dùng **Đổi ảnh** rồi **Lưu và xuất bản**.
- **Tài khoản**. Trong Network → Fetch/XHR, bật Preserve log và lọc `api/me`. Khách đọc có 0 lượt. Đăng nhập lại, mở thư viện rồi vào một truyện đã có trong danh sách trong vòng 60 giây ở cùng tab. Trang truyện có thể dùng lại trạng thái tim, không gọi thêm `/api/me`. Khi hết hạn, đổi phiên, thiếu truyện, không dùng được sessionStorage hoặc cần xem email, trình duyệt lấy lại thông tin. Một lần lấy dùng một truy vấn D1 cho cả phiên và tim. Thả hoặc bỏ tim luôn gửi yêu cầu để máy chủ xác thực.
- **Local**. Chạy `npm run dev`, mở [thư viện](http://localhost:8787/tu-tien/). Dùng `npm run admin:local` ở cửa sổ thứ hai để thử tài khoản và tải ảnh. Ảnh tự tải trên localhost luôn dùng R2 local.

### Quay lại đường dẫn cũ

```powershell
npm run cloudflare:images -- --off
npx wrangler deploy --config wrangler.production.jsonc
```

Hai lệnh này chỉ chuyển website về đường dẫn Worker. Nếu muốn ngừng cả truy cập công khai qua tên miền ảnh, sau khi kiểm tra website hãy vào **Custom Domains** của bucket và tắt quyền truy cập của `img.iqviet.net`. Tệp đã tải về hoặc được lưu trong cache có thể vẫn còn.

<a id="cong-dong"></a>
## 10. Bật bình luận, kiểm duyệt và Tu vi

Nếu đã cấu hình Turnstile, chỉ cần sao lưu và áp dụng các migration còn thiếu đến 0012 theo bước 3 rồi chạy lệnh deploy ở bước 4. Giữ nguyên khóa hiện có. Đăng nhập Wrangler trên máy đã có `wrangler.production.jsonc`. Dừng nếu có lỗi ở bất kỳ bước nào. Không chia sẻ khóa hoặc nội dung tệp bí mật.

1. Kéo code rồi thử local theo mục 1. Trên localhost chỉ cần mã thử hoặc Google. Kiểm tra giao diện và cách tính điểm theo [README](../README.md).
2. Trong [Cloudflare Dashboard](https://dash.cloudflare.com/), mở **Turnstile → Add widget**. Đặt tên tùy ý, thêm hostname **iqviet.net** (không thêm giao thức, đường dẫn hoặc tên miền ảnh), chọn **Managed** và tạo widget. Lưu **Site key** và **Secret key** riêng. Xem [tài liệu tạo widget](https://developers.cloudflare.com/turnstile/get-started/widget-management/dashboard/).
3. Ở thư mục repo, sao lưu D1 trong thư mục được Git bỏ qua, kiểm tra danh sách rồi chạy migration. Bản 0008 thêm bình luận, thích, báo cáo, đề xuất. Bản 0009 thêm Tu vi vào tài khoản và truyện hiện có. Bản 0010 thêm hồ sơ Google, tính số bình luận hiện có và hỗ trợ góp ý toàn bài. Bản 0011 thêm chủ đề màu, mặc định xanh ngọc bích cho truyện cũ. Bản 0012 thêm cấu hình ảnh nền thư viện, mặc định chưa chọn ảnh. Không chạy lệnh seed trên production.

```powershell
New-Item -ItemType Directory -Force .wrangler/backups
npx wrangler d1 export DB --remote --config wrangler.production.jsonc --output ".wrangler/backups/tu-tien-$(Get-Date -Format yyyyMMdd-HHmmss).sql"
npx wrangler d1 migrations list DB --remote --config wrangler.production.jsonc
npx wrangler d1 migrations apply DB --remote --config wrangler.production.jsonc
```

4. Chỉ xác nhận khi đúng D1 `tu-tien`. Tệp sao lưu chứa thông tin riêng của tài khoản. Giữ ở nơi an toàn. Khi migration đã thành công, chạy từng lệnh bên dưới. Nhập **Site key** cho lệnh đầu, **Secret key** cho lệnh tiếp theo. Chỉ Site key được đưa vào HTML. Không thêm khóa vào Git.

```powershell
npx wrangler secret put TURNSTILE_SITE_KEY --config wrangler.production.jsonc
npx wrangler secret put TURNSTILE_SECRET --config wrangler.production.jsonc
npx wrangler deploy --config wrangler.production.jsonc
```

5. Mở [thư viện](https://iqviet.net/tu-tien/), đăng nhập và thử trên một truyện. Mở biểu mẫu bình luận, đợi xác minh, gửi thử. Dùng tài khoản khác thử thích, bỏ thích và báo cáo. Trong **Biên tập**, admin xem hàng chờ và sửa ngưỡng cho truyện đang chọn. Xem **Tài khoản → Tu vi** để kiểm tra lịch sử điểm. Đăng xuất rồi đăng nhập lại để lấy tên và ảnh Google cho cả bình luận cũ và bảng xếp hạng. Email không hiển thị công khai.
6. Nếu chưa cấu hình đủ hai khóa hoặc Turnstile không xác minh được, production chặn việc gửi bình luận, trả lời, báo cáo và đề xuất. Đọc truyện, xem bình luận và thả tim truyện vẫn hoạt động. Kiểm tra hostname của widget và kiểm tra các tên khóa bằng `npx wrangler secret list --config wrangler.production.jsonc`.

Sau khi nâng cấp, theo dõi Requests và CPU time của Worker, Rows read và Rows written của D1. Trang đọc không tự tải bình luận, lịch sử hay bảng xếp hạng. Thao tác ghi có thể cập nhật nhiều hàng và chỉ mục. Đếm lượt truy cập HTML riêng sẽ chưa phản ánh số lần ghi khi người dùng tương tác.
