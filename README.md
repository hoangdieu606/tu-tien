# Tu Tiên

Tra cứu cảnh giới và nhân vật theo chương. Giai đoạn 1 gồm thư viện, tìm kiếm theo đầu tên có hoặc không dấu, đọc tiếp trên thiết bị, biểu đồ và hộp thoại nhân vật. Giao diện tiếng Việt, kết xuất trên Cloudflare Workers bằng Hono và TypeScript. Không cần tài khoản Cloudflare để thử local.

## Chạy trên máy

Dùng Node.js 22.19 trở lên (khuyến nghị Node 24) và npm. Trong thư mục repo trên nhánh main, lần đầu chạy:

```sh
git pull --ff-only origin main
npm ci
npm run setup:local
npm run dev
```

Mở [http://localhost:8787/tu-tien/](http://localhost:8787/tu-tien/). Nếu Wrangler chọn cổng khác, thay số cổng theo terminal và giữ phần `/tu-tien/`. Dừng bằng Ctrl+C. Khi không đổi dependency hoặc dữ liệu, lần sau chỉ cần `npm run dev`.

- `npm ci` cài theo lockfile và sao chép các bộ chữ phục vụ nội bộ.
- `npm run setup:local` chạy lần lượt `npm run db:migrate:local` và `npm run db:seed:local`. D1 local lưu ở `.wrangler/state`. Nhập lại sẽ thay các bản ghi nhân vật theo chương của bộ mẫu. Không dùng lệnh này cho dữ liệu biên tập riêng.
- `npm run build` kiểm tra kiểu và chạy Wrangler dry-run. `npm test` tự chạy build, tạo D1 tạm, kiểm tra API và cache. Bộ kiểm thử giao diện dùng Chromium ở `/usr/bin/chromium` hoặc biến `CHROMIUM_PATH` trỏ tới Chrome/Chromium. Nếu thiếu trình duyệt, phần giao diện sẽ báo bỏ qua.

## Thử nhanh

1. Tìm “pham nhan”. Mở chương 1. Chương trước bị vô hiệu hóa và dải cảnh giới phía sau hiển thị “???”.
2. Chọn chương 5. Nhấn “+4” trên điện thoại hoặc “+3” trên máy tính trong nhóm chưa xác định. Nhấn một nhân vật để xem ghi chú. Kiểm tra “Hiện tất cả” rồi ẩn lại.
3. Mở chương 28 để xem dấu đột phá và chương 58 để so sánh hai tầng. Chương 64 là cuối phần đã nhập. Về thư viện và tải lại trang để thử “Đọc tiếp” và “Lịch sử”.
4. API đọc tại `/tu-tien/api/stories?q=pham`, `/tu-tien/api/stories/pham-nhan-tu-tien/chapters/5` và `/tu-tien/api/stories/pham-nhan-tu-tien/major-realms`. API cuối chỉ lấy danh mục khi người đọc yêu cầu hiện tất cả.

## Phạm vi dữ liệu

Phàm Nhân Tu Tiên của Vong Ngữ, 64 chương mở đầu. [Bản tiếng Trung dùng để đối chiếu số chương](https://github.com/BreakFree003/fanrenxiuxianzhuan/tree/498ba35104d09bd423c94054a2567e9e63f134b7/data/chapters). Tiêu đề ngắn và ghi chú tiếng Việt do dự án biên soạn, không chứa nguyên văn truyện. Mỗi chương có source_ref. Thứ tự đại cảnh giới tham khảo chương 127. Phàm nhân là điểm xuất phát của biểu đồ. Bìa và phong cảnh là minh họa tạo riêng.

Danh sách chọn lọc nhân vật có mặt trong các cảnh, có thể còn thiếu vai phụ hoặc khác cách phiên âm giữa các bản dịch. Tầng công pháp dùng làm mốc theo thông tin đã xác nhận đến chương đó. Không suy ra tu vi từ võ công. “Chưa xác định” nghĩa là chưa đủ căn cứ để xếp tầng. Dữ liệu hư cấu dùng kiểm tra biểu đồ đông người và nhiều mốc chỉ nằm trong tests/fixtures.

## Phạm vi triển khai

Chưa triển khai lên iqviet.net. Cấu hình D1 đang dùng ID local-only. Cần cấu hình D1 thật, kiểm tra route chồng lấn và đo CPU trên Cloudflare trước khi triển khai. Không có thay đổi DNS hoặc cấu hình site gốc. Xem [AGENTS.md](AGENTS.md) và [thiết kế Tu vi](docs/tu-vi.md) cho các giai đoạn sau.
