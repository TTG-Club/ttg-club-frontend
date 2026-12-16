import {
  WORKSHOP_IMAGE_LIMIT,
  WORKSHOP_IMAGE_MIME_TYPES,
  WORKSHOP_REMOTE_IMAGE_NAME,
} from './constants';

/**
 * Файл, который бэкенд точно не примет по размеру: о нём сообщаем сразу,
 * не отправляя запрос.
 * @param file - выбранный файл
 */
export function isWorkshopImageTooLarge(file: File): boolean {
  return file.size > WORKSHOP_IMAGE_LIMIT.maxBytes;
}

/**
 * Подходит ли тип файла: перетащить, в отличие от диалога выбора, можно
 * что угодно.
 * @param file - выбранный файл
 */
export function isWorkshopImageTypeAllowed(file: File): boolean {
  return WORKSHOP_IMAGE_MIME_TYPES.has(file.type);
}

/**
 * Список с элементом, переставленным на соседнее место.
 * @param images - адреса картинок
 * @param index - номер переставляемой картинки
 * @param offset - `-1` — на место раньше, `1` — позже
 * @returns новый список или прежний, если двигать некуда
 */
export function moveGalleryImage(
  images: ReadonlyArray<string>,
  index: number,
  offset: -1 | 1,
): Array<string> {
  const target = index + offset;
  const current = images[index];
  const neighbour = images[target];

  if (current === undefined || neighbour === undefined) {
    return [...images];
  }

  return images.map((image, position) => {
    if (position === index) {
      return neighbour;
    }

    return position === target ? current : image;
  });
}

/**
 * Список без картинки с указанным номером.
 * @param images - адреса картинок
 * @param index - номер убираемой картинки
 */
export function removeGalleryImage(
  images: ReadonlyArray<string>,
  index: number,
): Array<string> {
  return images.filter((_image, position) => position !== index);
}

/**
 * Ссылка на картинку, перетащенную из другого окна браузера. Сначала берётся
 * адрес самой картинки из HTML: в списке ссылок у картинки внутри ссылки
 * стоит адрес страницы, на которую она ведёт.
 * @param imageSource - атрибут `src` картинки из перетащенного HTML
 * @param uriList - перетащенный список ссылок (`text/uri-list`)
 * @returns ссылка http(s) или `data:image`; `undefined`, если её нет
 */
export function getDroppedImageUrl(
  imageSource: string | null | undefined,
  uriList: string,
): string | undefined {
  // Строки с решёткой в text/uri-list — комментарии
  const links = uriList.split(/\r?\n/).filter((line) => !line.startsWith('#'));

  return [imageSource ?? '', ...links]
    .map((link) => link.trim())
    .find((link) => /^(?:https?:\/\/|data:image\/)/i.test(link));
}

/**
 * Имя файла из ссылки на картинку.
 * @param url - ссылка на картинку
 */
export function getRemoteImageName(url: string): string {
  if (url.startsWith('data:')) {
    return WORKSHOP_REMOTE_IMAGE_NAME;
  }

  return (
    new URL(url).pathname.split('/').findLast(Boolean)
    ?? WORKSHOP_REMOTE_IMAGE_NAME
  );
}
