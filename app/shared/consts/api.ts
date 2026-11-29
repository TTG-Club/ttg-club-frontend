/** Вход по логину или почте. */
export const AUTH_SIGN_IN_PATH = '/api/v1/auth/signin';

/**
 * Продление сессии. Refresh-cookie бэкенд ставит только на `/api/v1/auth`,
 * поэтому продлить сессию может лишь браузер, а не SSR-запрос страницы.
 */
export const AUTH_REFRESH_PATH = '/api/v1/auth/refresh';

/** Выход из аккаунта. */
export const AUTH_SIGN_OUT_PATH = '/api/v1/auth/signout';

/** Регистрация. */
export const AUTH_SIGN_UP_PATH = '/api/v1/auth/signup';

/** Проверка, свободны ли имя пользователя или почта: занято — 409. */
export const AUTH_EXIST_PATH = '/api/v1/auth/exist';

/** Подтверждение почты по ссылке из письма. */
export const AUTH_VERIFY_EMAIL_PATH = '/api/v1/auth/verify-email';

/**
 * Письмо со ссылкой на сброс пароля: `GET ?email=`. Бэкенд отвечает только
 * статусом: неизвестная почта — тоже 200, кривая — 400 без тела.
 */
export const PASSWORD_RESET_REQUEST_PATH = '/api/v1/auth/change/password';

/**
 * Проверка ссылки сброса: годная — 200, просроченная — 400, а причина лежит
 * JSON-строкой в `message`.
 */
export const PASSWORD_RESET_VALIDATE_PATH =
  '/api/v1/auth/password/reset-token/validate';

/**
 * Новый пароль по ссылке сброса: `POST { resetToken, password }`. Ошибку
 * сервиса авторизации бэкенд отдаёт как есть, JSON-ом в `text/plain`.
 */
export const PASSWORD_RESET_CONFIRM_PATH = '/api/v1/auth/change/password';

/**
 * Смена пароля вошедшего пользователя: `POST { currentPassword, password }`,
 * токен бэкенд берёт из куки сессии.
 */
export const ACCOUNT_CHANGE_PASSWORD_PATH = '/api/v1/auth/change/password';

/**
 * Отображаемое имя. Бэкенд сам переименовывает автора в уже оставленных
 * комментариях.
 */
export const USER_DISPLAY_NAME_PATH = '/api/v1/user/display-name';

/**
 * Источники по умолчанию: `GET` отдаёт все книги группами, снятые — с
 * `default: false`; `PUT` сохраняет снятые книги.
 */
export const USER_SOURCES_PATH = '/api/v1/user/sources';

/** Сервис подписок; активация — `/{id}/activate`. */
export const SUBSCRIPTIONS_PATH = '/api/subscriptions';

/** Подписки текущего пользователя. */
export const SUBSCRIPTIONS_MY_PATH = `${SUBSCRIPTIONS_PATH}/my`;

/** Погашение промокода: выдаёт награды и регистрирует подписку. */
export const SUBSCRIPTIONS_REDEEM_PATH = `${SUBSCRIPTIONS_PATH}/redeem`;

/** Учёт посетителей онлайн: бэкенд пересылает отметку в сервис онлайна. */
export const ONLINE_HEARTBEAT_PATH = '/api/online/heartbeat';

/** Учёт работы с инструментами сайта: бэкенд пересылает отметку в сервис онлайна. */
export const FEATURE_USAGE_PATH = '/api/online/usage';
