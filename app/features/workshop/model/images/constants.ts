/** Ручки картинок мастерской: загрузка в S3, галереи и обложки. */
export const WORKSHOP_IMAGES_API_PATH = '/api/v1/workshop/images';

/** Ручка сайта, которая скачивает картинку по ссылке. */
export const WORKSHOP_REMOTE_IMAGE_API_PATH = '/api/workshop/remote-image';

/** Имя файла, если из ссылки его не взять. */
export const WORKSHOP_REMOTE_IMAGE_NAME = 'image';

/** Последний сегмент ручки обложки: `/api/v1/workshop/images/CLASS/1/cover`. */
export const WORKSHOP_IMAGES_COVER_SEGMENT = 'cover';

/** Ручка токена существа: `/api/v1/workshop/images/creatures/12/token`. */
export const WORKSHOP_IMAGES_TOKEN_PATH = {
  section: 'creatures',
  segment: 'token',
} as const;

/**
 * Раздел записи, к которой привязана картинка: значения совпадают с
 * `ImageType` бэкенда.
 */
export enum WorkshopImageType {
  CLASS = 'CLASS',
  SUBCLASS = 'SUBCLASS',
  RACE = 'RACE',
  CREATURE = 'CREATURE',
  GOD = 'GOD',
  ITEM = 'ITEM',
  MAGIC_ITEM = 'MAGIC_ITEM',
  WEAPON = 'WEAPON',
  ARMOR = 'ARMOR',
}

/**
 * Вкладка «Изображения» в редакторах с вкладками (класс, архетип, раса).
 * У остальных редакторов блок картинок стоит под формой.
 */
export const WORKSHOP_IMAGES_TAB = 'images';

/** Разделы, у записей которых есть обложка карточки. */
export const WORKSHOP_COVER_IMAGE_TYPES: ReadonlySet<WorkshopImageType> =
  new Set([WorkshopImageType.CLASS, WorkshopImageType.RACE]);

/** Ограничения загрузки: бэкенд проверяет то же самое. */
export const WORKSHOP_IMAGE_LIMIT = {
  /** Предел размера файла, байт. */
  maxBytes: 10 * 1024 * 1024,
  /** Предел картинок в галерее. */
  maxGallery: 50,
} as const;

/** Типы файлов, которые принимает бэкенд. */
export const WORKSHOP_IMAGE_MIME_TYPES: ReadonlySet<string> = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/bmp',
]);

/** Типы файлов в диалоге выбора. */
export const WORKSHOP_IMAGE_ACCEPT = [...WORKSHOP_IMAGE_MIME_TYPES].join(',');

/** Подписи блока картинок. */
export const WORKSHOP_IMAGE_TEXT = {
  title: 'Изображения',
  description:
    'Файлы перекодируются в WebP и уменьшаются до 2048 пикселей по большей стороне. Изменения сохраняются сразу.',
  coverTitle: 'Обложка карточки',
  coverDescription:
    'Картинка в списке раздела. Новый файл заменяет прежнюю обложку.',
  coverInherited:
    'У разновидности своей обложки нет: показывается обложка основной расы.',
  coverMissing: 'Обложки пока нет',
  uploadCover: 'Загрузить обложку',
  galleryTitle: 'Галерея',
  galleryDescription:
    'Картинки в карточке записи. Первая — главная, порядок меняется стрелками.',
  galleryEmpty: 'В галерее пока нет картинок',
  drop: 'Перетащите картинки сюда или нажмите, чтобы выбрать файлы: PNG, JPG, WebP или BMP до 10 МБ',
  dropBusy: 'Сохраняем изменения…',
  uploaded: 'Картинка загружена',
  coverUploaded: 'Обложка обновлена',
  saved: 'Галерея сохранена',
  removed: 'Картинка убрана из галереи',
  loadError: 'Не удалось загрузить картинки',
  uploadError: 'Не удалось загрузить картинку',
  saveError: 'Не удалось сохранить галерею',
  retry: 'Попробовать снова',
  tooLarge: 'Файл больше 10 МБ',
  linkError:
    'Сайт не отдал картинку. Сохраните её на компьютер и перетащите файл.',
  linkMissing: 'В перетащенном нет картинки',
  wrongType: 'Подходят только PNG, JPG, WebP и BMP',
  galleryFull: 'В галерее уже 50 картинок',
  moveUp: 'Раньше',
  moveDown: 'Позже',
  remove: 'Убрать из галереи',
  open: 'Открыть в новой вкладке',
  removeTitle: 'Убрать картинку?',
  removeDescription:
    'Картинка пропадёт из галереи записи. Файл останется в хранилище: им могут пользоваться другие записи.',
  removeConfirm: 'Убрать',
  cancel: 'Отмена',
  imageAlt: 'Картинка записи',
  coverAlt: 'Обложка записи',
} as const;

/** Подписи блока токена существа. */
export const WORKSHOP_TOKEN_TEXT = {
  title: 'Токен',
  description:
    'Круглая картинка в карточке существа, показывается перед галереей. Новый файл заменяет прежний токен.',
  missing: 'Токена пока нет',
  upload: 'Загрузить токен',
  remove: 'Удалить',
  uploaded: 'Токен обновлён',
  removed: 'Токен удалён',
  loadError: 'Не удалось загрузить токен',
  uploadError: 'Не удалось загрузить токен',
  removeError: 'Не удалось удалить токен',
  removeTitle: 'Удалить токен?',
  removeDescription: 'Токен пропадёт из карточки существа и из списка токенов.',
  alt: 'Токен существа',
} as const;

/** Иконки блока картинок. */
export const WORKSHOP_IMAGE_ICON = {
  title: 'tabler:photo',
  upload: 'tabler:upload',
  busy: 'tabler:loader-2',
  moveUp: 'tabler:arrow-left',
  moveDown: 'tabler:arrow-right',
  remove: 'tabler:trash',
  open: 'tabler:external-link',
  empty: 'tabler:photo-off',
} as const;
