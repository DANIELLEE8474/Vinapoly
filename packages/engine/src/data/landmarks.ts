// Second set of names for the streets (DECISIONS D37, house rule `landmarkNames`): Vietnamese places known for a
// landmark everyone recognises. Same prices and colour groups as the street names; only the labels change.
// `img` is a stable slug for the picture to add later (e.g. client/public/landmarks/<img>.webp).
import { BOARD } from './board';
import { CARD_BY_ID } from './cards';

export interface Landmark {
  /** Shown on the board, in the log, everywhere a street name would be. */
  place: string;
  /** The landmark itself, shown on the tile card. */
  sight: string;
  img: string;
}

/** By tile index. Cheapest group (brown) up north in the mountains, the dark blues are the two big cities. */
export const LANDMARKS: Readonly<Record<number, Landmark>> = {
  1: { place: 'Hà Giang', sight: 'Cột cờ Lũng Cú', img: 'ha-giang' },
  3: { place: 'Cao Bằng', sight: 'Thác Bản Giốc', img: 'cao-bang' },
  6: { place: 'Điện Biên', sight: 'Đồi A1', img: 'dien-bien' },
  8: { place: 'Mộc Châu', sight: 'Đồi chè trái tim', img: 'moc-chau' },
  9: { place: 'Sa Pa', sight: 'Đỉnh Fansipan', img: 'sa-pa' },
  11: { place: 'Ninh Bình', sight: 'Tràng An', img: 'ninh-binh' },
  13: { place: 'Phong Nha', sight: 'Động Phong Nha', img: 'phong-nha' },
  14: { place: 'Huế', sight: 'Đại Nội', img: 'hue' },
  16: { place: 'Mũi Né', sight: 'Đồi cát bay', img: 'mui-ne' },
  18: { place: 'Nha Trang', sight: 'Tháp Bà Ponagar', img: 'nha-trang' },
  19: { place: 'Đà Lạt', sight: 'Hồ Xuân Hương', img: 'da-lat' },
  21: { place: 'Quy Nhơn', sight: 'Eo Gió', img: 'quy-nhon' },
  23: { place: 'Hội An', sight: 'Chùa Cầu', img: 'hoi-an' },
  24: { place: 'Đà Nẵng', sight: 'Cầu Rồng', img: 'da-nang' },
  26: { place: 'Cần Thơ', sight: 'Chợ nổi Cái Răng', img: 'can-tho' },
  27: { place: 'Vũng Tàu', sight: 'Hải đăng Vũng Tàu', img: 'vung-tau' },
  29: { place: 'Phú Quốc', sight: 'Bãi Sao', img: 'phu-quoc' },
  31: { place: 'Cát Bà', sight: 'Vịnh Lan Hạ', img: 'cat-ba' },
  32: { place: 'Yên Tử', sight: 'Chùa Đồng', img: 'yen-tu' },
  34: { place: 'Hạ Long', sight: 'Vịnh Hạ Long', img: 'ha-long' },
  37: { place: 'Sài Gòn', sight: 'Chợ Bến Thành', img: 'sai-gon' },
  39: { place: 'Hà Nội', sight: 'Hồ Gươm', img: 'ha-noi' },
};

/** A tile's name in the chosen set. */
export function tileLabel(tile: number, landmarks: boolean): string {
  const t = BOARD[tile];
  if (!t) return `ô ${tile}`;
  return (landmarks && LANDMARKS[tile]?.place) || t.name;
}

/** A card's text in the chosen set: a card sending you to a street names the place instead. */
export function cardText(id: string, landmarks: boolean): string {
  const c = CARD_BY_ID[id];
  if (!c) return id;
  if (!landmarks || c.effect.k !== 'moveTo' || !LANDMARKS[c.effect.tile]) return c.text;
  return c.text.split(BOARD[c.effect.tile].name).join(LANDMARKS[c.effect.tile].place);
}

/** "Bến xe Mỹ Đình" -> "ben-xe-my-dinh": file-name-safe, no accents. */
export function slugify(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Where a tile's picture lives, without the extension (D38): "tiles/<street or tile name>" for the street set and
 * every non-street tile, "landmarks/<img>" for a street in the landmark set.
 */
export function artKey(tile: number, landmarks: boolean): string {
  const lm = landmarks ? LANDMARKS[tile] : undefined;
  return lm ? `landmarks/${lm.img}` : `tiles/${slugify(BOARD[tile]?.name ?? String(tile))}`;
}
