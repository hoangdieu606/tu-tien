# Bình luận, kiểm duyệt và Tu vi

Áp dụng [0008_community.sql](../migrations/0008_community.sql) rồi [0009_cultivation.sql](../migrations/0009_cultivation.sql) và [0010_profiles_and_discussion.sql](../migrations/0010_profiles_and_discussion.sql) trước khi triển khai. Xem [Turnstile và cách nâng cấp](cloudflare.md#cong-dong) và [cách thử trên máy](../README.md). Không nhập lại dữ liệu và không chạy lại migration bằng tay.

## Cách tính

Một tài khoản có một số dư chung trên tất cả truyện. Thời điểm lưu bằng giây UTC, ngày tính thưởng dùng giờ Việt Nam, từ 00 giờ đến trước 00 giờ hôm sau. Người dùng không bị trừ điểm khi vắng mặt.

| Hoạt động | Điểm | Điều kiện |
| --- | ---: | --- |
| Đăng nhập | +10 | Một lần mỗi ngày. Phiên qua nửa đêm được tính khi máy chủ xác thực phiên ở ngày mới |
| Bình luận hoặc trả lời | +5 | Tối đa 5 lần được tính mỗi ngày trên toàn thư viện |
| Được tài khoản khác thích bình luận | +2 | Tối đa 10 lượt được tính mỗi ngày. Không cho tự thích |
| Đề xuất sửa bài | +50 | Chỉ khi admin khác duyệt |
| Bỏ thích | −2 hoặc 0 | Chỉ thu hồi khoản đã thưởng cho lần thích đó |
| Xóa bình luận | Tùy khoản gốc | Thu hồi điểm viết và các lượt thích còn hiệu lực của bình luận, giữ câu trả lời và điểm của chúng |

Tim xếp hạng truyện và người bấm thích không nhận điểm. Hoàn điểm không trả lại suất trong ngày. Khi thích lại, hệ thống tạo lượt mới và kiểm tra lại hạn mức. Nếu khoản gốc không được thưởng, xóa sau nhiều ngày cũng không trừ điểm.

## Cảnh giới

- Mỗi truyện bắt đầu với Phàm Nhân 0 điểm rồi lần lượt theo danh sách đại cảnh giới đã xuất bản. Các mốc mặc định kế tiếp là 15, 50, 120, 250, 500, 950, 1700, 2900, 4800. Nếu còn bậc, nhân mốc trước với 1,5 và làm tròn lên. Ngoài truyện dùng bộ mặc định từ Luyện Khí đến Độ Kiếp.
- Admin có thể đặt ngưỡng điểm trong **Biên tập** theo truyện đã chọn. Mốc đầu từ 10 đến 20, các khoảng sau tăng dần. Lưu cả dãy tại `guides.thresholds`, kiểm tra revision. Khi thêm, bớt, đổi tên hoặc đổi thứ tự đại cảnh giới, dãy tùy chỉnh trở về mặc định để tránh gán nhầm. Số dư và lịch sử được giữ nguyên.
- Bình luận hiển thị cấp trong truyện, tên và ảnh từ lần đăng nhập Google gần nhất. Khi thiếu thông tin, dùng “Đạo hữu #…” và chữ cái. **Tài khoản → Tu vi** mở hồ sơ. Thanh tiến độ tính trong khoảng giữa hai mốc. Khi có điểm mới vượt ngưỡng, hồ sơ thông báo đột phá một lần vào lần mở tiếp theo. Người đã bật giảm chuyển động chỉ thấy chữ tĩnh.
- Lịch sử riêng hiển thị 15 sự kiện mỗi trang. Top 10 toàn thư viện chỉ tải khi mở, xếp tổng điểm giảm dần rồi mã tài khoản tăng dần. Chỉ tài khoản đăng nhập được xem danh xưng, điểm và cấp mặc định. Không đưa email hoặc thông tin đơn biên tập vào giao diện cộng đồng.

## Giao dịch và bảo vệ dữ liệu

- Dùng lại tài khoản Google trong `editors` và cookie HttpOnly của `editor_sessions`. Không tính điểm từ dữ liệu trình duyệt, cookie gợi ý hoặc HTML dùng chung. `login_day` được so sánh với ngày hiện tại trong truy vấn xác thực phiên. Việc chuyển ngày chỉ ghi một lần.
- Ghi sự kiện nguồn bằng D1 batch. Trigger SQLite kiểm tra hạn mức, thêm `point_events` và cập nhật `editors.total_points` cùng giao dịch. Mỗi sự kiện có `event_key` duy nhất. Khi trừ, thêm khoản đối ứng có `reverses_id` duy nhất. Không chỉnh sửa hay xóa lịch sử. Không cấp điểm hồi tố cho tương tác cũ.
- `comments` liên kết theo slug, tự chuyển khi đổi URL. Xóa mềm lưu thời gian và người xử lý. `comment_likes` có tối đa một lượt đang hoạt động cho mỗi cặp tài khoản và bình luận. Bỏ thích phải chỉ đúng ID của lần thích. Mỗi bình luận, lượt thích và đề xuất có khóa thao tác theo người gửi.
- Báo cáo và đề xuất mặc định chờ duyệt. Tác giả hoặc admin được xóa bình luận. Chỉ admin được xử lý hàng chờ. Góp ý toàn bài do admin áp dụng thủ công. Duyệt góp ý chỉ cập nhật trạng thái và điểm. Duyệt đề xuất sửa mô tả kiểu cũ yêu cầu đúng revision, đúng truyện còn xuất bản và khác người gửi. Nội dung, trạng thái, revision và điểm thay đổi cùng giao dịch. Bản đã lỗi thời phải gửi lại. Xóa mềm truyện ẩn cả phần thảo luận, khôi phục truyện sẽ hiển thị lại.
- Trên production, Worker xác minh Turnstile theo hostname và action cho bình luận, trả lời, báo cáo và đề xuất. Trong 60 giây, mỗi tài khoản được gửi tối đa 6 bình luận tính cả trả lời, 5 báo cáo, 3 đề xuất và 30 lượt thích bình luận. Đây là giới hạn thao tác, tách riêng với giới hạn điểm. Mỗi tài khoản báo cáo một lần cho mỗi bình luận.

## API

Tiền tố `/tu-tien/api/community/`. Mọi phản hồi dùng `private, no-store`. Các yêu cầu POST cần phiên và Origin cùng trang. Chỉ gửi nội dung dạng văn bản, phía trình duyệt hiển thị bằng textContent. Nội dung spoil cũ nằm trong JSON bình luận, chỉ hiện trên giao diện khi người đọc bấm xem.

| Phương thức | Đường dẫn | Công dụng |
| --- | --- | --- |
| GET | `comments/:slug?before=…&parent=…` | count là tổng số bình luận và trả lời chưa xóa. Mỗi trang 10 mục mới nhất trước ID đã chọn. Bỏ parent để lấy bình luận gốc |
| POST | `submit/comment`, `submit/report`, `submit/suggestion` | Gửi nội dung kèm slug, key, body và token Turnstile. Bình luận có spoiler và parent tùy chọn. Báo cáo có id. Đề xuất toàn bài gửi scope=story. Đề xuất cũ có position tính từ 0 và revision |
| POST | `comment/like`, `comment/unlike`, `comment/delete` | Dùng id bình luận. Thích thêm key, bỏ thích thêm likeId |
| POST | `profile` | Hồ sơ và lịch sử theo slug, chuỗi rỗng cho bộ mặc định. Có thể gửi before để lấy trang cũ hơn |
| GET | `leaders` | Top 10 toàn thư viện |
| GET, POST | `queue`, `review` | Admin lấy danh sách chờ bằng GET, xử lý bằng POST |
| GET, POST | `thresholds/:slug` | Admin xem và lưu ngưỡng theo revision |

Đối soát khi cần bằng truy vấn chỉ đọc sau. Kết quả đúng là không có dòng nào. Chỉ chạy thủ công khi cần vì câu lệnh đọc toàn bộ lịch sử.

```sql
SELECT e.id, e.total_points, coalesce(sum(p.delta),0) AS ledger
FROM editors e LEFT JOIN point_events p ON p.user_id=e.id
GROUP BY e.id HAVING e.total_points<>coalesce(sum(p.delta),0);
```
