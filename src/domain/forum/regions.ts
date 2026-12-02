export interface ForumCoordinates {
  latitude: number;
  longitude: number;
}

export function readForumCoordinates(
  latitude: string,
  longitude: string,
): ForumCoordinates | undefined {
  const decimal = /^-?\d{1,3}(?:\.\d{1,6})?$/;
  if (!decimal.test(latitude.trim()) || !decimal.test(longitude.trim())) return undefined;
  const position = { latitude: Number(latitude), longitude: Number(longitude) };
  return Math.abs(position.latitude) <= 90 && Math.abs(position.longitude) <= 180
    ? position
    : undefined;
}

const regions = [
  ['110000', '北京', 39.904, 116.407],
  ['120000', '天津', 39.084, 117.201],
  ['130000', '河北', 38.042, 114.514],
  ['140000', '山西', 37.871, 112.549],
  ['150000', '内蒙古', 40.842, 111.749],
  ['210000', '辽宁', 41.805, 123.432],
  ['220000', '吉林', 43.817, 125.323],
  ['230000', '黑龙江', 45.803, 126.535],
  ['310000', '上海', 31.23, 121.474],
  ['320000', '江苏', 32.06, 118.796],
  ['330000', '浙江', 30.274, 120.155],
  ['340000', '安徽', 31.82, 117.227],
  ['350000', '福建', 26.074, 119.297],
  ['360000', '江西', 28.682, 115.858],
  ['370000', '山东', 36.651, 117.12],
  ['410000', '河南', 34.746, 113.625],
  ['420000', '湖北', 30.593, 114.305],
  ['430000', '湖南', 28.228, 112.938],
  ['440000', '广东', 23.129, 113.264],
  ['450000', '广西', 22.817, 108.367],
  ['460000', '海南', 20.044, 110.199],
  ['500000', '重庆', 29.563, 106.552],
  ['510000', '四川', 30.572, 104.066],
  ['520000', '贵州', 26.647, 106.63],
  ['530000', '云南', 25.038, 102.718],
  ['540000', '西藏', 29.65, 91.116],
  ['610000', '陕西', 34.341, 108.94],
  ['620000', '甘肃', 36.061, 103.834],
  ['630000', '青海', 36.617, 101.778],
  ['640000', '宁夏', 38.487, 106.23],
  ['650000', '新疆', 43.825, 87.616],
  ['710000', '台湾', 25.033, 121.565],
  ['810000', '香港', 22.319, 114.17],
  ['820000', '澳门', 22.198, 113.543],
] as const;

export const forumRegions = regions.map(([value, label, lat, lng]) => ({ value, label, lat, lng }));
const byCode = new Map<string, (typeof forumRegions)[number]>(
  forumRegions.map((region) => [region.value, region]),
);

export function getForumRegion(code: string) {
  return byCode.get(code);
}
