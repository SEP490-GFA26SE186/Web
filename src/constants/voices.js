// Giọng đọc kể truyện: 3 miền × nữ/nam (BE stories/lib/voices.js). Mã lưu ở stories.voice và
// child_profiles.preferred_voice (giọng gợi ý khi tạo truyện có bé là nhân vật chính).
// Danh sách đầy đủ + đoạn nghe thử lấy từ GET /stories/voices; hằng số này dùng khi chưa tải xong.
export const VOICES = [
  { code: "northern_female", region: "north", gender: "female", label: "Giọng miền Bắc · Nữ" },
  { code: "northern_male", region: "north", gender: "male", label: "Giọng miền Bắc · Nam" },
  { code: "central_female", region: "central", gender: "female", label: "Giọng miền Trung · Nữ" },
  { code: "central_male", region: "central", gender: "male", label: "Giọng miền Trung · Nam" },
  { code: "southern_female", region: "south", gender: "female", label: "Giọng miền Nam · Nữ" },
  { code: "southern_male", region: "south", gender: "male", label: "Giọng miền Nam · Nam" },
];

export const VOICE_REGIONS = [
  { value: "north", label: "Miền Bắc" },
  { value: "central", label: "Miền Trung" },
  { value: "south", label: "Miền Nam" },
];

export const GENDER_LABEL = { female: "Nữ", male: "Nam" };

export const voiceLabel = (code) => VOICES.find((v) => v.code === code)?.label ?? "Giọng mặc định";
