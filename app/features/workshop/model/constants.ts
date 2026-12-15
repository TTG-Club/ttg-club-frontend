import type { Component, InjectionKey } from 'vue';

import type { SelectOption } from './types';

import { ABILITIES } from '~tools/model';

/** Адрес мастерской. */
export const WORKSHOP_ROUTE = '/workshop';

/** Ручки мастерской: создание, правка и ревизии записей. */
export const WORKSHOP_API_PATH = '/api/v1/workshop';

/**
 * Картинки и история изменений правки записи: рамка правки отдаёт их панели
 * кнопок формы, и та выводит их над собой, чтобы «Сохранить», «Предпросмотр»
 * и «Отмена» стояли в самом низу.
 */
export const WORKSHOP_FRAME_EXTRAS_KEY: InjectionKey<Component> = Symbol(
  'workshop-frame-extras',
);

/** Последний сегмент ручки предпросмотра: `/api/v1/workshop/spells/preview`. */
export const WORKSHOP_PREVIEW_SEGMENT = 'preview';

/** Префикс ручек справочника: запись читается по адресу её страницы. */
export const REFERENCE_API_PATH = '/api/v1';

/** Окончание адреса страницы правки. */
export const WORKSHOP_EDIT_SUFFIX = '/edit';

/** Окончание адреса страницы создания. */
export const WORKSHOP_CREATE_SUFFIX = '/create';

/** Книги для выбора источника. */
export const WORKSHOP_BOOKS_PATH = '/api/v1/books';

/** Запрос всех книг по алфавиту, как в старом SPA. */
export const WORKSHOP_BOOKS_QUERY = {
  page: 0,
  size: -1,
  order: [{ field: 'name', direction: 'asc' }],
} as const;

/** Пробелы в английском названии, которые в адресе записи становятся `_`. */
export const WORKSHOP_SLUG_SPACES = /\s+/g;

export const WORKSHOP_SLUG_SEPARATOR = '_';

/** Раздел мастерской: тип записей, которые в нём правятся. */
export interface WorkshopSection {
  /** Ключ раздела: он же сегмент адреса и ручки мастерской. */
  key: string;
  title: string;
  description: string;
  /** Раздел справочника, где выбирается запись для правки. */
  referencePath: string;
  icon: string;
}

/** Разделы мастерской в порядке старого SPA. */
export const WORKSHOP_SECTIONS: ReadonlyArray<WorkshopSection> = [
  {
    key: 'spells',
    title: 'Заклинания',
    description: 'Создание и редактирование заклинаний справочника.',
    referencePath: '/spells',
    icon: 'tabler:wand',
  },
  {
    key: 'bestiary',
    title: 'Существа',
    description: 'Создание и редактирование существ бестиария.',
    referencePath: '/bestiary',
    icon: 'tabler:paw',
  },
  {
    key: 'feats',
    title: 'Черты',
    description: 'Создание и редактирование черт справочника.',
    referencePath: '/feats',
    icon: 'tabler:star',
  },
  {
    key: 'options',
    title: 'Особенности классов',
    description: 'Создание и редактирование особенностей классов справочника.',
    referencePath: '/options',
    icon: 'tabler:puzzle',
  },
  {
    key: 'backgrounds',
    title: 'Предыстории',
    description: 'Создание и редактирование предысторий справочника.',
    referencePath: '/backgrounds',
    icon: 'tabler:writing',
  },
  {
    key: 'classes',
    title: 'Классы',
    description: 'Создание классов и правка классов и архетипов справочника.',
    referencePath: '/classes',
    icon: 'tabler:sword',
  },
  {
    key: 'races',
    title: 'Расы',
    description: 'Создание и редактирование рас и их разновидностей.',
    referencePath: '/races',
    icon: 'tabler:users',
  },
  {
    key: 'weapons',
    title: 'Оружие',
    description: 'Создание и редактирование оружия справочника.',
    referencePath: '/weapons',
    icon: 'tabler:axe',
  },
  {
    key: 'armors',
    title: 'Доспехи',
    description: 'Создание и редактирование доспехов справочника.',
    referencePath: '/armors',
    icon: 'tabler:shield',
  },
  {
    key: 'items',
    title: 'Снаряжение',
    description: 'Создание и редактирование снаряжения справочника.',
    referencePath: '/items',
    icon: 'tabler:backpack',
  },
  {
    key: 'magic-items',
    title: 'Магические предметы',
    description: 'Создание и редактирование магических предметов справочника.',
    referencePath: '/items/magic',
    icon: 'tabler:diamond',
  },
];

/** Подписи мастерской. */
export const WORKSHOP_TEXT = {
  title: 'Мастерская',
  description:
    'Создание и правка записей справочника. Запись для правки выбирается в её разделе: у редакторов там есть кнопка правки.',
  guestTitle: 'Мастерская доступна после входа',
  guestDescription: 'Войдите под аккаунтом модератора или администратора',
  signIn: 'Войти',
  forbiddenTitle: 'Нет доступа',
  forbiddenDescription:
    'Править справочник могут только модераторы и администраторы',
  create: 'Добавить',
  openReference: 'Открыть справочник',
  sectionHint:
    'Чтобы изменить запись, откройте её в справочнике и нажмите кнопку правки.',
  save: 'Сохранить',
  createSubmit: 'Создать',
  cancel: 'Отмена',
  loadError: 'Не удалось загрузить запись',
  retry: 'Попробовать снова',
  notFound: 'Запись не найдена',
  saveError: 'Не удалось сохранить',
  source: 'Источник',
  sourcePlaceholder: 'Homebrew (по умолчанию)',
  sourceHelp:
    'Без источника новая запись попадёт в самодельный контент, а у существующей источник не изменится.',
  preview: 'Предпросмотр',
  previewError: 'Не удалось собрать предпросмотр',
  expand: 'Развернуть',
  collapse: 'Свернуть',
  untitled: 'Без названия',
  close: 'Закрыть',
} as const;

/** Заголовки карточек формы редактора, общие для разделов. */
export const WORKSHOP_CARD_TEXT = {
  baseInfo: 'Основная информация',
  details: 'Характеристики',
  description: 'Описание',
} as const;

/** Иконки мастерской. */
export const WORKSHOP_ICON = {
  page: 'tabler:tools',
  create: 'tabler:plus',
  reference: 'tabler:book-2',
  save: 'tabler:device-floppy',
  guest: 'tabler:lock',
  forbidden: 'tabler:shield-lock',
  error: 'tabler:alert-triangle',
  success: 'tabler:check',
  back: 'tabler:arrow-left',
  preview: 'tabler:eye',
  expand: 'tabler:chevron-down',
  collapse: 'tabler:chevron-up',
  remove: 'tabler:trash',
  close: 'tabler:x',
} as const;

/** Оформление шапки раскрытого элемента списка: прилипает к верху экрана. */
export const WORKSHOP_PINNED_HEADER_CLASS =
  'sticky top-0 z-10 rounded-t-lg border-b border-default bg-elevated';

/**
 * Оформление вкладок редактора. На узком экране подписи не сжимаются до
 * многоточий: список вкладок прокручивается вбок.
 */
export const WORKSHOP_TABS_UI = {
  list: 'mb-6 overflow-x-auto',
  trigger: 'shrink-0',
} as const;

/**
 * Вкладки механики и эффектов в редакторах с вкладками. Ключи совпадают с
 * полями формы: по ним вкладка находится и при ошибке проверки.
 */
export const WORKSHOP_MECHANICS_TAB = {
  mechanics: 'mechanics',
  activeEffects: 'activeEffects',
} as const;

/** Операции ревизий. */
export enum RevisionOperation {
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
}

/** Подписи операций ревизий. */
export const REVISION_OPERATION_LABELS: Record<RevisionOperation, string> = {
  [RevisionOperation.CREATE]: 'Создание',
  [RevisionOperation.UPDATE]: 'Изменение',
  [RevisionOperation.DELETE]: 'Удаление',
};

/** Цвета значков операций. */
export const REVISION_OPERATION_COLORS = {
  [RevisionOperation.CREATE]: 'success',
  [RevisionOperation.UPDATE]: 'neutral',
  [RevisionOperation.DELETE]: 'error',
} as const;

/** Формат даты ревизии. */
export const REVISION_DATE_FORMAT = 'DD.MM.YYYY HH:mm';

/** Подписи истории изменений. */
export const REVISION_TEXT = {
  title: 'История изменений',
  empty: 'Ревизий пока нет',
  loadError: 'Не удалось загрузить историю',
  retry: 'Попробовать снова',
  restore: 'Восстановить',
  restoreTitle: 'Восстановление из ревизии',
  restoreDescription: 'Заменить текущее состояние данными ревизии №',
  restoreConfirm: 'Восстановить',
  cancel: 'Отмена',
  restored: 'Восстановлено из ревизии',
  restoreError: 'Не удалось восстановить',
  numberPrefix: '№',
} as const;

/** Иконки истории изменений. */
export const REVISION_ICON = {
  title: 'tabler:history',
  restore: 'tabler:restore',
  empty: 'tabler:history-off',
} as const;

/** Сообщения проверки форм мастерской. */
export const WORKSHOP_VALIDATION = {
  required: 'Заполните поле',
  positive: 'Не меньше 1',
  notNegative: 'Не меньше 0',
  distance: 'Не меньше ближней дистанции',
  chooseOne: 'Выберите хотя бы одно значение',
  classLevel: 'Не больше 20',
  tableValue: 'Целое от -1 до 127',
  abilityValue: 'Целое от 1 до 30',
  byteValue: 'Не больше 127',
} as const;

/** Так карточка показывает пустые требования черты или особенности. */
export const WORKSHOP_NO_REQUIREMENT = 'Нет';

/** Разделитель списков, которые форма принимает одной строкой. */
export const WORKSHOP_LIST_SEPARATOR = ',';

/** Склейка списков в одну строку для формы. */
export const WORKSHOP_LIST_JOINER = ', ';

/** Характеристики: код бэкенда и название. */
export const WORKSHOP_ABILITY_OPTIONS: ReadonlyArray<SelectOption> =
  ABILITIES.map(({ key, name }) => ({ label: name, value: key }));

/** Навыки: код бэкенда и название, как его показывает карточка. */
export const WORKSHOP_SKILL_OPTIONS: ReadonlyArray<SelectOption> = [
  { label: 'Атлетика', value: 'ATHLETICS' },
  { label: 'Акробатика', value: 'ACROBATICS' },
  { label: 'Ловкость рук', value: 'SLEIGHT_OF_HAND' },
  { label: 'Скрытность', value: 'STEALTH' },
  { label: 'Магия', value: 'ARCANA' },
  { label: 'История', value: 'HISTORY' },
  { label: 'Анализ', value: 'INVESTIGATION' },
  { label: 'Природа', value: 'NATURE' },
  { label: 'Религия', value: 'RELIGION' },
  { label: 'Уход за животными', value: 'ANIMAL_HANDLING' },
  { label: 'Проницательность', value: 'INSIGHT' },
  { label: 'Медицина', value: 'MEDICINE' },
  { label: 'Внимательность', value: 'PERCEPTION' },
  { label: 'Выживание', value: 'SURVIVAL' },
  { label: 'Обман', value: 'DECEPTION' },
  { label: 'Запугивание', value: 'INTIMIDATION' },
  { label: 'Выступление', value: 'PERFORMANCE' },
  { label: 'Убеждение', value: 'PERSUASION' },
];

/** Подписи общих полей редакторов. */
export const WORKSHOP_FIELD_TEXT = {
  name: 'Название',
  englishName: 'Английское название',
  altName: 'Альтернативное название',
  level: 'Уровень',
  page: 'Страница',
  description: 'Описание',
  abilities: 'Характеристики',
  skills: 'Навыки',
  selectPlaceholder: 'Не выбрано',
  cost: 'Цена',
  currency: 'Валюта',
  weight: 'Вес',
  weightHelp: 'В фунтах',
  type: 'Тип',
} as const;

/** Монеты цены: код бэкенда и сокращение. */
export const WORKSHOP_CURRENCY_OPTIONS: ReadonlyArray<SelectOption> = [
  { label: 'мм', value: 'MM' },
  { label: 'см', value: 'SM' },
  { label: 'эм', value: 'EM' },
  { label: 'зм', value: 'GM' },
  { label: 'пм', value: 'PM' },
];

/** Монета цены новой записи. */
export const WORKSHOP_DEFAULT_CURRENCY = 'GM';

/** Шаг поля веса: вес бывает дробным. */
export const WORKSHOP_WEIGHT_STEP = 0.1;

/** Строки описания в редакторах. */
export const WORKSHOP_DESCRIPTION_ROWS = 12;

/** Сколько чипов поля выбора видно до кнопки «Показать ещё». */
export const WORKSHOP_PICKER_CHIPS_LIMIT = 12;

/** Подписи окна и поля выбора мастерской. */
export const WORKSHOP_PICKER_TEXT = {
  filters: 'Фильтры',
  filtersHint: 'Отберите нужное и выбирайте из короткого списка.',
  source: 'Источник',
  resetFilters: 'Сбросить фильтры',
  searchPlaceholder: 'Поиск по названию…',
  emptyTitle: 'Ничего не найдено',
  emptySubtitle: 'Измените запрос или сбросьте фильтры',
  allTab: 'Все',
  selectedTab: 'Выбранные',
  empty: 'Ничего не выбрано',
  emptySelectedSubtitle: 'Отметьте нужное на вкладке «Все»',
  emptySelectedSearchSubtitle: 'Среди выбранного такого нет',
  selectAll: 'Все',
  selectAllAction: 'Выбрать все',
  unselectAllAction: 'Снять все',
  clear: 'Очистить',
  cancel: 'Отмена',
  save: 'Готово',
  open: 'Выбрать',
  change: 'Изменить',
  remove: 'Убрать',
  showMore: 'Показать ещё',
  collapse: 'Свернуть',
} as const;

/** Иконки окна и поля выбора мастерской. */
export const WORKSHOP_PICKER_ICON = {
  open: 'tabler:list-search',
  search: 'tabler:search',
  filter: 'tabler:filter',
  filterOff: 'tabler:filter-off',
  clear: 'tabler:x',
  empty: 'tabler:mood-empty',
} as const;

/** Вкладки списка окна выбора. */
export const WORKSHOP_PICKER_VIEW = {
  all: 'all',
  selected: 'selected',
} as const;
