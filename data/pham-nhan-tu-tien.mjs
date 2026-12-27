// Nhóm nhân vật theo mẫu theme1.html, chỉ biểu thị mối liên hệ ở từng giai đoạn.
import stages from "./han-lap.json" with { type: "json" };
// Chương in ở tiêu đề khác với thứ tự tệp. Chỉ dùng thứ tự tệp cho đường dẫn đối chiếu.
const source =
  "https://github.com/BreakFree003/fanrenxiuxianzhuan/blob/498ba35104d09bd423c94054a2567e9e63f134b7/data/chapters/";
const phases = ["Sơ kỳ", "Trung kỳ", "Hậu kỳ"];
const entries = [
  [
    "Luyện Khí",
    9,
    9,
    "Dẫn linh khí vào cơ thể và luyện thành pháp lực. Mười ba tầng đầu tiên tạo nền móng cho việc tu luyện, đến tầng cuối mới chạm giới hạn của Luyện Khí.",
    "Ở Thần Thủ Cốc, Hàn Lập luyện khẩu quyết Mặc đại phu truyền cho. Chương 7 ghi nhận luồng khí đầu tiên, đến chương 9 xác nhận cậu đã luyện thành tầng một của Trường Xuân Công.",
    Array.from({ length: 13 }, (_, i) => "Tầng " + (i + 1)),
  ],
  [
    "Trúc Cơ",
    215,
    215,
    "Linh lực ngưng tụ thành dạng lỏng, tu sĩ bước qua cửa ải xây dựng đạo cơ. Việc tiến lên từ đây đòi hỏi tích lũy pháp lực và tìm cách vượt từng bình cảnh.",
    "Trong địa hỏa ốc của Hoàng Phong Cốc, Hàn Lập luyện đan và liên tiếp dùng Trúc Cơ Đan. Khi rời phòng, chàng đã là tu sĩ Trúc Cơ. Chương 216 kể lại quá trình phá cảnh.",
  ],
  [
    "Kết Đan",
    386,
    386,
    "Pháp lực ngưng thành kim đan trong đan điền. Tu sĩ có thể luyện và nuôi dưỡng pháp bảo bản mệnh, gắn sức mạnh của bảo vật với chính mình.",
    "Sau nhiều năm chuẩn bị ở Loạn Tinh Hải, Hàn Lập bế quan trên đảo Tiểu Hoàn. Dị tượng tụ linh trên đảo báo hiệu kim đan đã thành.",
  ],
  [
    "Nguyên Anh",
    636,
    639,
    "Kim đan hóa thành Nguyên Anh, mang hình hài thu nhỏ của người tu luyện. Nguyên Anh có thể rời thể xác khi gặp nguy hiểm, nhưng vẫn cần được bảo vệ.",
    "Tại Lạc Vân Tông trên dãy Vân Mộng, Hàn Lập vượt qua thử thách khi kết anh. Hai trưởng lão Nguyên Anh của tông môn đến chúc mừng sau khi dị tượng tan đi.",
  ],
  [
    "Hóa Thần",
    1253,
    1257,
    "Thần niệm phát triển, người tu luyện bắt đầu điều động nguyên khí trời đất trên phạm vi lớn. Linh khí thưa thớt ở Nhân giới trở thành trở ngại cho bước tiến tiếp theo.",
    "Hàn Lập khắc phục trở ngại khi tu luyện Nguyên Từ Thần Quang. Nhờ Nguyên Từ Sơn và đan dược hỗ trợ, chàng phá vỡ bình cảnh, bước vào Hóa Thần sơ kỳ.",
  ],
  [
    "Luyện Hư",
    1523,
    1527,
    "Khả năng cảm ứng và điều khiển nguyên khí trời đất tiến thêm một bậc. Người tu luyện ở Linh giới phải đối mặt với những lần thiên kiếp định kỳ.",
    "Trên Hắc Ẩn Sơn, nguyên khí hội tụ quanh động phủ, khiến các yêu vật gần đó chú ý. Chương 1523 tả dị tượng, chương 1524 xác nhận Hàn Lập đã vào Luyện Hư.",
  ],
  [
    "Hợp Thể",
    1757,
    1764,
    "Pháp lực và thân thể kết hợp chặt chẽ hơn. Khả năng điều khiển nguyên khí tăng mạnh, đưa tu sĩ vào hàng cường giả có sức ảnh hưởng tới cả một tộc.",
    "Trong lúc bế quan, Hàn Lập vận dụng sức mạnh các huyết mạch chân linh. Sau khi vượt qua bình cảnh, chàng trực tiếp cảm nhận sự thay đổi trong khả năng điều động nguyên khí.",
  ],
  [
    "Đại Thừa",
    2186,
    2190,
    "Bậc cao nhất trong ba cảnh giới bậc trung. Các tu sĩ Đại Thừa là trụ cột của những đại tộc ở Linh giới và chuẩn bị cho đại kiếp phi thăng.",
    "Sau khi chém tan tâm ma, Hàn Lập hấp thu nguyên khí trời đất để hoàn tất bước đột phá. Chàng trở thành một trong những tu sĩ Đại Thừa của nhân tộc.",
    [],
  ],
  [
    "Độ Kiếp",
    2446,
    2450,
    "Cửa ải cuối cùng trước khi rời Linh giới. Người tu luyện phải tự mình chống đỡ thiên kiếp phi thăng. Đây là một thử thách, không chia thành sơ, trung và hậu kỳ.",
    "Hàn Lập chủ động nghênh đón phi thăng chi kiếp ở chương 2445. Vượt qua thiên kiếp, chàng bước qua cánh cửa Tiên giới ở chương 2446, khép lại chính truyện.",
    [],
  ],
];
export const guide = {
  slug: "pham-nhan-tu-tien",
  title: "Phàm Nhân Tu Tiên",
  author: "Vong Ngữ",
  hero: "Hàn Lập",
  cover: "han-lap.webp",
  intro: "Từ thiếu niên ở Thất Huyền Môn đến ngày vượt thiên kiếp, phi thăng Tiên giới.",
  note: "Theo chương 127, hệ thống gồm 5 bậc hạ, 3 bậc trung và cửa ải Độ Kiếp. Tổng 31 tiểu cảnh giới gồm 13 tầng Luyện Khí và 3 kỳ ở mỗi bậc từ Trúc Cơ đến Hợp Thể. Đỉnh phong là trạng thái cuối kỳ. Không tính Phàm nhân hay phần Tiên Giới Thiên.",
  realms: entries.map(([name, chapter, file, summary, event, levels = phases], index) => ({
    name,
    chapter,
    summary,
    event,
    levels,
    image: "orb-" + index,
    stages: stages[name],
    source: source + String(file).padStart(4, "0") + ".json",
  })),
};
