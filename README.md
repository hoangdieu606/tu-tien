# Tu Tiên

Tra cứu hệ thống cảnh giới và hành trình đột phá của nhân vật chính theo **từng bộ truyện**. Trang chủ hiển thị thư viện. Tìm theo tên có hoặc không dấu rồi chọn truyện để xem biểu đồ và hệ thống cảnh giới.

[Hướng dẫn đăng nhập Google và cấu hình Cloudflare](docs/cloudflare.md)

[Phục vụ ảnh qua img.iqviet.net và kiểm tra số lượt gọi tài khoản](docs/cloudflare.md#anh-r2)

[Chuyển một lần từ localhost lên Cloudflare, bao gồm ảnh](docs/cloudflare.md#chuyen-thu-vien)

Sau khi áp dụng migration `0006_guide_aliases.sql`, admin có thể mở **Biên tập → Truyện → Đường dẫn** để đổi phần sau `/tu-tien/`. Dùng chữ thường không dấu, số và dấu gạch ngang. Bấm **Lưu và xuất bản**. Đổi tiêu đề không tự đổi URL của truyện đã lưu. Các liên kết cũ chuyển thẳng đến URL hiện tại, kể cả sau nhiều lần đổi. Lượt tim được giữ nguyên.

## Tim và xếp hạng

- Bấm biểu tượng trái tim trên thẻ truyện hoặc cạnh tiêu đề biểu đồ. Mỗi tài khoản Google có thể thả một tim cho mỗi truyện, bấm lại để bỏ. Thư viện sắp theo số tim giảm dần, cùng điểm thì xếp theo đường dẫn. Ba vị trí đầu có màu vàng, bạc và đồng. Tìm kiếm đánh số trong tập kết quả.
- Admin có thể đưa truyện vào thùng rác ở cuối tab **Truyện** rồi khôi phục từ **Thùng rác**. Truyện trong thùng rác không xuất hiện trong thư viện và API công khai. Đường dẫn được giữ chỗ, ảnh và lượt tim được giữ lại.
- Bản cộng đồng cần migration 0008 đến 0010. Xem [cách bật Turnstile trên Cloudflare](docs/cloudflare.md#cong-dong). Khi chưa có Google, dùng mã do `npm run admin:local` cấp trên localhost.

## Nâng cấp hoặc chạy lần đầu

Dùng Node.js 22.19 trở lên, khuyến nghị Node 24. Trong thư mục repo trên nhánh main:

```sh
git pull --ff-only origin main
npm ci
npm run setup:local
npm run dev
```

Mở [trang chủ](http://localhost:8787/tu-tien/) hoặc [Phàm Nhân Tu Tiên](http://localhost:8787/tu-tien/pham-nhan-tu-tien). Nếu Wrangler chọn cổng khác, thay cổng theo terminal. Dừng bằng Ctrl+C. Các lần tiếp theo chỉ cần `npm run dev`.

- Trang truyện mở sẵn tab **Nguyên Anh**. Chọn đại cảnh giới trên dải tab, vuốt dải tab để xem thêm. Biểu đồ tự co để hiển thị tất cả cờ trong chiều rộng điện thoại. Chạm vòng tròn để xem nhân vật, chạm cờ để xem thông tin về mốc đó.
- Cờ cuối hiển thị tên cảnh giới tiếng Việt và dòng **★ Đỉnh cao lúc này**. Cảnh giới của Hàn Lập có vòng sáng vàng. Cuộn xuống **Cảnh giới trong Phàm Nhân Tu Tiên** để xem đầy đủ 9 đại cảnh giới từ Luyện Khí đến Độ Kiếp và 31 tiểu cảnh giới. Đổi tab chỉ thay đổi biểu đồ. Số chương, sự kiện và nguồn cũ được giữ trong D1 để đối chiếu.
- `npm run setup:local` áp dụng migration vào D1 local, sau đó thêm truyện mẫu nếu chưa có. Khi nâng cấp, bước này chỉ bổ sung biểu đồ cho những đại cảnh giới trùng tên chưa có trường `stages`. Dữ liệu 64 chương cũ, các mục đã biên tập và danh sách cờ đã chủ động xóa vẫn được giữ. Nếu Wrangler hỏi xác nhận migration, kiểm tra dòng `Resource location: local` và nhấn Y để tiếp tục trên máy. Trang chương cũ chuyển hướng về trang truyện.
- `npm run build` kiểm tra kiểu và đóng gói dry-run. `npm test` tự chạy build và thử Worker, D1, cache, phân quyền, R2 với dữ liệu cô lập. Kiểm thử giao diện cần Chromium ở /usr/bin/chromium hoặc biến CHROMIUM_PATH trỏ đến Chrome/Chromium. Nếu thiếu, bộ kiểm thử báo bỏ qua phần trình duyệt.

## Bình luận, kiểm duyệt và Tu vi

1. Dưới biểu đồ, **Chi tiết cảnh giới** mở mặc định. Chọn **Bình luận** để viết trực tiếp. Số đếm gồm cả trả lời chưa xóa, chỉ hiện từ 2 trở lên. Mỗi lần tải tối đa 10 bình luận. Có trả lời, thích, bỏ thích, báo cáo và xóa. Chỉ tác giả và admin được xóa. Khi xóa bình luận gốc, câu trả lời còn lại vẫn đọc được.
2. Đăng nhập bằng mã editor cấp bởi `npm run admin:local` trong terminal thứ hai. Dùng một cửa sổ ẩn danh với mã admin để kiểm tra tài khoản khác. Mỗi mã chỉ dùng một lần. Local bỏ bước xác minh Turnstile.
3. Với tài khoản mới, đăng nhập rồi viết một bình luận để đạt 15 điểm. Mở **Tài khoản → Tu vi** để xem đột phá, tiến độ, lịch sử và Top 10. Trong thư viện, mở **Tài khoản → Tu vi** để xem theo bộ ngưỡng mặc định.
4. Mở **Tài khoản → Đề xuất sửa**, chọn bài và mô tả điều cần sửa. Trên trang truyện, bài hiện tại được chọn sẵn. Từ **Biên tập → Kiểm duyệt bình luận và đề xuất**, admin có thể duyệt, từ chối và xử lý báo cáo. Admin chọn **Mở bài**, chỉnh và lưu nội dung rồi **Duyệt góp ý** để cộng 50 điểm. Mô tả góp ý không tự thay thế nội dung. Admin đặt ngưỡng tại **Ngưỡng Tu vi của truyện đang chọn**.

## Ảnh nền trang chủ

Sau migration `0012_library_banner.sql`, đăng nhập admin và mở **Tài khoản → Biên tập** và bấm biểu tượng ảnh phong cảnh bên cạnh nút đăng xuất. Chọn ảnh điện thoại (đến 760 px, gợi ý 960 × 640) và máy tính (gợi ý 1920 × 480). Nếu chỉ có một ảnh, cả hai dùng chung ảnh đó. Chọn JPEG, PNG hoặc WebP tối đa 12 MB và 32 megapixel. Trình duyệt thu nhỏ và ưu tiên WebP trước khi tải lên R2, mỗi tệp sau xử lý tối đa 2 MB.

Chỉnh độ tối và vị trí cho từng ảnh, kiểm tra bản xem trước rồi bấm **Lưu giao diện**. Vị trí ngang hoặc dọc chỉ có tác dụng khi ảnh bị cắt theo chiều tương ứng. Bản xem trước mang tính minh họa vì khung thực tế phụ thuộc kích thước màn hình. **Khôi phục mặc định** rồi **Lưu giao diện** sẽ trả về nền chuyển sắc. Ảnh đã lưu vẫn còn trên R2. Sau lần triển khai đầu tiên, không cần deploy khi đổi ảnh.

## Thử biên tập trên máy

Để chọn màu riêng cho từng truyện, áp dụng migration `0011_story_theme.sql`, mở **Biên tập → Truyện → Chủ đề màu**, chọn **Xanh ngọc bích** hoặc **Vàng kim / Đồng cổ** rồi **Lưu và xuất bản**. Truyện cũ và mới mặc định dùng xanh ngọc bích. Các lần đổi màu sau không cần deploy.

Sau khi thiết lập D1, mở terminal thứ hai tại thư mục dự án, chạy:

```sh
npm run admin:local
```

1. Lệnh tạo hai mã ngẫu nhiên một lần, hết hạn sau 10 phút. Không chia sẻ mã. Mở [Biên tập](http://localhost:8787/tu-tien/admin) và nhập mã admin. Không cần tài khoản Google khi thử theo cách này.
2. Dùng mã editor ở cửa sổ ẩn danh. Tài khoản mới cần vào **Biên tập**, điền họ tên, tuổi, giới tính và lý do rồi bấm **Gửi đơn xin quyền**. Có thể chọn **Không muốn chia sẻ** ở mục giới tính. Đăng nhập không tự gửi đơn. Tải lại trang admin, mở **Quyền biên tập** để xem hồ sơ và phê duyệt. Tải lại cửa sổ ẩn danh để kiểm tra. Người đã được duyệt vẫn giữ quyền. Chạy lại lệnh để cấp mã mới.
3. Chọn truyện. Trong **Truyện** bạn có thể sửa thông tin chung và ảnh bìa. Trong **Cảnh giới** chọn đại cảnh giới, sửa mô tả, các tiểu cảnh giới hoặc thêm cờ. Mỗi biểu đồ có tối đa 6 cờ, mỗi cờ có tối đa 4 nhân vật.
4. Trong **Nhân vật**, bấm **+ Thêm nhân vật**, nhập tên, chọn cảnh giới trong nhóm tab phù hợp rồi bấm **Thêm nhân vật**. Có thể để trống **Thế lực** và **Mô tả** trong **Thông tin thêm**. Hai mục này thay đổi theo từng mốc và được ẩn trên hồ sơ khi để trống.
5. Chọn một nhân vật để sửa tên, **Đổi ảnh** hoặc **Gỡ ảnh** cho mọi mốc trùng tên trong truyện. Dùng ảnh công khai JPEG, PNG hoặc WebP tối đa 12 MB và 32 megapixel mà bạn có quyền sử dụng. Trình duyệt tự thu nhỏ thành ảnh tĩnh, ưu tiên WebP, tối đa 2 MB sau khi nén. Khi chưa có ảnh hoặc ảnh lỗi, vòng tròn lấy từ cuối của tên, chẳng hạn Hàn Lập hiện **Lập**. Trên biểu đồ, bấm vòng tròn để xem hồ sơ.
6. Bấm **Lưu và xuất bản** để ghi thay đổi. Khi chạy trên máy, dữ liệu được lưu ở D1 và R2 local. Bấm **Xem truyện** để kiểm tra. Mọi thay đổi đều thực hiện tại **Tài khoản → Biên tập**. Sau khi đăng nhập lại bằng Google, ảnh đại diện thay biểu tượng tài khoản. Tên và ảnh hiển thị cả trong bình luận cũ và bảng xếp hạng.
7. Nếu hai người sửa cùng phiên bản, người lưu sau sẽ được báo xung đột. Sao chép phần đang chỉnh rồi tải lại truyện trước khi thử lại.

## Thêm truyện bằng dữ liệu AI

1. Vào **Biên tập** và chọn **+ Thêm truyện mới** trong danh sách truyện. Gõ tên để tự tạo đường dẫn. Ví dụ, “Đường Đến Vân Đài” thành `duong-den-van-dai`. Bạn có thể sửa đường dẫn trước lần lưu đầu tiên. Nếu muốn tạo lại tự động, xóa nội dung ô đường dẫn rồi sửa tên truyện.
2. Điền thêm tác giả và nhân vật chính nếu biết để tránh nhầm tác phẩm. Bấm **Nhập từ AI → Sao chép prompt**. Dán vào công cụ AI bạn chọn. Khi chưa nhập tên, thay `[TÊN TRUYỆN]` trong prompt. Cung cấp tài liệu đối chiếu nếu AI thiếu thông tin.
3. Sao chép toàn bộ kết quả JSON vào **Dán JSON từ AI**. Có thể thử với [truyện mẫu hư cấu](docs/truyen-mau.json). Nếu có lỗi, gửi lại thông báo lỗi cho AI và yêu cầu trả lại toàn bộ JSON đã sửa. Trang không gọi dịch vụ AI và không cần khóa API.
4. Kiểm tra tên truyện và số lượng các mục. Bấm **Điền vào bản nháp** để xem hoặc sửa trong ba tab. Bản nháp nằm trong trình duyệt, có thể mất khi tải lại trang. Ảnh bìa được giữ, ảnh nhân vật có thể thêm sau. Kiểm tra nguồn, các mốc và nhân vật trước khi bấm **Lưu và xuất bản**. Website kiểm tra cấu trúc, không xác minh sự kiện trong truyện.

## Dữ liệu Phàm Nhân Tu Tiên

Theo chính truyện của Vong Ngữ, không gồm Tiên Giới Thiên. [Mục lục bản đối chiếu](https://github.com/BreakFree003/fanrenxiuxianzhuan/blob/498ba35104d09bd423c94054a2567e9e63f134b7/data/chapters.json). Dữ liệu gốc có liên kết dẫn chiếu và ghi chú tiếng Việt biên soạn riêng. Số chương lấy theo **tiêu đề**, có thể khác tên tệp hoặc bản dịch. Các mốc biểu thị chương ghi nhận sự kiện, không suy đoán tuổi hay ngày cụ thể. Biểu tượng được tạo riêng cho giao diện.

Nhóm nhân vật và mô tả trong tám tab đầu được chuyển từ mẫu [theme1.html](theme1.html) vào [data/han-lap.json](data/han-lap.json). Các nhóm này minh họa tương quan ở từng giai đoạn, chưa được đối chiếu độc lập từng nhân vật với nguyên tác. Tab Độ Kiếp giữ mốc phi thăng của bản hướng dẫn cũ. Dữ liệu hiển thị do D1 cung cấp. Chỉnh bản đã nhập qua trang Biên tập.

Giao diện dùng CSS và JavaScript thuần, phông chữ được phục vụ cùng trang. Phông thư pháp Ma Shan Zheng trong `public/tu-tien/assets/thu-phap` chỉ chứa các ký tự dùng cho cờ mẫu. Các ký tự khác dùng phông dự phòng của hệ điều hành.

| Mốc | Chương | Ghi chú |
| --- | --- | --- |
| Luyện Khí | 9 | Chương 7 đã có cảm giác khí, chương 9 xác nhận tầng một |
| Trúc Cơ | 215 | Chương 216 kể lại quá trình |
| Kết Đan | 386 | Đảo Tiểu Hoàn |
| Nguyên Anh | 636 | Lạc Vân Tông |
| Hóa Thần | 1253 | Nguyên Từ Thần Quang |
| Luyện Hư | 1523 | Chương 1524 xác nhận kết quả |
| Hợp Thể | 1757 | Kết thúc lần tiến giai |
| Đại Thừa | 2186 | Vượt tâm ma |
| Độ Kiếp | 2446 | Vượt kiếp và phi thăng |

[Chương 127](https://github.com/BreakFree003/fanrenxiuxianzhuan/blob/498ba35104d09bd423c94054a2567e9e63f134b7/data/chapters/0127.json) phân chia 5 bậc hạ, 3 bậc trung và cửa ải Độ Kiếp. [Chương 216](https://github.com/BreakFree003/fanrenxiuxianzhuan/blob/498ba35104d09bd423c94054a2567e9e63f134b7/data/chapters/0216.json) xác nhận Luyện Khí có 13 tầng. Quy ước giao diện tính 31 tiểu cảnh giới gồm 13 tầng và 3 kỳ mỗi bậc từ Trúc Cơ tới Hợp Thể. Đỉnh phong không tính riêng. Đại Thừa và Độ Kiếp không tách kỳ trong bảng này.

## Kiến trúc và môi trường thật

- Hono + TypeScript, HTML bằng hono/jsx, JS/CSS thuần, Workers Static Assets. API công khai tại `/tu-tien/api/stories?q=...&after=...` và `/tu-tien/api/stories/:slug`. D1 lưu một bản tổng quan trong guides cho mỗi slug. Mảng realms có thứ tự, kèm các tầng và mốc. Một truy vấn lấy bản hướng dẫn, Cache API theo URL và phiên bản, TTL 5 phút. HTML công khai không chứa thông tin tài khoản.
- Khi cài đặt lần đầu, sau khi tạo D1 và R2, chạy `npm run cloudflare:prepare` để kiểm tra và tạo cấu hình production. Xem [hướng dẫn](docs/cloudflare.md) trước khi chạy migration từ xa và triển khai. Dữ liệu local không tự đồng bộ lên Cloudflare.
- Đăng nhập thật dùng Google Identity Services. Tạo OAuth Web Client với JavaScript origin https://iqviet.net. Đặt GOOGLE_CLIENT_ID là client ID công khai và dùng `wrangler secret put ADMIN_EMAIL` cho email quản trị đã xác minh. Worker xác thực chữ ký Google, audience, issuer, thời hạn, sub và email đã xác minh. Quyền admin theo email chỉ cấp cho Gmail hoặc Workspace. Phiên 30 ngày tính từ lần đăng nhập bằng cookie HttpOnly. Chỉ admin có quyền duyệt biên tập viên. Mã local chỉ nhận trên máy loopback, không dùng cho production.
- Xem [AGENTS.md](AGENTS.md) trước khi thay đổi phạm vi. Quy tắc tính điểm và thiết kế D1 trong [Tu vi](docs/tu-vi.md).
