# Tu vi người dùng · Thiết kế D1

> Bản lưu của kế hoạch ban đầu. Dự án đã chuyển sang toàn truyện. Khi bắt đầu Tu vi, thay liên kết tới chương bằng thứ tự mốc trong guides, bỏ reading_progress và quy tắc ẩn cảnh giới. Chưa triển khai tính điểm.

Chưa triển khai. Giai đoạn 4 chuẩn bị chức năng thích và xóa mềm. Sau khi đăng nhập, bình luận và kiểm duyệt ổn định mới viết migration, mã tính điểm và giao diện Tu vi ở giai đoạn 5.

## Dữ liệu và chỉ mục

Các khóa tham chiếu dùng FK. Thời điểm lưu số giây UTC. Dùng một thời điểm từ server cho cả batch. Ngày tính điểm tính theo Asia/Ho_Chi_Minh, từ 00:00 tới ngay trước 00:00 hôm sau, kể cả khi người dùng đổi múi giờ thiết bị.

| Bảng | Thiết kế |
| --- | --- |
| users | Thêm total_points INTEGER NOT NULL DEFAULT 0 CHECK ≥ 0. Một số dư cho mọi truyện. Nếu làm bảng xếp hạng, thêm index (status, total_points DESC, id) |
| comments | Thêm deleted_at nullable. Xóa mềm giữ ID, chủ sở hữu và liên kết trả lời, ẩn nội dung. Không xóa dây chuyền lịch sử điểm |
| comment_likes | id PK, comment_id, user_id người bấm, created_at, removed_at nullable, request_key UNIQUE. Mỗi lần thích mới là một ID mới. UNIQUE (comment_id, user_id) WHERE removed_at IS NULL. Index (user_id, created_at) |
| point_events | id INTEGER PK, event_key TEXT UNIQUE NOT NULL, user_id người nhận, actor_id người gây ra sự kiện, kind, delta INTEGER khác 0, day_vn TEXT YYYY-MM-DD, created_at, comment_id, like_id, suggestion_id, reverses_id FK point_events(id) UNIQUE nullable. CHECK loại, đích và giá trị hợp lệ. Index (user_id, kind, day_vn), (user_id, id DESC), (comment_id, id), (like_id) |
| cultivation_thresholds | id PK, story_id nullable, position, min_points INTEGER ≥ 0, major_id nullable, default_name nullable, updated_by, updated_at. Trong truyện dùng FK ghép (story_id, major_id) đến major_realms, ngoài truyện dùng default_name và cả hai ID NULL. CHECK hai trường hợp loại trừ nhau. UNIQUE (story_id, position), (story_id, min_points), (story_id, major_id) cho từng truyện. Bổ sung UNIQUE từng cột position và min_points WHERE story_id IS NULL vì SQLite cho phép nhiều NULL |
| reading_progress | PK (user_id, story_id), highest_opened_position nullable, last_chapter_number, updated_at. FK ghép đến major_realms(story_id, position) và chapters(story_id, number). Chỉ nâng mốc theo dữ liệu của chương thực sự mở. Không suy ra mốc từ số điểm |

## Sự kiện và tính nhất quán

| Sự kiện | Điểm | Khóa do server sinh | Điều kiện |
| --- | ---: | --- | --- |
| Đăng nhập | +10 | login/user/day_vn | Phiên xác thực hợp lệ, một lần/ngày, không trừ khi vắng mặt |
| Bình luận hoặc trả lời | +5 | comment/comment_id | Tối đa 5 lần mỗi ngày trên toàn site, chỉ tính bình luận hợp lệ đã đăng |
| Nhận lượt thích | +2 | like/like_id | Người nhận là tác giả, khác người bấm. Tối đa 10 lượt được thưởng/ngày, tổng 20 điểm |
| Đề xuất được duyệt | +50 | approval/suggestion_id | Chi trả cho người gửi khi admin chuyển pending sang approved đúng một lần |
| Hoàn điểm | Đối dấu khoản gốc | reverse/original_event_id | Mỗi khoản dương chỉ được đảo một lần, bất kể lý do |

- Chỉ server tra phiên, người nhận, trạng thái, thời gian, hạn mức, giá trị điểm và quyền admin. Chống CSRF, giới hạn tần suất. Mỗi yêu cầu tạo nội dung cần khóa thao tác duy nhất theo tài khoản để retry không sinh hai đối tượng. Lượt thích gắn với một lần kích hoạt, bỏ thích phải chỉ đúng ID đang hoạt động. Không cộng cho người bấm.
- Dùng D1 batch nguyên tử gồm cập nhật nguồn có điều kiện và INSERT … SELECT từ nguồn vừa đổi với kiểm tra quota ngay trong câu lệnh. Gắn ID thao tác vào nguồn để retry hôm sau không tính lại sự kiện từng vượt trần. ON CONFLICT(event_key) DO NOTHING. Dùng trigger AFTER INSERT trên point_events cập nhật users.total_points bằng delta ngay trong batch, chỉ chạy khi có dòng mới. Nếu bất kỳ bước nào lỗi thì rollback cả batch. Không đọc tổng về Worker rồi ghi đè.
- Khi bỏ thích, tìm khoản thưởng của chính lượt thích đó. Khi xóa bình luận, đảo cả khoản tạo bình luận và mọi khoản nhận thích còn hiệu lực của nó, vô hiệu hóa lượt thích đang hoạt động. INSERT … SELECT theo comment_id, loại các sự kiện đã đảo, không đảo khoản của bình luận trả lời còn tồn tại. Lưu reverses_id và delta bằng số đối của khoản gốc, kể cả khi trừ sang ngày khác. Xóa lại, bỏ thích đồng thời, tự thích hoặc khoản chưa được thưởng không làm giảm thêm.
- Quy ước đề xuất chống lặp thưởng: hạn mức đếm các khoản dương đã cấp trong ngày, đảo điểm không trả lại suất. Thích lại hợp lệ có ID mới, chỉ được thưởng khi còn suất. Không thưởng bù cho bình luận hay lượt thích trước khi bật tính năng. Đăng nhập hằng ngày tính ở lần dùng phiên hợp lệ đầu tiên kể cả khi phiên Google còn hiệu lực. Không cấp điểm từ GET HTML có cache.
- Lịch sử chỉ thêm, không sửa/xóa. Đối soát tổng với SUM(delta) theo người dùng trong tác vụ quản trị, không tính lại mỗi lần xem trang. Đọc lịch sử theo id giảm dần có giới hạn. Dùng truy vấn theo tập cho tên và tổng của tác giả trong một trang bình luận.

## Ngưỡng và hiển thị

Mốc xuất phát 0 điểm. Ví dụ ngưỡng tích lũy 0, 15, 50, 120, 250, 500, 950, 1700, 2900, 4800. Đăng nhập và viết một bình luận đạt mốc đầu ngay ngày thứ nhất, chỉ đăng nhập thì ngày thứ hai. Admin sửa cả dãy theo truyện trong một batch, kiểm tra bắt đầu từ 0, đúng thứ tự cảnh giới, không trùng và khoảng cách tăng dần. Điều chỉnh ngưỡng không sửa số dư hay lịch sử. Tra ngưỡng cao nhất không vượt tổng điểm. Bộ ngoài truyện có tên riêng trung tính, không lấy tên mốc từ truyện chưa đọc.

- Trong bình luận, đặt huy hiệu cạnh tên. Lọc theo **người xem**, kể cả khi tác giả có cấp cao hơn. Nếu cấp vượt mốc được phép, chỉ trả “???” và số thứ tự, không gửi tên thật trong JSON, HTML, aria-label, thông báo hay lịch sử. Ẩn cả tên mốc kế nếu chưa mở. Không hạ sai cấp thực của tác giả.
- Sau khi mở chương, yêu cầu riêng có xác thực ghi tiến độ, server tự tra mốc cao nhất từ chương công khai. Không nhận rank tùy ý từ trình duyệt. Khách chỉ thấy tới mốc chương đang xem, khi chưa rõ dùng “???”. Nút chủ động hiện danh mục ở giai đoạn 1 không tự mở huy hiệu hoặc dữ liệu chương sau. HTML công khai tiếp tục cache độc lập. API cá nhân và phản hồi cá nhân hóa dùng private, no-store.
- Trang cá nhân hiển thị tổng điểm, thanh tiến độ giữa hai ngưỡng, điểm còn thiếu, lịch sử cộng/trừ và lý do. Ở mốc cuối hiển thị hoàn tất, không chia cho 0. Khi sự kiện mới đưa người dùng vượt ngưỡng, thông báo “Đột phá” một lần, kể cả vượt nhiều mốc. Với prefers-reduced-motion chỉ hiện chữ tĩnh. Không phát lại khi tải trang, trừ điểm hoặc thay ngưỡng.
- Tùy chọn bảng xếp hạng chung theo total_points DESC rồi id ASC. Phân trang theo cặp khóa, chỉ hiển thị tên công khai, huy hiệu mặc định và tổng. Không công khai lịch sử hoặc danh tính đăng nhập.

## Kiểm thử bắt buộc ở giai đoạn 5

1. Kiểm tra 16:59:59 UTC và 17:00:00 UTC, qua tháng/năm, phiên kéo dài và nhiều ngày vắng mặt.
2. Gửi đồng thời 6 bình luận và 11 lượt thích hợp lệ trên nhiều truyện, chỉ nhận 25 và 20 điểm. Kiểm tra tự thích, người bấm và người nhận riêng biệt.
3. Retry cùng thao tác, retry qua ngày, hai admin duyệt đồng thời, giao dịch lỗi giữa chừng. Tổng phải khớp lịch sử sau từng trường hợp.
4. Bỏ thích, thích lại, xóa sau khi bỏ thích, xóa hai lần, xóa đồng thời với bỏ thích, xóa sang ngày khác, xóa khoản vượt trần, giữ trả lời còn hiệu lực.
5. Một số dư, hai bảng ngưỡng khác nhau, thay ngưỡng, mốc cuối, cấp ẩn qua cache và API, thông báo vượt nhiều mốc và reduced motion.
