// v61 — 10종 기본 캐릭터 + 100벌 스킨 키·발바닥 기준선 정규화 데이터 (자동 생성 · 손편집 금지)
// 생성: work/okr-inspect/v61/measure_char_alpha.py — public/ 사진의 실제 비투명(alpha > 16) 픽셀 bbox 전수 실측
// Golden 기준: v60 실기기 캡처의 타이(호랑이) = public/skins/tiger/07_sheet.webp 0프레임(정면)
//   · 480×854 셀 bbox top=254, bottom=795 → 240×427 스테이지 박스 기준
//     top = 254/854 (0.29742), bottom = 795/854 (0.93091), visible height = 541/854 (0.63349)
// 변환 규칙: 요소 박스의 transform-origin: 50% 100% (하단 중앙) 에서
//   transform: translateY(calc(var(--cs-ty) * 100%)) scale(var(--cs-s))
//   → 화면 y′ = 1 + ty + s·(y − 1). 모든 항목이 top=0.29742 · bottom=0.93091 로 수렴한다.
//   top/bot 은 각 렌더 박스(0~1)에서 실측한 원본 캐릭터 세로 구간(검산용).

/** 모든 캐릭터가 수렴해야 하는 단일 기준 (240×427 스테이지 박스 대비 비율) */
export const CHAR_SCALE_TARGET = {
  boxW: 240,
  boxH: 427,
  top: 0.297424,
  bottom: 0.930913,
  height: 0.633489,
} as const;

export interface CharFit {
  /** scale — 하단 중앙 기준 확대·축소 스케일 */
  s: number;
  /** translateY — 박스 높이 대비 이동 비율 (음수 = 위로) */
  ty: number;
  /** 실측 원본 캐릭터 상단 (렌더 박스 0~1) — 검산용 */
  top: number;
  /** 실측 원본 캐릭터 하단 = 발바닥 (렌더 박스 0~1) — 검산용 */
  bot: number;
}

export interface AvatarFitSet {
  /** 360° 시트 0프레임 셀 (480×854 · 240/427 박스에 꽉 채움) */
  sheet: CharFit;
  /** 정면 컷아웃 720×1280 (240/427 박스에 contain · 로딩 정면·프로필·캐릭터 선택·스토어 ) */
  front: CharFit;
}

export interface SkinFitSet {
  /** 360° 시트 0프레임 셀 (480×854 · 240/427 박스에 꽉 채움) */
  sheet: CharFit;
  /** 정면 600×800 — 360° 턴테이블 로딩 전 frontSrc (240/427 박스에 contain) */
  front: CharFit;
  /** 3:4 카드·썸네일용 — 썸네일 360×480 / has-skin 3:4 정면 (3:4 박스에 꽉 채움) */
  thumb: CharFit;
}

/** 기본 캐릭터 10종 — 로비·프로필 360° 시트 / 정면 렌더 박스별 정규화 */
export const AVATAR_FIT: Record<string, AvatarFitSet> = {
  shiba: {
    sheet: { s: 0.7886, ty: -0.01553, top: 0.12881, bot: 0.93208 },
    front: { s: 0.7902, ty: -0.01449, top: 0.1292, bot: 0.93091 },
  },
  panda: {
    sheet: { s: 0.7718, ty: -0.01577, top: 0.11007, bot: 0.93091 },
    front: { s: 0.7743, ty: -0.01438, top: 0.11124, bot: 0.92935 },
  },
  fox: {
    sheet: { s: 0.7718, ty: -0.01577, top: 0.11007, bot: 0.93091 },
    front: { s: 0.7736, ty: -0.01504, top: 0.11124, bot: 0.93013 },
  },
  wolf: {
    sheet: { s: 0.7707, ty: -0.01765, top: 0.11124, bot: 0.93326 },
    front: { s: 0.7721, ty: -0.01695, top: 0.11202, bot: 0.93247 },
  },
  bear: {
    sheet: { s: 0.7979, ty: -0.01303, top: 0.13583, bot: 0.92974 },
    front: { s: 0.7995, ty: -0.0126, top: 0.137, bot: 0.92935 },
  },
  cheetah: {
    sheet: { s: 0.7898, ty: -0.01545, top: 0.12998, bot: 0.93208 },
    front: { s: 0.7917, ty: -0.01439, top: 0.13076, bot: 0.93091 },
  },
  owl: {
    sheet: { s: 0.7818, ty: -0.01416, top: 0.11944, bot: 0.92974 },
    front: { s: 0.7833, ty: -0.01375, top: 0.12061, bot: 0.92935 },
  },
  eagle: {
    sheet: { s: 0.7751, ty: -0.01281, top: 0.11007, bot: 0.9274 },
    front: { s: 0.7766, ty: -0.0124, top: 0.11124, bot: 0.92701 },
  },
  tiger: {
    sheet: { s: 0.7863, ty: -0.01292, top: 0.12295, bot: 0.92857 },
    front: { s: 0.7894, ty: -0.01147, top: 0.12451, bot: 0.92701 },
  },
  lion: {
    sheet: { s: 0.7361, ty: -0.02599, top: 0.0808, bot: 0.94145 },
    front: { s: 0.7377, ty: -0.02503, top: 0.08158, bot: 0.94028 },
  },
};

/** 트렌디 스킨 100벌 — 360° 시트 / 정면(frontSrc) / 3:4 썸네일 박스별 정규화 */
export const SKIN_FIT: Record<string, SkinFitSet> = {
  skin_shiba_01: { sheet: { s: 0.7968, ty: -0.01311, top: 0.13466, bot: 0.92974 }, front: { s: 1.0517, ty: 0.11391, top: 0.22365, bot: 0.826 }, thumb: { s: 0.7878, ty: -0.01821, top: 0.13125, bot: 0.93542 } },
  skin_shiba_02: { sheet: { s: 0.816, ty: -0.01367, top: 0.15574, bot: 0.93208 }, front: { s: 1.0533, ty: 0.11518, top: 0.22365, bot: 0.82506 }, thumb: { s: 0.7898, ty: -0.01643, top: 0.13125, bot: 0.93333 } },
  skin_shiba_03: { sheet: { s: 0.8087, ty: -0.01416, top: 0.14871, bot: 0.93208 }, front: { s: 1.0533, ty: 0.11518, top: 0.22365, bot: 0.82506 }, thumb: { s: 0.7898, ty: -0.01643, top: 0.13125, bot: 0.93333 } },
  skin_shiba_04: { sheet: { s: 0.8003, ty: -0.01755, top: 0.14403, bot: 0.9356 }, front: { s: 1.055, ty: 0.11646, top: 0.22365, bot: 0.82412 }, thumb: { s: 0.7898, ty: -0.01643, top: 0.13125, bot: 0.93333 } },
  skin_shiba_05: { sheet: { s: 0.8087, ty: -0.01511, top: 0.14988, bot: 0.93326 }, front: { s: 1.0533, ty: 0.11518, top: 0.22365, bot: 0.82506 }, thumb: { s: 0.7898, ty: -0.01643, top: 0.13125, bot: 0.93333 } },
  skin_shiba_06: { sheet: { s: 0.8039, ty: -0.01449, top: 0.14403, bot: 0.93208 }, front: { s: 1.0533, ty: 0.11518, top: 0.22365, bot: 0.82506 }, thumb: { s: 0.7898, ty: -0.01643, top: 0.13125, bot: 0.93333 } },
  skin_shiba_07: { sheet: { s: 0.7933, ty: -0.01428, top: 0.13232, bot: 0.93091 }, front: { s: 1.0517, ty: 0.11391, top: 0.22365, bot: 0.826 }, thumb: { s: 0.7878, ty: -0.01821, top: 0.13125, bot: 0.93542 } },
  skin_shiba_08: { sheet: { s: 0.7979, ty: -0.0149, top: 0.13817, bot: 0.93208 }, front: { s: 1.0501, ty: 0.11265, top: 0.22365, bot: 0.82693 }, thumb: { s: 0.7878, ty: -0.01821, top: 0.13125, bot: 0.93542 } },
  skin_shiba_09: { sheet: { s: 0.8003, ty: -0.01286, top: 0.13817, bot: 0.92974 }, front: { s: 1.055, ty: 0.11646, top: 0.22365, bot: 0.82412 }, thumb: { s: 0.7898, ty: -0.01643, top: 0.13125, bot: 0.93333 } },
  skin_shiba_10: { sheet: { s: 0.7944, ty: -0.01513, top: 0.13466, bot: 0.93208 }, front: { s: 1.055, ty: 0.11646, top: 0.22365, bot: 0.82412 }, thumb: { s: 0.7898, ty: -0.01643, top: 0.13125, bot: 0.93333 } },
  skin_panda_01: { sheet: { s: 0.7909, ty: -0.01259, top: 0.12763, bot: 0.92857 }, front: { s: 1.07, ty: 0.1191, top: 0.23208, bot: 0.82412 }, thumb: { s: 0.8002, ty: -0.01574, top: 0.14167, bot: 0.93333 } },
  skin_panda_02: { sheet: { s: 0.7921, ty: -0.01622, top: 0.13349, bot: 0.93326 }, front: { s: 1.0872, ty: 0.12111, top: 0.24239, bot: 0.82506 }, thumb: { s: 0.813, ty: -0.01658, top: 0.15625, bot: 0.93542 } },
  skin_panda_03: { sheet: { s: 0.7933, ty: -0.01614, top: 0.13466, bot: 0.93326 }, front: { s: 1.089, ty: 0.12244, top: 0.24239, bot: 0.82412 }, thumb: { s: 0.8174, ty: -0.01289, top: 0.15625, bot: 0.93125 } },
  skin_panda_04: { sheet: { s: 0.7968, ty: -0.01217, top: 0.13349, bot: 0.92857 }, front: { s: 1.0855, ty: 0.1198, top: 0.24239, bot: 0.826 }, thumb: { s: 0.813, ty: -0.01658, top: 0.15625, bot: 0.93542 } },
  skin_panda_05: { sheet: { s: 0.7956, ty: -0.01319, top: 0.13349, bot: 0.92974 }, front: { s: 1.089, ty: 0.12244, top: 0.24239, bot: 0.82412 }, thumb: { s: 0.8152, ty: -0.01474, top: 0.15625, bot: 0.93333 } },
  skin_panda_06: { sheet: { s: 0.7944, ty: -0.01327, top: 0.13232, bot: 0.92974 }, front: { s: 1.0872, ty: 0.12111, top: 0.24239, bot: 0.82506 }, thumb: { s: 0.8152, ty: -0.01474, top: 0.15625, bot: 0.93333 } },
  skin_panda_07: { sheet: { s: 0.7944, ty: -0.01327, top: 0.13232, bot: 0.92974 }, front: { s: 1.0872, ty: 0.12111, top: 0.24239, bot: 0.82506 }, thumb: { s: 0.8152, ty: -0.01474, top: 0.15625, bot: 0.93333 } },
  skin_panda_08: { sheet: { s: 0.7956, ty: -0.01319, top: 0.13349, bot: 0.92974 }, front: { s: 1.089, ty: 0.12244, top: 0.24239, bot: 0.82412 }, thumb: { s: 0.8152, ty: -0.01474, top: 0.15625, bot: 0.93333 } },
  skin_panda_09: { sheet: { s: 0.7886, ty: -0.01738, top: 0.13115, bot: 0.93443 }, front: { s: 1.0855, ty: 0.1198, top: 0.24239, bot: 0.826 }, thumb: { s: 0.813, ty: -0.01658, top: 0.15625, bot: 0.93542 } },
  skin_panda_10: { sheet: { s: 0.7956, ty: -0.01226, top: 0.13232, bot: 0.92857 }, front: { s: 1.0855, ty: 0.1198, top: 0.24239, bot: 0.826 }, thumb: { s: 0.813, ty: -0.01658, top: 0.15625, bot: 0.93542 } },
  skin_fox_01: { sheet: { s: 0.831, ty: -0.01459, top: 0.17213, bot: 0.93443 }, front: { s: 1.0293, ty: 0.11194, top: 0.20867, bot: 0.82412 }, thumb: { s: 0.7698, ty: -0.01777, top: 0.11042, bot: 0.93333 } },
  skin_fox_02: { sheet: { s: 0.8323, ty: -0.01256, top: 0.17096, bot: 0.93208 }, front: { s: 1.0309, ty: 0.11319, top: 0.20867, bot: 0.82319 }, thumb: { s: 0.7718, ty: -0.01603, top: 0.11042, bot: 0.93125 } },
  skin_fox_03: { sheet: { s: 0.7944, ty: -0.01513, top: 0.13466, bot: 0.93208 }, front: { s: 1.0262, ty: 0.10948, top: 0.20867, bot: 0.826 }, thumb: { s: 0.7679, ty: -0.01949, top: 0.11042, bot: 0.93542 } },
  skin_fox_04: { sheet: { s: 0.8111, ty: -0.014, top: 0.15105, bot: 0.93208 }, front: { s: 1.0293, ty: 0.11194, top: 0.20867, bot: 0.82412 }, thumb: { s: 0.7698, ty: -0.01777, top: 0.11042, bot: 0.93333 } },
  skin_fox_05: { sheet: { s: 0.8197, ty: -0.0163, top: 0.16276, bot: 0.9356 }, front: { s: 1.0277, ty: 0.1107, top: 0.20867, bot: 0.82506 }, thumb: { s: 0.7698, ty: -0.01777, top: 0.11042, bot: 0.93333 } },
  skin_fox_06: { sheet: { s: 0.7968, ty: -0.01311, top: 0.13466, bot: 0.92974 }, front: { s: 1.0293, ty: 0.11194, top: 0.20867, bot: 0.82412 }, thumb: { s: 0.7698, ty: -0.01777, top: 0.11042, bot: 0.93333 } },
  skin_fox_07: { sheet: { s: 0.7933, ty: -0.01707, top: 0.13583, bot: 0.93443 }, front: { s: 1.0293, ty: 0.11194, top: 0.20867, bot: 0.82412 }, thumb: { s: 0.7698, ty: -0.01777, top: 0.11042, bot: 0.93333 } },
  skin_fox_08: { sheet: { s: 0.8185, ty: -0.01254, top: 0.15691, bot: 0.93091 }, front: { s: 1.0277, ty: 0.1107, top: 0.20867, bot: 0.82506 }, thumb: { s: 0.7698, ty: -0.01777, top: 0.11042, bot: 0.93333 } },
  skin_fox_09: { sheet: { s: 0.8247, ty: -0.01308, top: 0.16393, bot: 0.93208 }, front: { s: 1.0293, ty: 0.11194, top: 0.20867, bot: 0.82412 }, thumb: { s: 0.7698, ty: -0.01777, top: 0.11042, bot: 0.93333 } },
  skin_fox_10: { sheet: { s: 0.7909, ty: -0.01815, top: 0.13466, bot: 0.9356 }, front: { s: 1.0277, ty: 0.1107, top: 0.20867, bot: 0.82506 }, thumb: { s: 0.7718, ty: -0.01603, top: 0.11042, bot: 0.93125 } },
  skin_wolf_01: { sheet: { s: 0.7944, ty: -0.01513, top: 0.13466, bot: 0.93208 }, front: { s: 1.034, ty: 0.1118, top: 0.21241, bot: 0.82506 }, thumb: { s: 0.7757, ty: -0.01737, top: 0.11667, bot: 0.93333 } },
  skin_wolf_02: { sheet: { s: 0.7909, ty: -0.01722, top: 0.13349, bot: 0.93443 }, front: { s: 1.0356, ty: 0.11305, top: 0.21241, bot: 0.82412 }, thumb: { s: 0.7757, ty: -0.01737, top: 0.11667, bot: 0.93333 } },
  skin_wolf_03: { sheet: { s: 0.8209, ty: -0.01141, top: 0.15808, bot: 0.92974 }, front: { s: 1.034, ty: 0.1118, top: 0.21241, bot: 0.82506 }, thumb: { s: 0.7757, ty: -0.01737, top: 0.11667, bot: 0.93333 } },
  skin_wolf_04: { sheet: { s: 0.7909, ty: -0.01537, top: 0.13115, bot: 0.93208 }, front: { s: 1.034, ty: 0.1118, top: 0.21241, bot: 0.82506 }, thumb: { s: 0.7757, ty: -0.01737, top: 0.11667, bot: 0.93333 } },
  skin_wolf_05: { sheet: { s: 0.7909, ty: -0.01722, top: 0.13349, bot: 0.93443 }, front: { s: 1.0309, ty: 0.10933, top: 0.21241, bot: 0.82693 }, thumb: { s: 0.7737, ty: -0.01912, top: 0.11667, bot: 0.93542 } },
  skin_wolf_06: { sheet: { s: 0.7956, ty: -0.01133, top: 0.13115, bot: 0.9274 }, front: { s: 1.034, ty: 0.1118, top: 0.21241, bot: 0.82506 }, thumb: { s: 0.7757, ty: -0.01737, top: 0.11667, bot: 0.93333 } },
  skin_wolf_07: { sheet: { s: 0.7921, ty: -0.01529, top: 0.13232, bot: 0.93208 }, front: { s: 1.0324, ty: 0.11056, top: 0.21241, bot: 0.826 }, thumb: { s: 0.7757, ty: -0.01737, top: 0.11667, bot: 0.93333 } },
  skin_wolf_08: { sheet: { s: 0.7909, ty: -0.01722, top: 0.13349, bot: 0.93443 }, front: { s: 1.0324, ty: 0.11056, top: 0.21241, bot: 0.826 }, thumb: { s: 0.7737, ty: -0.01912, top: 0.11667, bot: 0.93542 } },
  skin_wolf_09: { sheet: { s: 0.8015, ty: -0.01465, top: 0.14169, bot: 0.93208 }, front: { s: 1.0372, ty: 0.11431, top: 0.21241, bot: 0.82319 }, thumb: { s: 0.7777, ty: -0.01562, top: 0.11667, bot: 0.93125 } },
  skin_wolf_10: { sheet: { s: 0.8172, ty: -0.01359, top: 0.15691, bot: 0.93208 }, front: { s: 1.034, ty: 0.1118, top: 0.21241, bot: 0.82506 }, thumb: { s: 0.7757, ty: -0.01737, top: 0.11667, bot: 0.93333 } },
  skin_bear_01: { sheet: { s: 0.7933, ty: -0.01242, top: 0.12998, bot: 0.92857 }, front: { s: 1.096, ty: 0.12162, top: 0.24801, bot: 0.826 }, thumb: { s: 0.8196, ty: -0.01615, top: 0.1625, bot: 0.93542 } },
  skin_bear_02: { sheet: { s: 0.7898, ty: -0.01545, top: 0.12998, bot: 0.93208 }, front: { s: 1.0978, ty: 0.12296, top: 0.24801, bot: 0.82506 }, thumb: { s: 0.8218, ty: -0.0143, top: 0.1625, bot: 0.93333 } },
  skin_bear_03: { sheet: { s: 0.7956, ty: -0.01039, top: 0.12998, bot: 0.92623 }, front: { s: 1.07, ty: 0.1181, top: 0.23302, bot: 0.82506 }, thumb: { s: 0.8023, ty: -0.0156, top: 0.14375, bot: 0.93333 } },
  skin_bear_04: { sheet: { s: 0.7898, ty: -0.0136, top: 0.12763, bot: 0.92974 }, front: { s: 1.0978, ty: 0.12399, top: 0.24707, bot: 0.82412 }, thumb: { s: 0.8218, ty: -0.0143, top: 0.1625, bot: 0.93333 } },
  skin_bear_05: { sheet: { s: 0.7921, ty: -0.01251, top: 0.12881, bot: 0.92857 }, front: { s: 1.0978, ty: 0.12399, top: 0.24707, bot: 0.82412 }, thumb: { s: 0.8218, ty: -0.0143, top: 0.1625, bot: 0.93333 } },
  skin_bear_06: { sheet: { s: 0.7909, ty: -0.01352, top: 0.12881, bot: 0.92974 }, front: { s: 1.0978, ty: 0.12296, top: 0.24801, bot: 0.82506 }, thumb: { s: 0.8218, ty: -0.0143, top: 0.1625, bot: 0.93333 } },
  skin_bear_07: { sheet: { s: 0.7875, ty: -0.01468, top: 0.12646, bot: 0.93091 }, front: { s: 1.0978, ty: 0.12296, top: 0.24801, bot: 0.82506 }, thumb: { s: 0.8218, ty: -0.0143, top: 0.1625, bot: 0.93333 } },
  skin_bear_08: { sheet: { s: 0.7886, ty: -0.0146, top: 0.12763, bot: 0.93091 }, front: { s: 1.0978, ty: 0.12296, top: 0.24801, bot: 0.82506 }, thumb: { s: 0.8218, ty: -0.0143, top: 0.1625, bot: 0.93333 } },
  skin_bear_09: { sheet: { s: 0.7921, ty: -0.01251, top: 0.12881, bot: 0.92857 }, front: { s: 1.1014, ty: 0.12566, top: 0.24801, bot: 0.82319 }, thumb: { s: 0.8241, ty: -0.01243, top: 0.1625, bot: 0.93125 } },
  skin_bear_10: { sheet: { s: 0.7921, ty: -0.01158, top: 0.12763, bot: 0.9274 }, front: { s: 1.0996, ty: 0.12431, top: 0.24801, bot: 0.82412 }, thumb: { s: 0.8218, ty: -0.0143, top: 0.1625, bot: 0.93333 } },
  skin_cheetah_01: { sheet: { s: 1.0566, ty: 0.00267, top: 0.33255, bot: 0.93208 }, front: { s: 1.089, ty: 0.12142, top: 0.24333, bot: 0.82506 }, thumb: { s: 0.8152, ty: -0.01474, top: 0.15625, bot: 0.93333 } },
  skin_cheetah_02: { sheet: { s: 1.0364, ty: 0.00251, top: 0.31967, bot: 0.93091 }, front: { s: 1.089, ty: 0.12142, top: 0.24333, bot: 0.82506 }, thumb: { s: 0.8152, ty: -0.01474, top: 0.15625, bot: 0.93333 } },
  skin_cheetah_03: { sheet: { s: 1.0364, ty: -0.00355, top: 0.32553, bot: 0.93677 }, front: { s: 1.0907, ty: 0.12274, top: 0.24333, bot: 0.82412 }, thumb: { s: 0.8196, ty: -0.01274, top: 0.15833, bot: 0.93125 } },
  skin_cheetah_04: { sheet: { s: 1.0546, ty: 0.00254, top: 0.33138, bot: 0.93208 }, front: { s: 1.0907, ty: 0.12274, top: 0.24333, bot: 0.82412 }, thumb: { s: 0.8152, ty: -0.01474, top: 0.15625, bot: 0.93333 } },
  skin_cheetah_05: { sheet: { s: 1.0344, ty: 0.00238, top: 0.3185, bot: 0.93091 }, front: { s: 1.0925, ty: 0.12408, top: 0.24333, bot: 0.82319 }, thumb: { s: 0.8174, ty: -0.01289, top: 0.15625, bot: 0.93125 } },
  skin_cheetah_06: { sheet: { s: 1.0384, ty: 0.00144, top: 0.32201, bot: 0.93208 }, front: { s: 1.0907, ty: 0.12274, top: 0.24333, bot: 0.82412 }, thumb: { s: 0.8152, ty: -0.01474, top: 0.15625, bot: 0.93333 } },
  skin_cheetah_07: { sheet: { s: 1.0566, ty: 0.00144, top: 0.33372, bot: 0.93326 }, front: { s: 1.089, ty: 0.12142, top: 0.24333, bot: 0.82506 }, thumb: { s: 0.8152, ty: -0.01474, top: 0.15625, bot: 0.93333 } },
  skin_cheetah_08: { sheet: { s: 1.0364, ty: -0.00234, top: 0.32436, bot: 0.9356 }, front: { s: 1.089, ty: 0.12142, top: 0.24333, bot: 0.82506 }, thumb: { s: 0.8174, ty: -0.01459, top: 0.15833, bot: 0.93333 } },
  skin_cheetah_09: { sheet: { s: 1.0546, ty: 0.00377, top: 0.33021, bot: 0.93091 }, front: { s: 1.0907, ty: 0.12274, top: 0.24333, bot: 0.82412 }, thumb: { s: 0.8174, ty: -0.01459, top: 0.15833, bot: 0.93333 } },
  skin_cheetah_10: { sheet: { s: 1.0344, ty: -0.00126, top: 0.32201, bot: 0.93443 }, front: { s: 1.089, ty: 0.12142, top: 0.24333, bot: 0.82506 }, thumb: { s: 0.813, ty: -0.01658, top: 0.15625, bot: 0.93542 } },
  skin_owl_01: { sheet: { s: 0.7968, ty: -0.01497, top: 0.137, bot: 0.93208 }, front: { s: 1.0872, ty: 0.12213, top: 0.24145, bot: 0.82412 }, thumb: { s: 0.813, ty: -0.01489, top: 0.15417, bot: 0.93333 } },
  skin_owl_02: { sheet: { s: 0.7956, ty: -0.01412, top: 0.13466, bot: 0.93091 }, front: { s: 1.0837, ty: 0.11948, top: 0.24145, bot: 0.826 }, thumb: { s: 0.813, ty: -0.01489, top: 0.15417, bot: 0.93333 } },
  skin_owl_03: { sheet: { s: 0.8003, ty: -0.01286, top: 0.13817, bot: 0.92974 }, front: { s: 1.0855, ty: 0.12081, top: 0.24145, bot: 0.82506 }, thumb: { s: 0.813, ty: -0.01489, top: 0.15417, bot: 0.93333 } },
  skin_owl_04: { sheet: { s: 0.7979, ty: -0.01303, top: 0.13583, bot: 0.92974 }, front: { s: 1.0872, ty: 0.12213, top: 0.24145, bot: 0.82412 }, thumb: { s: 0.813, ty: -0.01489, top: 0.15417, bot: 0.93333 } },
  skin_owl_05: { sheet: { s: 0.7979, ty: -0.01303, top: 0.13583, bot: 0.92974 }, front: { s: 1.0872, ty: 0.12213, top: 0.24145, bot: 0.82412 }, thumb: { s: 0.813, ty: -0.01489, top: 0.15417, bot: 0.93333 } },
  skin_owl_06: { sheet: { s: 0.7956, ty: -0.01319, top: 0.13349, bot: 0.92974 }, front: { s: 1.0872, ty: 0.12213, top: 0.24145, bot: 0.82412 }, thumb: { s: 0.813, ty: -0.01489, top: 0.15417, bot: 0.93333 } },
  skin_owl_07: { sheet: { s: 0.7979, ty: -0.01303, top: 0.13583, bot: 0.92974 }, front: { s: 1.0855, ty: 0.12081, top: 0.24145, bot: 0.82506 }, thumb: { s: 0.813, ty: -0.01489, top: 0.15417, bot: 0.93333 } },
  skin_owl_08: { sheet: { s: 0.7956, ty: -0.01319, top: 0.13349, bot: 0.92974 }, front: { s: 1.0872, ty: 0.12213, top: 0.24145, bot: 0.82412 }, thumb: { s: 0.813, ty: -0.01489, top: 0.15417, bot: 0.93333 } },
  skin_owl_09: { sheet: { s: 0.7979, ty: -0.01396, top: 0.137, bot: 0.93091 }, front: { s: 1.0872, ty: 0.12213, top: 0.24145, bot: 0.82412 }, thumb: { s: 0.813, ty: -0.01489, top: 0.15417, bot: 0.93333 } },
  skin_owl_10: { sheet: { s: 0.7944, ty: -0.0142, top: 0.13349, bot: 0.93091 }, front: { s: 1.0872, ty: 0.12213, top: 0.24145, bot: 0.82412 }, thumb: { s: 0.813, ty: -0.01489, top: 0.15417, bot: 0.93333 } },
  skin_eagle_01: { sheet: { s: 0.7841, ty: -0.01583, top: 0.12412, bot: 0.93208 }, front: { s: 1.1123, ty: 0.12446, top: 0.25644, bot: 0.826 }, thumb: { s: 0.8331, ty: -0.01528, top: 0.175, bot: 0.93542 } },
  skin_eagle_02: { sheet: { s: 0.7852, ty: -0.01392, top: 0.12295, bot: 0.92974 }, front: { s: 1.1141, ty: 0.12686, top: 0.2555, bot: 0.82412 }, thumb: { s: 0.8354, ty: -0.01339, top: 0.175, bot: 0.93333 } },
  skin_eagle_03: { sheet: { s: 0.7863, ty: -0.01476, top: 0.12529, bot: 0.93091 }, front: { s: 1.1159, ty: 0.12822, top: 0.2555, bot: 0.82319 }, thumb: { s: 0.8354, ty: -0.01165, top: 0.17292, bot: 0.93125 } },
  skin_eagle_04: { sheet: { s: 0.7852, ty: -0.01392, top: 0.12295, bot: 0.92974 }, front: { s: 1.1141, ty: 0.12686, top: 0.2555, bot: 0.82412 }, thumb: { s: 0.8354, ty: -0.01339, top: 0.175, bot: 0.93333 } },
  skin_eagle_05: { sheet: { s: 0.7852, ty: -0.01392, top: 0.12295, bot: 0.92974 }, front: { s: 1.1159, ty: 0.12718, top: 0.25644, bot: 0.82412 }, thumb: { s: 0.8354, ty: -0.01339, top: 0.175, bot: 0.93333 } },
  skin_eagle_06: { sheet: { s: 0.816, ty: -0.0194, top: 0.16276, bot: 0.93911 }, front: { s: 1.1178, ty: 0.12856, top: 0.25644, bot: 0.82319 }, thumb: { s: 0.8377, ty: -0.01149, top: 0.175, bot: 0.93125 } },
  skin_eagle_07: { sheet: { s: 0.7863, ty: -0.01384, top: 0.12412, bot: 0.92974 }, front: { s: 1.1141, ty: 0.12686, top: 0.2555, bot: 0.82412 }, thumb: { s: 0.8331, ty: -0.01355, top: 0.17292, bot: 0.93333 } },
  skin_eagle_08: { sheet: { s: 0.7818, ty: -0.01691, top: 0.12295, bot: 0.93326 }, front: { s: 1.1123, ty: 0.1255, top: 0.2555, bot: 0.82506 }, thumb: { s: 0.8331, ty: -0.01355, top: 0.17292, bot: 0.93333 } },
  skin_eagle_09: { sheet: { s: 0.7863, ty: -0.01292, top: 0.12295, bot: 0.92857 }, front: { s: 1.1159, ty: 0.12822, top: 0.2555, bot: 0.82319 }, thumb: { s: 0.8354, ty: -0.01165, top: 0.17292, bot: 0.93125 } },
  skin_eagle_10: { sheet: { s: 0.7875, ty: -0.01191, top: 0.12295, bot: 0.9274 }, front: { s: 1.1141, ty: 0.12686, top: 0.2555, bot: 0.82412 }, thumb: { s: 0.8331, ty: -0.01355, top: 0.17292, bot: 0.93333 } },
  skin_tiger_01: { sheet: { s: 0.8854, ty: -0.01103, top: 0.21897, bot: 0.93443 }, front: { s: 1.0996, ty: 0.12328, top: 0.24895, bot: 0.82506 }, thumb: { s: 0.8241, ty: -0.01415, top: 0.16458, bot: 0.93333 } },
  skin_tiger_02: { sheet: { s: 0.9592, ty: -0.0017, top: 0.26932, bot: 0.92974 }, front: { s: 1.1032, ty: 0.12598, top: 0.24895, bot: 0.82319 }, thumb: { s: 0.8263, ty: -0.01228, top: 0.16458, bot: 0.93125 } },
  skin_tiger_03: { sheet: { s: 0.9626, ty: -0.00146, top: 0.27166, bot: 0.92974 }, front: { s: 1.1014, ty: 0.12463, top: 0.24895, bot: 0.82412 }, thumb: { s: 0.8241, ty: -0.01415, top: 0.16458, bot: 0.93333 } },
  skin_tiger_04: { sheet: { s: 0.9908, ty: -0.00412, top: 0.29508, bot: 0.93443 }, front: { s: 1.1014, ty: 0.12463, top: 0.24895, bot: 0.82412 }, thumb: { s: 0.8241, ty: -0.01415, top: 0.16458, bot: 0.93333 } },
  skin_tiger_05: { sheet: { s: 1.0019, ty: 0.00013, top: 0.29859, bot: 0.93091 }, front: { s: 1.1014, ty: 0.12463, top: 0.24895, bot: 0.82412 }, thumb: { s: 0.8263, ty: -0.01228, top: 0.16458, bot: 0.93125 } },
  skin_tiger_06: { sheet: { s: 1.0056, ty: -0.00079, top: 0.30211, bot: 0.93208 }, front: { s: 1.1014, ty: 0.12463, top: 0.24895, bot: 0.82412 }, thumb: { s: 0.8263, ty: -0.01228, top: 0.16458, bot: 0.93125 } },
  skin_tiger_07: { sheet: { s: 1.0, ty: 0.0, top: 0.29742, bot: 0.93091 }, front: { s: 1.1014, ty: 0.12463, top: 0.24895, bot: 0.82412 }, thumb: { s: 0.8241, ty: -0.01415, top: 0.16458, bot: 0.93333 } },
  skin_tiger_08: { sheet: { s: 0.8869, ty: -0.00678, top: 0.21546, bot: 0.92974 }, front: { s: 1.0978, ty: 0.12194, top: 0.24895, bot: 0.826 }, thumb: { s: 0.8218, ty: -0.01601, top: 0.16458, bot: 0.93542 } },
  skin_tiger_09: { sheet: { s: 0.8869, ty: -0.00989, top: 0.21897, bot: 0.93326 }, front: { s: 1.0978, ty: 0.12194, top: 0.24895, bot: 0.826 }, thumb: { s: 0.8218, ty: -0.01601, top: 0.16458, bot: 0.93542 } },
  skin_tiger_10: { sheet: { s: 0.8869, ty: -0.00781, top: 0.21663, bot: 0.93091 }, front: { s: 1.1014, ty: 0.12463, top: 0.24895, bot: 0.82412 }, thumb: { s: 0.8241, ty: -0.01415, top: 0.16458, bot: 0.93333 } },
  skin_lion_01: { sheet: { s: 0.8628, ty: -0.01049, top: 0.19789, bot: 0.93208 }, front: { s: 0.9872, ty: 0.09992, top: 0.18712, bot: 0.82881 }, thumb: { s: 0.7398, ty: -0.02285, top: 0.08125, bot: 0.9375 } },
  skin_lion_02: { sheet: { s: 0.8883, ty: -0.00772, top: 0.2178, bot: 0.93091 }, front: { s: 0.9872, ty: 0.09992, top: 0.18712, bot: 0.82881 }, thumb: { s: 0.7398, ty: -0.02285, top: 0.08125, bot: 0.9375 } },
  skin_lion_03: { sheet: { s: 0.8099, ty: -0.01313, top: 0.14871, bot: 0.93091 }, front: { s: 0.9872, ty: 0.09992, top: 0.18712, bot: 0.82881 }, thumb: { s: 0.738, ty: -0.0245, top: 0.08125, bot: 0.93958 } },
  skin_lion_04: { sheet: { s: 0.8712, ty: -0.00686, top: 0.20141, bot: 0.92857 }, front: { s: 0.9872, ty: 0.09992, top: 0.18712, bot: 0.82881 }, thumb: { s: 0.738, ty: -0.0245, top: 0.08125, bot: 0.93958 } },
  skin_lion_05: { sheet: { s: 0.844, ty: -0.0088, top: 0.17799, bot: 0.92857 }, front: { s: 0.9887, ty: 0.1011, top: 0.18712, bot: 0.82787 }, thumb: { s: 0.7398, ty: -0.02285, top: 0.08125, bot: 0.9375 } },
  skin_lion_06: { sheet: { s: 0.8172, ty: -0.01263, top: 0.15574, bot: 0.93091 }, front: { s: 0.9887, ty: 0.1011, top: 0.18712, bot: 0.82787 }, thumb: { s: 0.7398, ty: -0.02285, top: 0.08125, bot: 0.9375 } },
  skin_lion_07: { sheet: { s: 0.8712, ty: -0.00686, top: 0.20141, bot: 0.92857 }, front: { s: 0.9887, ty: 0.1011, top: 0.18712, bot: 0.82787 }, thumb: { s: 0.7398, ty: -0.02285, top: 0.08125, bot: 0.9375 } },
  skin_lion_08: { sheet: { s: 0.8574, ty: -0.00784, top: 0.1897, bot: 0.92857 }, front: { s: 0.9887, ty: 0.1011, top: 0.18712, bot: 0.82787 }, thumb: { s: 0.7398, ty: -0.02285, top: 0.08125, bot: 0.9375 } },
  skin_lion_09: { sheet: { s: 0.8466, ty: -0.0106, top: 0.18267, bot: 0.93091 }, front: { s: 0.9887, ty: 0.1011, top: 0.18712, bot: 0.82787 }, thumb: { s: 0.7398, ty: -0.02285, top: 0.08125, bot: 0.9375 } },
  skin_lion_10: { sheet: { s: 0.8615, ty: -0.00957, top: 0.19555, bot: 0.93091 }, front: { s: 0.9872, ty: 0.09992, top: 0.18712, bot: 0.82881 }, thumb: { s: 0.7398, ty: -0.02285, top: 0.08125, bot: 0.9375 } },
};

/** 기본 캐릭터 정규화 조회 — 알 수 없는 id 는 getAvatar() 기본값(fox)과 동일하게 처리 */
export function avatarFit(avatarId?: string | null): AvatarFitSet {
  return (avatarId && AVATAR_FIT[avatarId]) || AVATAR_FIT.fox;
}

/** 스킨 정규화 조회 — 없으면 null */
export function skinFit(skinId?: string | null): SkinFitSet | null {
  return (skinId && SKIN_FIT[skinId]) || null;
}

/** 스킨 360° 시트 경로(/skins/<species>/<nn>_sheet.webp)에서 스킨 id 를 역산 */
export function skinIdFromSheetUrl(url?: string | null): string {
  const m = /\/skins\/([a-z]+)\/(\d{2})_sheet\.webp(?:$|\?)/.exec(String(url || ''));
  return m ? ('skin_' + m[1] + '_' + m[2]) : '';
}

/** CSS 변수(--cs-s, --cs-ty) 로 변환해 .char-norm 에 넘긴다 */
export function fitVars(fit?: CharFit | null): Record<string, string> {
  return fit ? { '--cs-s': String(fit.s), '--cs-ty': String(fit.ty) } : {};
}
