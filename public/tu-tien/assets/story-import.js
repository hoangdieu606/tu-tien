export function slugify(title) {
  return title
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll("đ", "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-/, "")
    .slice(0, 80)
    .replace(/-$/, "");
}

export function storyPrompt({ title, author, hero }) {
  const target = [
    title.trim() || "[TÊN TRUYỆN]",
    author.trim() && "tác giả " + author.trim(),
    hero.trim() && "nhân vật chính " + hero.trim(),
  ]
    .filter(Boolean)
    .join(", ");
  return `Hãy biên soạn dữ liệu tiếng Việt cho truyện «${target}» để nhập vào website tra cứu cảnh giới.

Chỉ dùng chính truyện, đúng tác giả và nhân vật chính. Không gộp phần tiếp theo, ngoại truyện hoặc bản chuyển thể. Đối chiếu nguyên tác hoặc nguồn đáng tin cậy. Nếu không xác định được truyện hay thiếu nguồn để lập hệ thống cảnh giới, hãy hỏi tôi xin tài liệu trước khi tạo JSON. Không bịa thông tin, không chép nguyên văn và không liệt kê từng chương.

Khi đủ dữ liệu, chỉ trả về MỘT đối tượng JSON hợp lệ, không Markdown, không chú thích. Thay tất cả giá trị minh họa trong cấu trúc sau, lặp các phần tử mảng cho đủ dữ liệu.

{
  "title": "Tên truyện",
  "author": "Tác giả",
  "hero": "Tên đầy đủ của nhân vật chính",
  "intro": "Giới thiệu ngắn về hành trình tu luyện",
  "note": "Quy ước đếm hoặc điểm cần người biên tập kiểm chứng",
  "realms": [
    {
      "name": "Đại cảnh giới",
      "summary": "Đặc điểm, điều kiện đạt tới và thay đổi khi đột phá",
      "levels": ["Tên tiểu cảnh giới thứ nhất", "Tên tiểu cảnh giới thứ hai"],
      "stages": [
        {
          "name": "Tên cảnh giới cụ thể trên cờ",
          "hanzi": "",
          "info": "Tóm tắt mốc này",
          "characters": [
            {"name": "Tên nhân vật", "faction": "Thế lực", "desc": "Mô tả ngắn ở thời điểm này"}
          ]
        }
      ]
    }
  ]
}

Quy tắc nhập
- title tối đa 120 ký tự, author và hero tối đa 80 mỗi mục. intro tối đa 400 ký tự. note tối đa 1200 ký tự. Ghi ngắn gọn nguồn thật đã đối chiếu và điểm chưa chắc chắn vào note để tôi kiểm tra, không tạo nguồn giả.
- realms gồm đầy đủ các đại cảnh giới theo thứ tự thấp đến cao, tối đa 30, không trùng tên. Tên đại cảnh giới và tên cờ tối đa 55 ký tự. Mỗi summary viết 2–3 câu, tối đa 1200 ký tự.
- levels liệt kê riêng từng tiểu cảnh hoặc tầng, thấp đến cao, không trùng, tối đa 50 mục, mỗi mục tối đa 50 ký tự. Nếu không phân chia thì dùng [].
- Mỗi đại cảnh giới là một tab biểu đồ. Chọn thời điểm nhân vật chính vừa đạt bậc đó. Nếu chính truyện còn có bậc nhân vật chính chưa đạt, chỉ đưa các mốc có căn cứ, không tự đặt nhân vật chính vào bậc ấy. stages gồm 1–10 cờ xếp theo tu vi từ thấp đến cao ở cùng thời điểm. Cờ cuối là mốc cao nhất trong nhóm. Không dùng tu vi tương lai. hanzi là tối đa 2 chữ Hán nếu chắc chắn, nếu không dùng "". info là một câu ngắn hoặc "".
- Mỗi cờ có tối đa 4 nhân vật tiêu biểu, ưu tiên nhân vật chính. Với bậc nhân vật chính đã đạt, đặt đúng tên hero trên đúng một cờ của tab. Tên nhân vật nhất quán giữa các tab, tối đa 80 ký tự, không lặp trong một tab. Chỉ thêm người có căn cứ về tu vi tại thời điểm đó. Nếu không rõ, để characters là []. Không suy đoán người đã đạt bậc cao hơn.
- Chỉ name là bắt buộc trong mỗi nhân vật. Có thể bỏ faction (tối đa 140 ký tự) và desc (1–2 câu, tối đa 1200 ký tự) khi chưa chắc chắn. Không thêm ảnh, đường dẫn, ký hiệu đại diện, vai trò hoặc công pháp riêng.
- Kiểm tra thứ tự cảnh giới, tính nhất quán và cú pháp JSON trước khi trả lời. Nếu không thể xuất trọn vẹn, hãy báo giới hạn thay vì cắt dở hoặc tự bỏ bậc.`;
}

// Read only editorial content. Identity, revision, media and legacy references stay local.
export function parseStory(raw) {
  if (raw.length > 200000) throw Error("JSON quá dài. Hãy rút gọn các mô tả.");
  let data;
  try {
    data = JSON.parse(raw.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, "$1"));
  } catch {
    throw Error("JSON chưa hợp lệ. Hãy dán trọn nội dung từ dấu { đầu tiên đến dấu } cuối cùng.");
  }
  function text(value, label, limit, optional = false) {
    if (optional && value == null) return "";
    if (typeof value !== "string" || (!optional && !value.trim()) || value.trim().length > limit)
      throw Error(
        label +
          " cần là văn bản" +
          (optional ? "" : " có nội dung") +
          ", tối đa " +
          limit +
          " ký tự.",
      );
    return value.trim();
  }
  function list(value, label, min, max) {
    if (!Array.isArray(value) || value.length < min || value.length > max)
      throw Error(label + " cần là danh sách có từ " + min + " đến " + max + " mục.");
    return value;
  }
  const seen = new Set();
  const title = text(data?.title, "Tên truyện", 120);
  const author = text(data.author, "Tác giả", 80);
  const hero = text(data.hero, "Nhân vật chính", 80);
  const intro = text(data.intro, "Giới thiệu", 400);
  const note = text(data.note, "Ghi chú", 1200, true);
  const realms = list(data.realms, "Đại cảnh giới", 1, 30).map((r, i) => {
    const name = text(r?.name, "Đại cảnh giới thứ " + (i + 1), 55);
    const key = slugify(name);
    if (seen.has(key)) throw Error("Trùng đại cảnh giới " + name + ".");
    seen.add(key);
    const summary = text(r.summary, "Mô tả của " + name, 1200);
    const levels = list(r.levels, "Tiểu cảnh của " + name, 0, 50).map((l) =>
      text(l, "Tiểu cảnh của " + name, 50),
    );
    if (new Set(levels).size !== levels.length) throw Error("Trùng tiểu cảnh trong " + name + ".");
    const people = new Set();
    const stages = list(r.stages, "Các cờ của " + name, 1, 10).map((s, j) => {
      const flag = text(s?.name, "Cờ thứ " + (j + 1) + " của " + name, 55);
      const characters = list(
        s.characters,
        "Nhân vật trên cờ " + flag + " trong " + name,
        0,
        4,
      ).map((c) => {
        const person = text(c?.name, "Tên nhân vật trên cờ " + flag, 80);
        if (people.has(person))
          throw Error(person + " xuất hiện nhiều lần trong tab " + name + ".");
        people.add(person);
        return {
          name: person,
          faction: text(c.faction, "Thế lực của " + person, 140, true),
          desc: text(c.desc, "Mô tả của " + person, 1200, true),
        };
      });
      return {
        name: flag,
        hanzi: text(s.hanzi, "Chữ Hán trên cờ " + flag, 2, true),
        info: text(s.info, "Mô tả cờ " + flag, 1200, true),
        characters,
      };
    });
    return {
      name,
      summary,
      levels,
      stages,
      chapter: 0,
      event: "",
      source: "",
      image: "orb-" + (i % 9),
    };
  });
  return { title, author, hero, intro, note, realms };
}
