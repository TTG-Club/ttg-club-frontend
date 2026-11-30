import { isbot } from 'isbot';

import { useOnlineHeartbeat } from '~infrastructure/analytics/composables';

/**
 * Плагин учёта посетителей онлайн: отметки идут, пока открыт сайт. Роботов не
 * считаем: поисковики выполняют JS, но не хранят cookie, и каждая их страница
 * становилась новым гостем.
 */
export default defineNuxtPlugin(() => {
  if (navigator.webdriver || isbot(navigator.userAgent)) {
    return;
  }

  useOnlineHeartbeat();
});
