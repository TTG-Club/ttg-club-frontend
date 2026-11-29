import type { Subscription } from './schema';
import type { SubscriptionSummary } from './types';

import { sortBy } from 'es-toolkit';
import { z } from 'zod';

import {
  AUTH_ERROR_STATUS_TEXT,
  AUTH_NETWORK_ERROR_TEXT,
  AUTH_SERVER_ERROR_TEXT,
  GREETINGS,
  REWARD_PERK_LABELS,
  ROLE_LABELS,
  SUBSCRIPTION_DATE_FORMAT,
  SUBSCRIPTION_DATE_LOCALE,
  SUBSCRIPTION_STATUS,
  SUBSCRIPTION_TYPE_LABELS,
} from './constants';
import { apiErrorSchema } from './schema';

const httpErrorSchema = z.object({ statusCode: z.number() });

/**
 * Возвращает приветствие для текущего часа.
 * @param hour - час от 0 до 23
 */
export function getGreeting(hour: number): string {
  const greeting = GREETINGS.find(({ untilHour }) => hour < untilHour);

  return greeting?.text ?? '';
}

/**
 * Достаёт HTTP-статус из ошибки запроса, если он есть.
 * @param error - пойманная ошибка `$fetch`
 */
export function getErrorStatus(error: unknown): number | undefined {
  const parsed = httpErrorSchema.safeParse(error);

  return parsed.success ? parsed.data.statusCode : undefined;
}

/**
 * Достаёт `message` из тела ошибки. Бэкенд иногда отдаёт ответ сервиса
 * авторизации как есть: JSON-строкой вместо объекта или JSON-строкой внутри
 * `message`, поэтому строки разбираются ещё раз.
 * @param value - тело ответа или вложенное в него сообщение
 * @param depth - сколько раз ещё можно разобрать вложенный JSON
 */
function extractErrorMessage(value: unknown, depth = 2): string | undefined {
  if (typeof value === 'string') {
    if (depth === 0) {
      return undefined;
    }

    try {
      return extractErrorMessage(JSON.parse(value), depth - 1);
    } catch {
      return undefined;
    }
  }

  const parsed = apiErrorSchema.shape.data.safeParse(value);

  if (!parsed.success) {
    return undefined;
  }

  const { message } = parsed.data;

  // Вложенный JSON разбираем, обычный текст отдаём как есть
  return message.trimStart().startsWith('{')
    ? extractErrorMessage(message, depth)
    : message;
}

/**
 * Текст ошибки бэкенда или запасной, если его нет.
 * @param error - пойманная ошибка `$fetch`
 * @param fallback - текст на случай ошибки без причины
 */
export function getApiErrorMessage(error: unknown, fallback: string): string {
  const data = z.object({ data: z.unknown() }).safeParse(error);

  return (data.success && extractErrorMessage(data.data.data)) || fallback;
}

/**
 * Текст ошибки входа и пароля: причина от сервера, иначе — по HTTP-статусу,
 * иначе — запасной текст с кодом ответа, чтобы ошибку можно было назвать.
 * @param error - пойманная ошибка `$fetch`
 * @param fallback - что не удалось сделать
 */
export function getAuthErrorMessage(error: unknown, fallback: string): string {
  const message = getApiErrorMessage(error, '');

  if (message) {
    return message;
  }

  const status = getErrorStatus(error);

  if (!status) {
    return AUTH_NETWORK_ERROR_TEXT;
  }

  if (status >= 500) {
    return AUTH_SERVER_ERROR_TEXT;
  }

  return AUTH_ERROR_STATUS_TEXT[status] ?? `${fallback} (код ${status})`;
}

/**
 * Ключ из ссылки письма: в query он одной строкой.
 * @param value - значение `token` из query
 */
export function getQueryToken(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined;
}

/**
 * Подписи ролей пользователя.
 * @param roles - роли из профиля
 */
export function getRoleLabels(roles: readonly string[]): string[] {
  return roles.map((role) => ROLE_LABELS[role] ?? role);
}

/**
 * Подписи наград за промокод.
 * @param perks - коды наград
 */
export function getPerkLabels(perks: readonly string[]): string[] {
  return perks.map((perk) => REWARD_PERK_LABELS[perk] ?? perk);
}

/**
 * Подпись типа подписки и срока: «Подарочная · 3 мес.».
 * @param subscription - подписка
 * @param monthsLabel - подпись месяцев
 */
export function getSubscriptionCaption(
  subscription: Subscription,
  monthsLabel: string,
): string {
  const type = subscription.type
    ? SUBSCRIPTION_TYPE_LABELS[subscription.type]
    : undefined;

  const months = subscription.durationMonths
    ? `${subscription.durationMonths} ${monthsLabel}`
    : undefined;

  return [type, months].filter(Boolean).join(' · ');
}

/**
 * Дата подписки в виде `ДД.ММ.ГГГГ`; битая или пустая — пустая строка.
 * @param value - ISO-дата
 */
export function formatSubscriptionDate(value?: string | null): string {
  if (!value) {
    return '';
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toLocaleDateString(
    SUBSCRIPTION_DATE_LOCALE,
    SUBSCRIPTION_DATE_FORMAT,
  );
}

/**
 * Последняя по окончанию подписка с нужным статусом.
 * @param subscriptions - подписки пользователя
 * @param status - статус
 */
function findLatest(
  subscriptions: readonly Subscription[],
  status: string,
): Subscription | undefined {
  const matching = subscriptions.filter((item) => item.status === status);

  return sortBy(matching, [(item) => item.expiresAt ?? '']).at(-1);
}

/**
 * Разбирает подписки на активную, ожидающую запуска и истёкшую.
 * @param subscriptions - подписки пользователя
 */
export function getSubscriptionSummary(
  subscriptions: readonly Subscription[],
): SubscriptionSummary {
  return {
    active: findLatest(subscriptions, SUBSCRIPTION_STATUS.active),
    registered: subscriptions.find(
      (item) => item.status === SUBSCRIPTION_STATUS.registered,
    ),
    expired: findLatest(subscriptions, SUBSCRIPTION_STATUS.expired),
  };
}
