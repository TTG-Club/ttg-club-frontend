import ms from 'ms';

/** Предел размера скачиваемой картинки, байт: столько же принимает бэкенд. */
export const REMOTE_IMAGE_MAX_BYTES = 10 * 1024 * 1024;

/** Сколько ждать картинку целиком, вместе с переадресациями, мс. */
export const REMOTE_IMAGE_TIMEOUT_MS = ms('15s');

/** Сколько переадресаций пройти, прежде чем сдаться. */
export const REMOTE_IMAGE_MAX_REDIRECTS = 3;

/** Типы картинок, которые принимает бэкенд. */
export const REMOTE_IMAGE_MIME_TYPES: ReadonlySet<string> = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/bmp',
]);

/**
 * Заголовки запроса: сайты, отдающие AVIF «по умению браузера», пришлют
 * подходящий формат.
 */
export const REMOTE_IMAGE_REQUEST_HEADERS = {
  'accept': [...REMOTE_IMAGE_MIME_TYPES].join(','),
  'user-agent': 'Mozilla/5.0 (compatible; ImageFetcher/1.0)',
} as const;

/** Служебные и внутренние сети IPv4: туда сервер не ходит. */
export const PRIVATE_IPV4_SUBNETS: ReadonlyArray<readonly [string, number]> = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
];

/** Единственный публичный диапазон IPv6. */
export const PUBLIC_IPV6_SUBNET = ['2000::', 3] as const;

/** Служебные сети внутри публичного диапазона: туннели и документация. */
export const PRIVATE_IPV6_SUBNETS: ReadonlyArray<readonly [string, number]> = [
  ['2001::', 23],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['3fff::', 20],
];
