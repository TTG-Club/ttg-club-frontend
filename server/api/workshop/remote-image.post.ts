import { consola } from 'consola';
import { z } from 'zod';

import { downloadRemoteImage } from '#server/domain/remote-image';
import { Role } from '#shared/types';

const bodySchema = z.object({
  url: z.url({ protocol: /^https?$/ }).max(4096),
});

/**
 * Скачивает картинку с чужого сайта для мастерской: при перетаскивании из
 * другого окна браузер часто передаёт только ссылку, а сама страница
 * скачать чужой файл не может. Доступно тем, кто правит записи.
 */
export default defineEventHandler(async (event) => {
  const roles = await getVisitorRoles(event);

  if (!roles) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' });
  }

  if (!roles.includes(Role.ADMIN) && !roles.includes(Role.MODERATOR)) {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden' });
  }

  const { url } = await readValidatedBody(event, bodySchema.parse);

  try {
    const { content, contentType } = await downloadRemoteImage(url);

    setResponseHeaders(event, {
      'content-type': contentType,
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    });

    return content;
  } catch (error) {
    // Причину видит только журнал: по ней можно было бы изучать сеть сервера
    consola.warn('[remote-image] картинка не скачалась', error);

    throw createError({
      statusCode: 422,
      statusMessage: 'Image is unavailable',
    });
  }
});
