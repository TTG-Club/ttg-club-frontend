import type { IncomingMessage } from 'node:http';
import type { LookupFunction } from 'node:net';

import { lookup } from 'node:dns';
import { request as requestHttp } from 'node:http';
import { request as requestHttps } from 'node:https';

import {
  REMOTE_IMAGE_MAX_BYTES,
  REMOTE_IMAGE_MAX_REDIRECTS,
  REMOTE_IMAGE_MIME_TYPES,
  REMOTE_IMAGE_REQUEST_HEADERS,
  REMOTE_IMAGE_TIMEOUT_MS,
} from '../model';
import { isAllowedRemoteUrl, isPublicAddress } from '../utils';

/** Скачанная картинка. */
export interface RemoteImage {
  content: Buffer;
  contentType: string;
}

/**
 * Разрешение имени хоста, которое отказывает внутренним адресам. Проверка
 * стоит в самом соединении: между ней и запросом адрес подменить нельзя.
 */
const lookupPublicAddress: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    const [first] = addresses ?? [];

    if (error || !first) {
      callback(error ?? new Error('Host is not resolved'), '', 0);

      return;
    }

    if (!addresses.every(({ address }) => isPublicAddress(address))) {
      callback(new Error('Host address is not public'), '', 0);

      return;
    }

    if (options.all) {
      callback(null, addresses);

      return;
    }

    callback(null, first.address, first.family);
  });
};

/**
 * Один GET-запрос без переадресаций.
 * @param url - проверенная ссылка
 * @param signal - общий предел времени
 */
function openRemote(url: URL, signal: AbortSignal): Promise<IncomingMessage> {
  const request = url.protocol === 'https:' ? requestHttps : requestHttp;

  return new Promise((resolve, reject) => {
    request(
      url,
      {
        headers: REMOTE_IMAGE_REQUEST_HEADERS,
        lookup: lookupPublicAddress,
        // Без общего пула: в нём могло остаться соединение без проверки адреса
        agent: false,
        signal,
      },
      resolve,
    )
      .on('error', reject)
      .end();
  });
}

/**
 * Читает ответ, обрывая его на пределе размера.
 * @param response - ответ чужого сайта
 */
async function readContent(response: IncomingMessage): Promise<Buffer> {
  const chunks: Array<Buffer> = [];

  let size = 0;

  for await (const chunk of response) {
    const part = Buffer.from(chunk);

    size += part.length;

    if (size > REMOTE_IMAGE_MAX_BYTES) {
      throw new Error('Image is too large');
    }

    chunks.push(part);
  }

  return Buffer.concat(chunks);
}

/**
 * Скачивает картинку по ссылке. Каждая переадресация проверяется так же,
 * как исходная ссылка.
 * @param source - ссылка на картинку
 * @returns содержимое и тип; при любой неудаче — ошибка
 */
export async function downloadRemoteImage(
  source: string,
): Promise<RemoteImage> {
  const signal = AbortSignal.timeout(REMOTE_IMAGE_TIMEOUT_MS);

  let url = new URL(source);

  for (let i = 0; i <= REMOTE_IMAGE_MAX_REDIRECTS; i++) {
    if (!isAllowedRemoteUrl(url)) {
      throw new Error('URL is not allowed');
    }

    const response = await openRemote(url, signal);
    const { statusCode = 0, headers } = response;

    if (statusCode >= 300 && statusCode < 400 && headers.location) {
      response.destroy();
      url = new URL(headers.location, url);

      continue;
    }

    const contentType =
      headers['content-type']?.split(';')[0]?.trim().toLowerCase() ?? '';

    if (statusCode !== 200 || !REMOTE_IMAGE_MIME_TYPES.has(contentType)) {
      response.destroy();

      throw new Error(`Unexpected response: ${statusCode} ${contentType}`);
    }

    return { content: await readContent(response), contentType };
  }

  throw new Error('Too many redirects');
}
