/**
 * EPSG:5179 (UTM-K / GRS80) ↔ WGS84 ↔ KoreaCiv 평면 km 좌표 변환 공통 유틸
 * server.ts와 src/services/publicApis.ts가 동일한 투영 공식을 공유합니다.
 */
const GRS80_A = 6378137.0;
const GRS80_F = 1 / 298.257222101;
const GRS80_E2 = 2 * GRS80_F - GRS80_F * GRS80_F;
const GRS80_EP2 = GRS80_E2 / (1 - GRS80_E2);
const GRS80_E1 = (1 - Math.sqrt(1 - GRS80_E2)) / (1 + Math.sqrt(1 - GRS80_E2));
const UTMK_K0 = 0.9996;
const UTMK_FE = 1_000_000.0;
const UTMK_FN = 2_000_000.0;
const UTMK_LON0_RAD = (127.5 * Math.PI) / 180;
const UTMK_LAT0_RAD = (38.0 * Math.PI) / 180;
const UTMK_M0 =
  GRS80_A *
  ((1 - GRS80_E2 / 4 - (3 * GRS80_E2 ** 2) / 64 - (5 * GRS80_E2 ** 3) / 256) * UTMK_LAT0_RAD -
    ((3 * GRS80_E2) / 8 + (3 * GRS80_E2 ** 2) / 32 + (45 * GRS80_E2 ** 3) / 1024) *
      Math.sin(2 * UTMK_LAT0_RAD) +
    ((15 * GRS80_E2 ** 2) / 256 + (45 * GRS80_E2 ** 3) / 1024) * Math.sin(4 * UTMK_LAT0_RAD) -
    ((35 * GRS80_E2 ** 3) / 3072) * Math.sin(6 * UTMK_LAT0_RAD));

const KM_PER_DEG_LAT = 110.95;
const KM_PER_DEG_LON = 111.32 * Math.cos((36.0 * Math.PI) / 180);

export function epsg5179ToWgs84(easting: number, northing: number): { lat: number; lon: number } {
  if (Math.abs(easting) < 1000) {
    return { lat: northing, lon: easting };
  }
  const xUtm = easting - UTMK_FE;
  const yUtm = northing - UTMK_FN;
  const M = UTMK_M0 + yUtm / UTMK_K0;
  const mu =
    M / (GRS80_A * (1 - GRS80_E2 / 4 - (3 * GRS80_E2 ** 2) / 64 - (5 * GRS80_E2 ** 3) / 256));
  const phi1 =
    mu +
    ((3 * GRS80_E1) / 2 - (27 * GRS80_E1 ** 3) / 32) * Math.sin(2 * mu) +
    ((21 * GRS80_E1 ** 2) / 16 - (55 * GRS80_E1 ** 4) / 32) * Math.sin(4 * mu) +
    ((151 * GRS80_E1 ** 3) / 96) * Math.sin(6 * mu) +
    ((1097 * GRS80_E1 ** 4) / 512) * Math.sin(8 * mu);

  const sinP = Math.sin(phi1);
  const cosP = Math.cos(phi1);
  const tanP = Math.tan(phi1);
  const N1 = GRS80_A / Math.sqrt(1 - GRS80_E2 * sinP * sinP);
  const T1 = tanP * tanP;
  const C1 = GRS80_EP2 * cosP * cosP;
  const R1 = (GRS80_A * (1 - GRS80_E2)) / Math.pow(1 - GRS80_E2 * sinP * sinP, 1.5);
  const D = xUtm / (N1 * UTMK_K0);

  const latRad =
    phi1 -
    ((N1 * tanP) / R1) *
      ((D * D) / 2 -
        ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * GRS80_EP2) * D ** 4) / 24 +
        ((61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * GRS80_EP2 - 3 * C1 * C1) * D ** 6) / 720);

  const lonRad =
    UTMK_LON0_RAD +
    (D -
      ((1 + 2 * T1 + C1) * D ** 3) / 6 +
      ((5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * GRS80_EP2 + 24 * T1 * T1) * D ** 5) / 120) /
      cosP;

  return {
    lat: (latRad * 180) / Math.PI,
    lon: (lonRad * 180) / Math.PI,
  };
}

export function epsg5179ToPlanarKm(easting: number, northing: number): [number, number] {
  const { lat, lon } = epsg5179ToWgs84(easting, northing);
  const x = (lon - 127.5) * KM_PER_DEG_LON;
  const y = (36.0 - lat) * KM_PER_DEG_LAT;
  return [Math.round(x * 100) / 100, Math.round(y * 100) / 100];
}
