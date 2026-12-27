# Tra cứu cảnh giới và nhân vật tu tiên

## Trạng thái và quy trình

Chủ repo đã duyệt giai đoạn 1 và cho phép điều chỉnh thiết kế, dùng mẫu làm tham khảo. Phạm vi hiện tại là 64 chương đầu Phàm Nhân Tu Tiên. Chỉ thực hiện giai đoạn được duyệt. Tu vi mới ở bước thiết kế, chưa viết mã hoặc migration cho tính năng này.

- Kết thúc **mỗi giai đoạn**, chạy `npm run build` (kiểm tra TypeScript và đóng gói bằng Wrangler ở chế độ dry-run), chạy kiểm thử liên quan, ghi rõ kết quả và phần chưa kiểm chứng. Hướng dẫn test local từ thư mục gốc với lệnh cụ thể, URL, thao tác và kết quả mong đợi. **Dừng chờ duyệt** trước khi chuyển giai đoạn.
- Dùng checkout hiện có. Giữ nguyên mẫu. Tại thời điểm khảo sát, repo có `README.md` và `mau.html` ở gốc. Nếu sau này có `docs/mau.html`, ưu tiên bản trong docs.
- Phát triển bằng D1 local. Không tự chạy migration từ xa, triển khai Worker, sửa DNS, cache toàn miền hay cấu hình trang iqviet.net hiện hữu. Không commit bí mật. Dùng `wrangler secret put` cho production, bỏ qua `.dev.vars` và trạng thái Wrangler trong Git.

## Phạm vi và kiến trúc

- Tiếng Việt, ưu tiên điện thoại. Cloudflare Workers, Hono + TypeScript, SSR bằng `hono/jsx`. JavaScript thuần và CSS thuần qua Workers Static Assets. Không React, không ORM. D1 dùng SQL chuẩn bị sẵn với tham số bind, danh sách cho phép cho trường sắp xếp. R2 chỉ dành cho ảnh về sau. Hiện dùng chữ cái đầu, chưa có tải ảnh hay app di động.
- Cấu hình dự kiến `workers_dev = false`, route `iqviet.net/tu-tien*`. Chuẩn hóa đúng `/tu-tien` thành `/tu-tien/`. Chỉ xử lý tiền tố `/tu-tien/`. Wildcard còn khớp các đường dẫn như `/tu-tien-khac`, nên phải kiểm tra route đang dùng và chuyển nguyên yêu cầu ngoài phạm vi về origin. Nếu có Worker khác trùng phạm vi, dừng triển khai để thống nhất cách tách route. Không dùng fallback SPA.
- HTML và JSON gọi cùng hàm nghiệp vụ, dùng chung quy tắc lọc và quyền. Không gọi HTTP nội bộ khi SSR. API có kiểu dữ liệu trả về rõ ràng, lỗi nhất quán, giới hạn kích thước và phân trang để app sau này dùng lại.

### Cấu trúc thư mục dự kiến

Tạo dần theo giai đoạn, tránh tạo sẵn thành phần chưa dùng.

| Đường dẫn | Trách nhiệm |
| --- | --- |
| `wrangler.jsonc`, `package.json`, `package-lock.json`, `tsconfig.json` | Route, binding, assets, lệnh npm và JSX |
| `src/index.tsx`, `src/env.ts` | Worker, Hono, tiền tố chung và kiểu binding |
| `src/routes/{pages,api,auth,admin}/` | HTTP, kiểm tra đầu vào và phản hồi theo nhóm |
| `src/views/` | Layout, trang, dải cảnh giới, thẻ nhân vật và hộp thoại JSX |
| `src/services/`, `src/db/` | Quy tắc nghiệp vụ, lọc theo chương, kiểu dữ liệu và truy vấn D1 |
| `src/middleware/` | Cache, xác thực, phân quyền, chống lạm dụng |
| `public/tu-tien/assets/` | CSS, JS và tài nguyên tĩnh công khai. Chỉ phục vụ thư mục public |
| `migrations/`, `data/`, `scripts/` | Migration SQL đánh số, dữ liệu tra cứu đã kiểm chứng, công cụ kiểm tra và nhập lặp không trùng |
| `tests/`, `tests/fixtures/`, `docs/` | Test API, giao diện, dữ liệu hư cấu riêng cho test và quy ước biên tập |

### Trang và API

| Trang | API đọc tương ứng dưới `/tu-tien/api/` |
| --- | --- |
| `/tu-tien/` | `stories?q=…&after=…` |
| `/tu-tien/:truyen/chuong/:so` | `stories/:truyen/chapters/:so` |
| Nút “Hiện tất cả” | `stories/:truyen/major-realms`, chỉ tên và thứ tự các đại cảnh giới |
| `/tu-tien/:truyen/nhan-vat/:ten?den=:so` | `stories/:truyen/characters/:ten?den=:so` |
| Bình luận dưới trang chương hoặc nhân vật | `comments` với đích, mốc đọc, con trỏ ID và ID cha khi xem trả lời |

Slug truyện và nhân vật ổn định, không dấu. URL chương dùng số chương của bản đối chiếu. Chỉ gửi số chương cần cho điều hướng, không gửi tiêu đề hay nội dung chương sau. Không tải trước chương kế. Trang quản trị dưới `/tu-tien/admin/`.

## Mô hình D1 đề xuất

Mọi thay đổi cấu trúc qua migration mới. Dùng khóa chính số nguyên trừ khi ghi khác, khóa ngoại, ràng buộc duy nhất và CHECK trạng thái. Thời gian lưu UTC. Các cột dưới đây là phần cốt lõi. Chỉ tạo bảng khi giai đoạn cần đến.

| Bảng | Cột chính và chỉ mục |
| --- | --- |
| stories | id, slug duy nhất, title, author, search_key, intro, edition, status. Index (status, search_key, id) cho tìm theo tiền tố đã chuẩn hóa tiếng Việt |
| chapters | id, story_id, number, title, source_ref, status, updated_at. Duy nhất (story_id, number), index (story_id, status, number) để tìm chương đã xuất bản trước/sau |
| major_realms | id, story_id, position, name. Duy nhất (story_id, position) |
| realms | id, story_id, major_id, rank, name. rank là thứ tự toàn truyện gồm cả tiểu cảnh giới. Duy nhất (story_id, rank), index (major_id, rank) |
| characters | id, story_id, slug, name, importance, is_main, image_key nullable. Duy nhất (story_id, slug) |
| appearances | story_id, chapter_id, character_id, realm_id nullable, is_breakthrough, source_note. Khóa chính (chapter_id, character_id), index (chapter_id, realm_id), (character_id, chapter_id) và (realm_id) |
| character_summaries | story_id, character_id, from_number, summary, source_ref. Khóa chính (character_id, from_number) để lấy bản gần nhất đến mốc đọc |
| users | id, google_sub duy nhất, display_name, role, status, created_at. Mặc định là người dùng thường |
| sessions | token_hash làm khóa, user_id, expires_at. Index user_id và expires_at để thu hồi và dọn phiên |
| comments | id tăng dần, user_id, chapter_id hoặc character_id, parent_id, visible_from, body, is_spoiler, status, created_at. Index theo từng đích (đích, parent_id, status, id), (parent_id, status, id) và user_id |
| reports | id, user_id, comment_id, reason, status, created_at, reviewed_by. Duy nhất (user_id, comment_id), index (status, id) và comment_id |
| suggestions | id, user_id, story_id, chapter_id, character_id, proposed_change, source_ref, status, reviewed_by, reviewed_at, created_at. Index (status, id), (story_id, status, id) và (user_id, id) |

- Ràng buộc khóa ngoại ghép với story_id và khóa duy nhất tương ứng ở bảng cha để tránh ghép sai truyện. Số chương quyết định trình tự, ID nội bộ có thể được nhập không theo thứ tự. Mỗi lần xuất hiện ghi trạng thái cuối chương. Chưa rõ cấp bậc thì để NULL, hiển thị riêng “Chưa xác định”, không tính vào mốc cao nhất. Chỉ đánh dấu đột phá khi chương có bằng chứng, không suy ra thời điểm từ hai lần xuất hiện cách nhau.
- Bình luận có đúng một đích, trả lời phải cùng đích và không hiện sớm hơn bình luận cha. Với trang nhân vật, lọc theo visible_from. Đề xuất có thể nhắm đến chương, nhân vật hoặc lần xuất hiện. Kiểm tra đích và dữ liệu thay đổi trước khi ghi. Chỉ bản đã duyệt mới cập nhật dữ liệu công khai.

Các thay đổi D1 dự kiến cho [Tu vi](docs/tu-vi.md) gồm users.total_points, comments.deleted_at, comment_likes, point_events, cultivation_thresholds và reading_progress. Tạo migration ở đúng giai đoạn. Không cộng điểm vào dữ liệu truyện hoặc tải lịch sử điểm trong HTML công khai.

## Quy tắc giao diện và tránh tiết lộ nội dung

- Theo CSS cuối cùng của mẫu. Khung giữa tối đa 720 px, lề ngang 16 px, nền xanh đậm #14203a có quầng sáng #3d5599, thẻ #1d2d4f bo 14 px, viền #3b5080, chữ #e9eefb, chữ phụ #9fafd0. Tiêu đề Noto Serif, nội dung Be Vietnam Pro có font dự phòng. Giữ focus bàn phím, giảm chuyển động theo hệ thống và hỗ trợ đóng hộp thoại.
- Trang chủ có danh sách, tìm có/không dấu, trạng thái không có kết quả và “Đọc tiếp”. Lưu số chương theo slug truyện trong localStorage sau khi mở thành công. Không ghi đè tiến độ khi chỉ xem trang chủ. Nếu bộ nhớ bị chặn vẫn đọc và điều hướng được.
- Trang chương theo thứ tự tiêu đề, mô tả, dải đại cảnh giới chỉ chữ đánh số cuộn ngang, nút hiện/ẩn, điều hướng trước/chọn/sau, biểu đồ, bình luận. Tự cuộn dải đến mốc cao nhất **của chương** màu vàng #eac46f, mốc thấp hơn xanh ngọc #73d6bd, phía sau là “???”. Mặc định chỉ gửi vị trí trống cho mốc sau. Khi người đọc bấm “Hiện tất cả” mới lấy danh mục tên, không lấy diễn biến hay nhân vật tương lai.
- Biểu đồ chỉ có người xuất hiện trong chương, xếp cao xuống thấp. Hiện 5 mốc có người từ trên xuống, mốc trống ở giữa là một dòng nét đứt không tính vào 5. Có nút mở/thu các mốc thấp hơn nếu còn. Mỗi mốc hiện 4 người trên màn hình ≤480 px, 5 người ở màn hình lớn hơn. “+N” mở phần còn lại của riêng mốc đó. Ưu tiên nhân vật chính, tiếp đến người vừa đột phá, sau đó độ quan trọng giảm dần, cuối cùng ID để ổn định thứ tự.
- Bấm nhân vật mở tóm tắt theo chương. Từ giai đoạn 2 thêm liên kết hồ sơ mang mốc đọc hiện tại. Hồ sơ chỉ hiển thị tóm tắt và lịch sử đến mốc đã mở. Nếu thiếu mốc thì bắt đầu tại lần xuất hiện đầu tiên đã công bố, cho phép chủ động chuyển mốc. Không đưa thông tin tương lai vào HTML, JSON, metadata, JS, tệp seed công khai hay thuộc tính ẩn. Không nhúng toàn bộ dữ liệu như bản mẫu.

## Hiệu năng, cache và SEO

- Mục tiêu CPU 10 ms mỗi request trên gói miễn phí. Khi cache trượt, dự kiến 1 truy vấn cho danh sách, 3–4 cho chương (thông tin và điều hướng, lần xuất hiện kèm nhân vật và tóm tắt, các mốc cần hiển thị, dải đại cảnh giới), 2–3 cho hồ sơ. Không truy vấn theo từng người. Dùng JOIN, truy vấn có giới hạn và D1 batch khi phù hợp. Kiểm tra kế hoạch truy vấn, số hàng đọc, số truy vấn và CPU thực tế khi có môi trường đo. Không dùng thời gian local để cam kết CPU production.
- Cache HTML công khai bằng Cache API với TTL ban đầu 5 phút, khóa theo đường dẫn và tham số đã chuẩn hóa có ảnh hưởng nội dung, đặc biệt là mốc đọc. Bỏ qua tìm kiếm tự do, phản hồi có cookie riêng, lỗi, bản nháp, trang quản trị và xác thực. Không nhúng dữ liệu phiên, tiến độ hay bình luận vào HTML dùng chung. Tải bình luận riêng qua API. Khi xuất bản hoặc sửa, vô hiệu hóa trang liên quan, TTL giới hạn thời gian còn bản cũ.
- Mỗi trang có title, description, canonical tuyệt đối dưới https://iqviet.net/tu-tien/ và chỉ dùng thông tin được phép tại mốc đọc. Noindex trang trống, kết quả tìm kiếm và biến thể lọc. Trả 404 cho tài nguyên không tồn tại. Sitemap tại `/tu-tien/sitemap.xml` chỉ liệt kê URL chuẩn có nội dung đã công bố. Không sửa robots.txt hoặc sitemap gốc.

## Kế hoạch thực hiện

### 1. Trang chủ, chương và dữ liệu Phàm Nhân Tu Tiên

- Khởi tạo Worker, D1 local, migration phần truyện, assets, API đọc, cache và SEO cơ bản. Hoàn thành trang chủ, điều hướng, dải cảnh giới, biểu đồ, hộp thoại tóm tắt và nhớ chương. Chưa hiển thị nút dẫn tới chức năng chưa làm.
- Đề xuất chọn **Phàm Nhân Tu Tiên** của Vong Ngữ, phần chính, không gộp Tiên Giới Thiên. Mục tiêu là bộ dữ liệu tra cứu trọn bộ, không sao chép văn bản truyện. Nếu quá dài, ưu tiên 1/5 đầu liên tục theo số chương của một bản đã đối chiếu. Chốt bản tham chiếu và cách đánh số trước khi nhập. Ghi nguồn theo chương, viết tóm tắt ngắn bằng lời riêng, xác minh nhân vật thực sự xuất hiện, cảnh giới và đột phá. Không dùng thông tin cuối truyện để điền ngược.
- Khi thiếu nguồn, nêu rõ phạm vi đã kiểm chứng và phần cần bổ sung, không bịa dữ kiện hoặc công bố chương rỗng như đã hoàn thành. Chỉ dùng dữ liệu hư cấu có nhãn riêng để kiểm thử, không trộn vào truyện thật. Tách dữ liệu khỏi migration, kiểm tra trùng, sai khóa, thứ tự cấp bậc và khả năng nhập lại.
- Dự kiến test local bằng `npm ci`, `npm run db:migrate:local`, `npm run db:seed:local`, `npm run build`, `npm test`, `npm run dev`. Mở `/tu-tien/` và `/tu-tien/pham-nhan-tu-tien/chuong/1` trên máy chủ Wrangler. Xác nhận lại lệnh và địa chỉ thực tế khi bàn giao.
- Kiểm thử ở 360, 390 và 1280 px. Kiểm tra tìm kiếm, đọc tiếp sau tải lại, chương đầu/cuối, mốc trống, hơn 5 mốc có người, nhóm đông, thứ tự ưu tiên, ẩn/hiện và hộp thoại. Kiểm tra cả phản hồi mạng khi cache trúng/trượt để bảo đảm không lộ chương sau.

### 2. Hồ sơ nhân vật và SEO

Thêm trang nhân vật, liên kết từ hộp thoại, API hồ sơ, lịch sử đột phá theo chương, sitemap và kiểm thử canonical/noindex. So sánh cùng nhân vật ở hai mốc đọc, cả khi mở trực tiếp và khi đã có cache.

### 3. Đăng nhập và quản trị chương

Google OpenID Connect, kiểm tra state, nonce và token, cookie phiên HttpOnly, Secure, SameSite, chống CSRF, Turnstile xác thực phía server và giới hạn tần suất. Kiểm tra quyền admin trên mọi route và API quản trị. Nhập chương, sao chép danh sách chương trước vào bản nháp, đặt lại cờ đột phá, sửa rồi duyệt xuất bản. Không tự ghi đè chương đích. Kiểm thử khách, người dùng và admin.

### 4. Bình luận, báo cáo và đề xuất

Bình luận riêng theo chương hoặc nhân vật, phân trang ID giảm dần bằng con trỏ, trả lời, ẩn spoil đến khi bấm xem. Thêm nút báo cáo và hàng chờ xử lý. Đề xuất sửa bắt đầu ở pending, admin duyệt hoặc từ chối có lưu người xử lý. Áp dụng thay đổi và trạng thái duyệt cùng giao dịch, xử lý cache. Kiểm thử chống spam, phân quyền, nội dung không an toàn, rò rỉ spoil và duyệt lặp.

### 5. Tu vi người dùng

Chỉ bắt đầu khi đăng nhập, bình luận và kiểm duyệt ở giai đoạn 3–4 đã chạy ổn, có kiểm thử đạt và chủ repo duyệt chuyển giai đoạn. Đọc [thiết kế D1 và kịch bản kiểm thử Tu vi](docs/tu-vi.md) trước khi viết migration. Thêm thao tác thích/bỏ thích và xóa mềm bình luận vào giai đoạn 4 để kiểm tra độc lập trước khi tính điểm.

- Một tổng điểm chung trên users, lịch sử bất biến trong point_events có khóa chống trùng. Server xác minh sự kiện và tính ngày Asia/Ho_Chi_Minh. Đăng nhập +10 một lần/ngày, bình luận +5 tối đa 5 lần/ngày, nhận lượt thích từ người khác +2 tối đa 20 điểm/ngày, đề xuất được duyệt +50 một lần. Không thưởng người bấm thích hoặc tự thích. Không trừ vì nghỉ đăng nhập.
- Bỏ thích hoặc xóa bình luận phải hoàn đúng khoản đã cộng, kể cả khi sang ngày khác. Ghi sự kiện, cập nhật tổng và thay đổi nguồn trong cùng batch D1. Kiểm thử giới hạn ngày, cạnh tranh, thao tác lặp và trừ điểm.
- Bảng ngưỡng riêng theo truyện do quản trị viên chỉnh, bộ mặc định ngoài truyện. Hiện cảnh giới cạnh tên trong bình luận, tiến độ, số điểm còn thiếu và lịch sử trên trang cá nhân. Ẩn tên mốc vượt giới hạn đọc ngay tại server. Hiệu ứng “Đột phá” tôn trọng reduced motion. Bảng xếp hạng là tùy chọn sau khi luồng chính ổn định.

### 6. Kiểm chứng trước triển khai

Đo hiệu năng, rà index và cache, kiểm tra route, assets, SEO, giao diện điện thoại và quy trình migration, sao lưu, phục hồi. Báo cáo các giới hạn còn lại và dừng sau build, hướng dẫn test. Chỉ triển khai riêng khi chủ repo yêu cầu.
