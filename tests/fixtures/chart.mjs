// Truyện hư cấu chỉ tồn tại trong D1 tạm của bộ kiểm thử.
export const fixture = {
  slug: "thu-nghiem",
  title: "Thử nghiệm",
  author: "Test",
  intro: "Test",
  edition: "test",
  majors: ["Mốc đầu", "Mốc sau"],
  levels: Array.from({ length: 8 }, (_, i) => [0, "Bậc " + i]),
};
export const sample = [
  {
    number: 1,
    title: "Mẫu",
    source: "test",
    people: [0, 1, 2, 3, 4, 6, 7, 7, 7, 7, 7, 7].map((rank, i) => ({
      rank,
      key: String(i),
      name: "Người " + i,
      main: i === 7,
      breakthrough: i === 8,
      importance: i,
      summary: "Mô tả " + i,
    })),
  },
];
