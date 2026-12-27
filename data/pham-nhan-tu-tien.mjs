// Nhan đề ngắn và ghi chú do dự án biên soạn. Số chương theo bản đối chiếu cố định.
const edition =
  "https://github.com/BreakFree003/fanrenxiuxianzhuan/blob/498ba35104d09bd423c94054a2567e9e63f134b7/data/chapters/";
export const story = {
  slug: "pham-nhan-tu-tien",
  title: "Phàm Nhân Tu Tiên",
  author: "Vong Ngữ",
  intro: "Từ một thôn nhỏ dưới chân núi, Hàn Lập theo tam thúc rời nhà để dự tuyển vào Thất Huyền Môn.",
  edition,
  // Hệ thống được giải thích ở chương 127. Mốc 0 chỉ là điểm xuất phát.
  majors: [
    "Phàm nhân",
    "Luyện Khí",
    "Trúc Cơ",
    "Kết Đan",
    "Nguyên Anh",
    "Hóa Thần",
    "Luyện Hư",
    "Hợp Thể",
    "Đại Thừa",
    "Độ Kiếp",
  ],
  levels: Array.from({ length: 8 }, (_, i) => [i ? 1 : 0, i ? "Luyện Khí tầng " + i : "Phàm nhân"]),
};

// Tên gọi được lưu theo lần tiết lộ để tránh lộ danh tính ở chương trước.
const cast = {
  han: [100, [1, "Hàn Lập", ""]],
  chu: [60, [1, "Tam thúc", "Chú ruột của Hàn Lập, làm chưởng quầy một tửu lâu."]],
  cha: [40, [1, "Cha Hàn Lập", "Dặn con phải sống thật thà trước lúc rời làng."]],
  me: [40, [1, "Mẹ Hàn Lập", "Cùng chồng nuôi các con trong căn nhà đơn sơ ở thôn nhỏ."]],
  anh: [30, [1, "Hàn Chú", "Anh hai của Hàn Lập, nằm ngủ bên cạnh cậu trong đêm mở đầu."]],
  vuong: [55, [2, "Vương hộ pháp", "Người của Thất Huyền Môn phụ trách đón các thiếu niên."]],
  vu: [
    65,
    [3, "Vũ Nham", "Thiếu niên xuất thân từ gia đình mở võ quán, được nhiều bạn đồng hành vây quanh."],
  ],
  nhac: [50, [3, "Nhạc đường chủ", "Đón đoàn thiếu niên trên núi và phụ trách cuộc khảo hạch."]],
  truong: [
    55,
    [4, "Sư huynh hộ tống", "Theo sát Hàn Lập trên đường leo vách núi."],
    [5, "Trương Quân", "Sư huynh ít nói đã đưa Hàn Lập lên đỉnh vách đá."],
  ],
  ngo: [25, [5, "Ngô Minh Thụy", "Cùng Trương Quân nhận lệnh dẫn nhóm thiếu niên qua khảo hạch."]],
  ma: [35, [5, "Mã phó môn chủ", "Vị phó môn chủ có quan hệ họ hàng với Vũ Nham."]],
  thiet: [
    85,
    [5, "Trương Thiết", "Cùng Hàn Lập đến muộn trong cuộc khảo hạch."],
    [6, "Trương Thiết", "Bạn đồng môn chất phác mang bánh đến cho Hàn Lập."],
    [
      13,
      "Trương Thiết",
      "Chuyển sang rèn thân thể bằng Tượng Giáp Công. Đây là võ công, chưa xác nhận tu vi tu tiên.",
    ],
  ],
  mac: [
    95,
    [5, "Mặc đại phu", "Thầy thuốc được người trong môn kính trọng, nhận hai thiếu niên về cốc."],
    [8, "Mặc đại phu", "Kiểm tra tiến độ luyện khẩu quyết của hai đệ tử."],
    [29, "Mặc Cư Nhân", "Mặc đại phu để lộ tên thật khi đối chất với Hàn Lập."],
    [53, "Mặc Cư Nhân", "Diện mạo và cơ thể trẻ lại sau khi thi triển bí thuật."],
  ],
  beo: [45, [15, "Vương Đại Bàn", "Người quen của Hàn Lập trong nhóm đệ tử tụ tập xem tỉ thí."]],
  van: [10, [15, "Vạn Kim Bảo", "Được Hàn Lập nhận ra trong đám đông dưới gốc cây."]],
  dai: [10, [15, "Trương Đại Lỗ", "Một gương mặt quen trong nhóm đệ tử dưới gốc cây."]],
  may: [10, [15, "Mã Vân", "Đệ tử được Hàn Lập nhận ra khi quan sát từ trên cây."]],
  ton: [10, [15, "Tôn Lập Tùng", "Có mặt giữa nhóm đệ tử mà Hàn Lập nhìn thấy từ trên cao."]],
  kim: [
    50,
    [16, "Tiểu Toán Bàn", "Thiếu niên thạo tin giải thích cho Hàn Lập nguyên do cuộc đấu."],
    [19, "Kim Đông Bảo", "Tiểu Toán Bàn vừa cho Hàn Lập biết tên thật của mình."],
  ],
  le: [
    90,
    [17, "Lệ sư huynh", "Đao thủ được nhóm đệ tử cổ vũ trong trận đấu cuối."],
    [21, "Lệ Phi Vũ", "Người dùng đao mà Hàn Lập gặp bên suối. Hai người vừa trao đổi tên."],
    [33, "Lệ Phi Vũ", "Trao đổi với Hàn Lập về võ học của Thất Huyền Môn."],
    [43, "Lệ Phi Vũ", "Vừa được Vương môn chủ phong làm hộ pháp."],
  ],
  trieu: [45, [18, "Triệu Tử Linh", "Đệ tử của Ngũ trưởng lão, dùng kiếm đối đầu với Lệ sư huynh."]],
  bong: [
    70,
    [28, "Người trùm áo choàng", "Người cao lớn theo chân Mặc đại phu về cốc, giấu kín khuôn mặt."],
    [51, "Thiết Nô", "Gã khổng lồ nhận lệnh bắt giữ Hàn Lập."],
    [63, "Thiết Nô", "Dưới áo choàng là gương mặt của Trương Thiết."],
    [64, "Khúc Hồn", "Tên Hàn Lập đặt cho thân thể không còn hồn phách của người bạn cũ."],
  ],
  du: [
    80,
    [42, "Dư Tử Đồng", "Người đối thoại với Mặc đại phu về Hàn Lập."],
    [58, "Dư Tử Đồng", "Tự thuật từng luyện Trường Xuân Công đến tầng bảy. Hiện chỉ còn nguyên thần."],
  ],
  chuong: [30, [43, "Vương môn chủ", "Đích thân trao chức hộ pháp cho Lệ Phi Vũ trước các đệ tử."]],
  diep1: [20, [38, "Gian tế thứ nhất", "Một trong hai người bí mật trao đổi trong rừng đêm."]],
  diep2: [20, [38, "Gian tế thứ hai", "Tham gia cuộc gặp bí mật mà Hàn Lập tình cờ nghe được."]],
  giong: [10, [55, "Giọng nói lạ", "Giọng thứ ba cất lên trong thạch thất."]],
};

// Số, tiêu đề biên tập, ghi chú của Hàn Lập, những người khác có mặt.
// Chỉ ghi nhận tầng đã được xác nhận tính tới chương đang xem.
const rows = [
  [
    1,
    "Thôn nhỏ ven núi",
    "Cậu bé nhà họ Hàn nhận cơ hội theo tam thúc lên đường dự tuyển.",
    "chu cha me anh",
  ],
  [
    2,
    "Trấn Thanh Ngưu",
    "Đợi ở tửu lâu của tam thúc trước khi lên xe cùng đoàn thiếu niên.",
    "chu vuong",
  ],
  [3, "Thất Huyền Môn", "Quan sát những người bạn đồng hành trên xe đến núi Thải Hà.", "vu vuong nhac"],
  [4, "Luyện Cốt Nhai", "Cố vượt vách núi nhưng sức lực cạn dần trước đoạn dây cuối.", "nhac vu truong"],
  [
    5,
    "Mặc đại phu",
    "Không kịp về đích, Hàn Lập có cơ hội ở lại nhờ Mặc đại phu.",
    "thiet mac vu ma nhac vuong truong ngo",
  ],
  [6, "Khẩu quyết vô danh", "Cùng Trương Thiết đến gặp Mặc đại phu để nhận khẩu quyết.", "thiet mac"],
  [
    7,
    "Bước đầu luyện tập",
    "Cảm nhận được một luồng khí rất nhỏ, chưa xác nhận tầng tu luyện.",
    "thiet",
  ],
  [8, "Đệ tử nhập môn", "Được nhận làm đệ tử thân truyền sau buổi kiểm tra.", "thiet mac"],
  [
    9,
    "Tượng Giáp Công",
    "Luyện thành tầng đầu của khẩu quyết vô danh trong thời gian ở thạch thất.",
    "mac",
  ],
  [10, "Chiếc bình lạ", "Nhặt được một chiếc bình nhỏ sau khi bị đau chân trên đường ra khỏi cốc."],
  [11, "Nắp bình", "Nhờ Trương Thiết thử mở chiếc bình bằng sức tay.", "thiet"],
  [12, "Thử búa", "Dùng búa thử độ bền của chiếc bình nhưng vẫn không mở được nắp."],
  [13, "Ánh sáng trong đêm", "Nhận thấy hiện tượng lạ quanh chiếc bình khi trời tối.", "thiet"],
  [
    14,
    "Giọt dịch bí ẩn",
    "Theo dõi chiếc bình rồi tập trung tu luyện. Cuối chương, khẩu quyết đã đạt tầng ba.",
    "mac",
  ],
  [
    15,
    "Bốn năm sau",
    "Từ trên cây, Hàn Lập nhận ra nhiều đệ tử quen mặt đang tụ tập.",
    "mac beo van dai may ton",
  ],
  [
    16,
    "Tiểu Toán Bàn",
    "Hỏi chuyện thiếu niên bên cạnh để hiểu vì sao hai nhóm đệ tử so tài.",
    "kim beo",
  ],
  [17, "Đao thủ xuất trận", "Nghe tiếng reo hò khi đao thủ của nhóm Vương Đại Bàn xuất hiện.", "kim le"],
  [18, "Đao và kiếm", "Theo dõi Lệ sư huynh dùng đao pháp quen thuộc áp đảo đối thủ.", "le kim trieu"],
  [
    19,
    "Chuyện giang hồ",
    "Sau trận đấu, Hàn Lập biết thêm tin về tình hình bên ngoài sơn môn.",
    "le kim trieu",
  ],
  [20, "Trừu Tủy Hoàn", "Bắt mạch cho Lệ sư huynh bên suối và nhận ra loại thuốc hiếm.", "le"],
  [21, "Thuốc giảm đau", "Trao đổi với người vừa được mình cứu về cách giảm đau.", "le"],
  [22, "Tâm ma", "Sau khi Lệ Phi Vũ rời đi, Hàn Lập phải tự xử lý rắc rối với túi da.", "le"],
  [23, "Thử thuốc trên thỏ", "Đã ở đỉnh tầng ba. Dùng thỏ rừng để thử tác dụng của chất lỏng."],
  [24, "Sau cơn kinh hãi", "Trở lại chỗ hẹn để giao thuốc đã hứa với Lệ Phi Vũ.", "le"],
  [
    25,
    "Phát hiện tình cờ",
    "Một thay đổi trong vườn thuốc khiến Hàn Lập chú ý đến tác dụng của giọt dịch.",
  ],
  [
    26,
    "Thúc cây sinh trưởng",
    "Kiểm tra mối liên hệ giữa chiếc bình, thời tiết và sự phát triển của dược thảo.",
  ],
  [
    27,
    "Phối chế linh dược",
    "Thử phối thuốc theo các phương có sẵn, trong đó có Hoàng Long Đan và Kim Tủy Hoàn.",
  ],
  [
    28,
    "Mặc đại phu trở về",
    "Vượt qua nút thắt ở tầng ba trước khi Mặc đại phu trở về cùng một người lạ.",
    "mac bong",
  ],
  [29, "Đối chất", "Đối mặt với Mặc đại phu và bị phát hiện giấu ống sắt trong tay áo.", "mac bong"],
  [
    30,
    "Chuyện cũ ở Lam Châu",
    "Biết tên khẩu quyết mình luyện là Trường Xuân Công qua lời kể của sư phụ.",
    "mac",
  ],
  [
    31,
    "Thi Trùng Hoàn",
    "Nhận thời hạn một năm để luyện đến tầng bốn, trong khi vẫn giấu tiến độ thật.",
    "mac",
  ],
  [
    32,
    "Tự quyết",
    "Đặt câu hỏi về người đứng sau Mặc đại phu và quyết tự định đoạt số phận.",
    "mac bong",
  ],
  [33, "Trao đổi riêng", "Tìm Lệ Phi Vũ để hỏi thêm về võ công và một môn kiếm pháp lạ.", "le"],
  [
    34,
    "Trát Nhãn Kiếm Pháp",
    "Hé lộ đã đạt tầng năm từ hai tháng trước và có khả năng ghi nhớ vượt trội.",
    "le",
  ],
  [35, "Lấy bí tịch", "Lén rời cốc để gặp Lệ Phi Vũ vì bộ bí tịch kiếm pháp.", "le"],
  [36, "Bất ngờ", "Bắt đầu đọc một trong những quyển bí tịch Lệ Phi Vũ mang tới.", "le"],
  [37, "Ba điều không luyện", "Trao đổi với Lệ Phi Vũ về những hạn chế của môn kiếm pháp.", "le"],
  [
    38,
    "Cuộc gặp trong rừng",
    "Trong đêm, Hàn Lập phát hiện hai người đang bí mật trao đổi.",
    "diep1 diep2",
  ],
  [
    39,
    "Điều kiện luyện kiếm",
    "Cân nhắc cách xử lý tin về gian tế và nghiên cứu điều kiện tu luyện kiếm pháp.",
    "diep1 diep2",
  ],
  [40, "Nguồn gốc bí kỹ", "Tìm hiểu dụng ý của người sáng tạo kiếm pháp và tính thời gian còn lại."],
  [
    41,
    "Để thư rời cốc",
    "Trả sách, báo tin cho Lệ Phi Vũ rồi để lại lời nhắn cho Mặc đại phu.",
    "le mac",
  ],
  [42, "Vân Sí Điểu", "Lần ra phương thức Mặc đại phu dùng để giám sát mình.", "mac du"],
  [
    43,
    "Sẵn sàng ứng phó",
    "Đã luyện đến tầng sáu, tầng cuối trong phần khẩu quyết được truyền.",
    "le chuong",
  ],
  [44, "Giải dược", "Yêu cầu Mặc đại phu giao thuốc giải trước khi thực hiện thỏa thuận.", "mac"],
  [45, "Lộ nanh vuốt", "Chỉ biểu hiện công lực tầng bốn khi để Mặc đại phu kiểm tra.", "mac"],
  [46, "Một kiếm phản công", "Chủ động áp sát Mặc đại phu bằng đoản kiếm.", "mac"],
  [
    47,
    "Ma Ngân Thủ và La Yên Bộ",
    "Dùng bộ pháp để ứng phó với đôi tay khác thường của đối thủ.",
    "mac",
  ],
  [48, "Lời đánh lạc hướng", "Đấu trí với Mặc đại phu giữa những lần giao thủ.", "mac"],
  [49, "Kế trong kế", "Dùng cấu tạo đặc biệt của đoản kiếm để tạo bất ngờ.", "mac"],
  [50, "Triền Hương Ty", "Dựa vào chất độc đã chuẩn bị để xoay chuyển thế trận.", "mac"],
  [51, "Sức mạnh của Thiết Nô", "Phải đối phó thêm với gã khổng lồ theo lệnh Mặc đại phu.", "mac bong"],
  [
    52,
    "Thất Quỷ Phệ Hồn",
    "Bị Thiết Nô canh giữ khi Mặc đại phu bắt đầu thi triển bí thuật.",
    "mac bong",
  ],
  [
    53,
    "Diện mạo mới",
    "Chứng kiến biến đổi trên người sư phụ và tìm cách dò hỏi ý định của ông.",
    "mac",
  ],
  [54, "Định Thần Phù", "Cố cử động để thoát khỏi sự khống chế của Mặc đại phu.", "mac bong"],
  [
    55,
    "Người thứ ba",
    "Nghe thêm một giọng nói trong thạch thất sau khi Thiết Nô được lệnh canh cửa.",
    "mac bong giong",
  ],
  [
    56,
    "Cuộc chiến giữa các quầng sáng",
    "Bị cuốn vào cuộc đối đầu giữa những quầng sáng trong ý thức.",
    "mac du",
  ],
  [57, "Tỉnh lại", "Tỉnh lại và nhận diện Dư Tử Đồng qua cuộc đối thoại.", "du"],
  [58, "Người tu tiên", "Nghe Dư Tử Đồng kể về lai lịch và quá trình tu luyện của chính hắn.", "du"],
  [
    59,
    "Ba quy tắc đoạt xá",
    "Hiểu thêm về điều kiện đoạt xá và chênh lệch công lực giữa hai bên.",
    "du",
  ],
  [60, "Thử độc", "Không dễ dàng tin lời đề nghị của Dư Tử Đồng.", "du"],
  [61, "Nguyên thần tiêu tan", "Đối phó với nguyên thần bị dồn vào góc rồi kiểm tra di vật.", "du"],
  [62, "Giao dịch", "Đọc thư Mặc đại phu để lại và cân nhắc cái giá của cuộc giao dịch."],
  [
    63,
    "Gương mặt dưới áo choàng",
    "Thử điều khiển Thiết Nô rồi nhận ra gương mặt của người quen.",
    "bong",
  ],
  [64, "Khúc Hồn", "Đặt tên cho người bạn cũ và rời thạch thất sau biến cố.", "bong"],
];
export const chapters = rows.map(([number, title, summary, others = ""]) => {
  const rank =
    number >= 43
      ? 6
      : number >= 34
        ? 5
        : number >= 28
          ? 4
          : number >= 14
            ? 3
            : number >= 9
              ? 1
              : number >= 7
                ? null
                : 0;
  const people = ["han", ...others.split(" ").filter(Boolean)].map((key) => {
    const [importance, ...versions] = cast[key];
    const [, name, bio] = versions.findLast(([start]) => start <= number);
    const main = key === "han";
    return {
      key,
      name,
      importance,
      main,
      summary: main ? summary : bio,
      rank: main ? rank : key === "du" && number >= 58 ? 7 : null,
      breakthrough: main && [9, 14, 28, 43].includes(number),
    };
  });
  return { number, title, people, source: edition + String(number).padStart(4, "0") + ".json" };
});
