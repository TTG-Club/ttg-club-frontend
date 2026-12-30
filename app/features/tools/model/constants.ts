import type { AbilitySettings } from './types';

/** Ручки генераторов: GET отдаёт варианты формы, POST — результат. */
export const TOOLS_API_URL = {
  madness: '/api/v1/tools/madness',
  wildMagic: '/api/v1/tools/wildmagic',
  encounters: '/api/v1/tools/encounters',
  encountersTable: '/api/v1/tools/encounters/table',
  names: '/api/v1/tools/names',
  trader: '/api/v1/tools/trader',
  treasury: '/api/v1/tools/treasury',
  // Таверна живёт на бэкенде вне `/api` и отдаёт HTML, см. `server/api/tools/tavern`
  tavern: '/api/tools/tavern',
} as const;

/** Сколько результатов можно получить за раз: больше бэкенд не отдаёт. */
export const TOOL_COUNT_MIN = 1;
export const TOOL_COUNT_MAX = 99;

/** Пауза между нажатиями «Сгенерировать», как в старом SPA. */
export const TOOL_GENERATE_THROTTLE_MS = 300;

/**
 * Сетка карточек результатов по ширине области результатов: короткие
 * (имена) влезают по три уже на средних экранах, карточки с текстом
 * (столкновения, дикая магия, безумие, бои трекера) — по две, а по три
 * на широких.
 */
export const TOOL_RESULT_GRID_CLASS = {
  compact: 'grid grid-cols-1 gap-3 @lg:grid-cols-2 @3xl:grid-cols-3',
  text: 'grid grid-cols-1 gap-3 @3xl:grid-cols-2 @6xl:grid-cols-3',
} as const;

/** Источник дикой магии, выбранный по умолчанию. */
export const WILD_MAGIC_DEFAULT_SOURCE = 'PHB';

export const TOOLS_TEXT = {
  generate: 'Сгенерировать',
  clear: 'Очистить',
  close: 'Закрыть',
  count: 'Количество',
  error: 'Не удалось получить результат, попробуйте ещё раз',
  optionsError: 'Не удалось загрузить настройки генератора',
  empty: 'Нажмите «Сгенерировать», чтобы получить результат',
} as const;

export const MADNESS_TEXT = {
  title: 'Безумие',
  types: 'Вид безумия',
  type: 'Тип:',
  duration: 'Длительность:',
} as const;

export const WILD_MAGIC_TEXT = {
  title: 'Дикая магия',
  sources: 'Источники',
} as const;

export const ENCOUNTERS_TEXT = {
  title: 'Случайные столкновения',
  level: 'Средний уровень группы',
  levelPlaceholder: 'Уровень',
  environment: 'Окружение',
  environmentPlaceholder: 'Окружение',
  source: 'Источник:',
  table: 'Таблица:',
  showTable: 'Показать таблицу',
  tableError: 'Таблица для этого уровня и окружения не найдена',
} as const;

export const NAMES_TEXT = {
  title: 'Генератор имён',
  type: 'Генерация',
  races: 'Раса',
  racesPlaceholder: 'Любая раса',
  components: 'Состав имени',
  sexes: 'Пол',
} as const;

/** Сколько имён генерировать для группы по умолчанию, как в старом SPA. */
export const NAME_COUNT_DEFAULT = 5;

/** Как генерировать: одно имя или группу с общей частью. */
export const NAME_GENERATION_TYPES = [
  { label: 'Один персонаж', value: 'SINGLE' },
  { label: 'Группа', value: 'GROUP' },
  { label: 'Семья', value: 'FAMILY' },
  { label: 'Клан', value: 'CLAN' },
  { label: 'Дом', value: 'HOUSE' },
] as const;

/** Части имени, из которых бэкенд собирает результат. */
export const NAME_COMPONENTS = [
  { label: 'Имя', value: 'NAME' },
  { label: 'Фамилия', value: 'SURNAME' },
  { label: 'Прозвище', value: 'NICKNAME' },
  { label: 'Клан', value: 'CLAN' },
  { label: 'Дом', value: 'HOUSE' },
  { label: 'Место', value: 'FROM' },
] as const;

export const NAME_SEXES = [
  { label: 'Мужчина', value: 'MALE' },
  { label: 'Женщина', value: 'FEMALE' },
  { label: 'Универсальные', value: 'UNISEX' },
] as const;

/** Подпись пола у готового имени. */
export const NAME_SEX_LABEL = {
  MALE: 'Мужское',
  FEMALE: 'Женское',
  UNISEX: 'Универсальное',
} as const;

/** Подсказка для генерации с общей частью имени: состав тогда задан. */
export const NAME_SHARED_HINT = {
  FAMILY: 'Для всех членов семьи будет использована одна фамилия.',
  CLAN: 'Для всех участников будет использован один клан.',
  HOUSE: 'Для всех участников будет использован один дом.',
} as const;

/** Отступ подрасы под своей расой в списке. */
export const NAME_RACE_CHILD_CLASS = 'ps-6';

export const ABILITY_CALC_TEXT = {
  title: 'Калькулятор характеристик',
  source: 'Калькулятор характеристик',
  race: 'Раса',
  racePlaceholder: 'Выбрать расу',
  subrace: 'Подраса',
  subracePlaceholder: 'Выбрать подрасу',
  split: 'Набор характеристик',
  splitPlaceholder: 'Выбрать набор',
  bonusPlaceholder: 'Выбери характеристику',
  bonuses: 'Бонусы расы',
  noRace: 'Раса не выбрана, бонусов нет',
  methods: 'Способ',
  sum: 'Сумма',
  roll: 'Бросить кубики',
  reroll: 'Перебросить',
  rollLabel: 'Бросок №',
  rolled: 'Выпало',
  points: 'Очков',
  reset: 'Сбросить',
  copyScores: 'Ссылка на характеристики',
  settings: 'Настройки',
  settingsHint: 'Правила вашего стола для каждого способа',
  copySettings: 'Ссылка на настройки',
  pointBuySettings: '«Покупка» значений',
  pointBuyPoints: 'Очки',
  pointBuyMin: 'Минимум',
  pointBuyMax: 'Максимум',
  standardSettings: 'Стандартный набор',
  standardValue: 'Значение №',
  randomSettings: 'Случайный набор',
  rollOrder: 'Распределять броски по порядку',
  rollOrderHint: 'Первый бросок — сила, последний — харизма',
  valuePlaceholder: 'Значение',
  ability: 'Характеристика',
  base: 'Значение',
  raceBonus: 'Бонус расы',
  total: 'Итого',
  modifier: 'Модификатор',
  empty: '—',
} as const;

/** Характеристики в порядке листа персонажа. */
export const ABILITIES = [
  { key: 'STRENGTH', name: 'Сила', short: 'сил' },
  { key: 'DEXTERITY', name: 'Ловкость', short: 'лов' },
  { key: 'CONSTITUTION', name: 'Телосложение', short: 'тел' },
  { key: 'INTELLIGENCE', name: 'Интеллект', short: 'инт' },
  { key: 'WISDOM', name: 'Мудрость', short: 'мдр' },
  { key: 'CHARISMA', name: 'Харизма', short: 'хар' },
] as const;

/** Способы получить значения характеристик. */
export const ABILITY_METHODS = [
  { label: 'Случайный набор', value: 'random' },
  { label: '«Покупка» значений', value: 'pointBuy' },
  { label: 'Стандартный набор', value: 'standard' },
] as const;

/** Бросок характеристики: 4к6, лучшие три. */
export const ABILITY_ROLL_FORMULA = '4к6kh3';

/** Стандартный набор из «Книги игрока». */
export const ABILITY_STANDARD_ARRAY = [15, 14, 13, 12, 10, 8] as const;

/** Пределы значений стандартного набора в настройках. */
export const ABILITY_STANDARD_RANGE = { min: 1, max: 20 } as const;

/** Пределы результата одного броска 4к6 без худшего кубика. */
export const ABILITY_ROLL_RANGE = { min: 3, max: 18 } as const;

/** Значение, с которого начинается «покупка»: оно ничего не стоит. */
export const POINT_BUY_START_SCORE = 8;

/** Пределы числа очков на «покупку» в настройках. */
export const POINT_BUY_POINTS_RANGE = { min: 0, max: 120 } as const;

/** Пределы значений, между которыми настраиваются границы «покупки». */
export const POINT_BUY_SCORE_RANGE = { min: 3, max: 18 } as const;

/**
 * Что стоит каждое значение «покупки». От 8 до 15 — по «Книге игрока»; выше
 * шаг стоит столько же, сколько модификатор значения, как у 14 и 15, а ниже
 * каждый шаг возвращает одно очко.
 */
export const POINT_BUY_COST = [
  { value: 3, cost: -5 },
  { value: 4, cost: -4 },
  { value: 5, cost: -3 },
  { value: 6, cost: -2 },
  { value: 7, cost: -1 },
  { value: 8, cost: 0 },
  { value: 9, cost: 1 },
  { value: 10, cost: 2 },
  { value: 11, cost: 3 },
  { value: 12, cost: 4 },
  { value: 13, cost: 5 },
  { value: 14, cost: 7 },
  { value: 15, cost: 9 },
  { value: 16, cost: 12 },
  { value: 17, cost: 15 },
  { value: 18, cost: 19 },
] as const;

/** Настройки калькулятора по «Книге игрока». */
export const ABILITY_SETTINGS_DEFAULT: AbilitySettings = {
  pointBuy: { points: 27, min: 8, max: 15 },
  standard: ABILITY_STANDARD_ARRAY,
  isRollOrder: false,
};

/** Склонения «очка» для подписей «покупки». */
export const POINTS_FORMS = {
  one: 'очко',
  few: 'очка',
  many: 'очков',
} as const;

/** Бонусы расы на выбор: ключи из ответа бэкенда. */
export const RACE_BONUS_TYPE = {
  one: 'ONE',
  choice: 'CHOICE',
  choiceUnique: 'CHOICE_UNIQUE',
  choiceDouble: 'CHOICE_DOUBLE',
} as const;

/** Как распределить бонус «+2 и +1 / +1 к трём». */
export const ABILITY_SPLITS = [
  { label: '+2 и +1', value: 'FOR_TWO' },
  { label: '+1 к трём', value: 'FOR_THREE' },
] as const;

/** Настройки вида добычи: общие у торговца и сокровищницы. */
export const LOOT_TEXT = {
  unique: 'Только уникальные',
  grouping: 'Группировать одинаковые',
  maxPrice: 'Отображать максимальную цену',
  countPrefix: '×',
  currency: 'зм',
} as const;

export const TRADER_TEXT = {
  title: 'Торговец',
  persuasion: 'Проверка харизмы (Убеждение)',
  magicLevel: 'Количество магии',
  priceSource: 'Источник цены',
  items: 'Товары',
  empty: 'Торговцу нечего предложить',
} as const;

/** Проверка Убеждения не ниже единицы, как в старом SPA. */
export const TRADER_PERSUASION_MIN = 1;

/** «Норма» магии у торговца по умолчанию. */
export const TRADER_MAGIC_LEVEL_DEFAULT = 1;

export const TREASURY_TEXT = {
  title: 'Сокровищница',
  cr: 'Показатель опасности монстров',
  contents: 'Состав',
  coins: 'Монеты',
  magicItems: 'Магические предметы',
  gems: 'Драгоценные камни',
  arts: 'Предметы искусства',
  trinkets: 'Безделушки',
  empty: 'Сокровищница пуста',
} as const;

/** Показатель опасности группами, как в таблицах сокровищ DMG. */
export const TREASURY_CR_ITEMS: ReadonlyArray<{
  label: string;
  value: number;
}> = [
  { label: '0–4', value: 1 },
  { label: '5–10', value: 2 },
  { label: '11–16', value: 3 },
  { label: '17+', value: 4 },
];

/** Показатель опасности по умолчанию: 0–4. */
export const TREASURY_CR_DEFAULT = 1;

/** Что положить в сокровищницу: поле запроса и подпись. */
export const TREASURY_KINDS = [
  { key: 'coins', label: 'Монеты' },
  { key: 'magicItem', label: 'Магические предметы' },
  { key: 'scroll', label: 'Свитки' },
  { key: 'trinket', label: 'Безделушки' },
  { key: 'art', label: 'Предметы искусства' },
  { key: 'gem', label: 'Драгоценные камни' },
] as const;

/** Сетка монет: все пять в ряд, когда хватает места. */
export const TREASURY_COINS_GRID_CLASS =
  'grid grid-cols-2 gap-3 @md:grid-cols-3 @2xl:grid-cols-5';

/** Монеты по возрастанию ценности и их сокращения. */
export const TREASURY_COINS = [
  { key: 'copper', unit: 'мм' },
  { key: 'silver', unit: 'см' },
  { key: 'electrum', unit: 'эм' },
  { key: 'gold', unit: 'зм' },
  { key: 'platinum', unit: 'пм' },
] as const;

export const TOOLS_ICON = {
  generate: 'ttg:dice-d20',
  clear: 'tabler:trash',
  close: 'tabler:x',
  empty: 'tabler:sparkles',
  table: 'tabler:table',
  reset: 'tabler:restore',
  reroll: 'tabler:refresh',
  link: 'tabler:link',
  settings: 'tabler:settings',
} as const;

export const TAVERN_TEXT = {
  title: 'Таверна',
  type: 'Тип заведения',
  typePlaceholder: 'Случайный тип',
  habitat: 'Территория',
  habitatPlaceholder: 'Случайная территория',
  serviceLevel: 'Уровень обслуживания',
  serviceLevelPlaceholder: 'Случайный уровень',
  occupancy: 'Загруженность',
  reroll: 'Обновить',
  rerollName: 'Обновить название',
} as const;

/** Типы заведений: подпись в списке и короткая метка на карточке. */
export const TAVERN_TYPES = [
  { value: 'BEER', label: 'Пивная, кабак, бар', short: 'Пивная / бар' },
  {
    value: 'INN',
    label: 'Постоялый двор, трактир, таверна',
    short: 'Постоялый двор / таверна',
  },
  { value: 'HOTEL', label: 'Гостиница, отель', short: 'Гостиница' },
  { value: 'CAFE', label: 'Кафе, кофейня, чайная', short: 'Кафе' },
  {
    value: 'RESTAURANT',
    label: 'Ресторан, трапезная, харчевня',
    short: 'Ресторан',
  },
  {
    value: 'GAMBLING_DEN',
    label: 'Игорный дом, казино, притон',
    short: 'Игорный дом',
  },
] as const;

/** Территории; значения совпадают с `HabitatType` бэкенда. */
export const TAVERN_HABITATS = [
  { value: 'FOREST', label: 'Лес' },
  { value: 'SWAMP', label: 'Болото' },
  { value: 'MOUNTAIN', label: 'Горы' },
  { value: 'HILL', label: 'Холмы' },
  { value: 'GRASSLAND', label: 'Равнина / луг' },
  { value: 'COAST', label: 'Побережье' },
  { value: 'ARCTIC', label: 'Полярная тундра' },
  { value: 'DESERT', label: 'Пустыня' },
  { value: 'TROPICS', label: 'Тропики' },
  { value: 'CITY', label: 'Город' },
  { value: 'VILLAGE', label: 'Деревня' },
  { value: 'RUINS', label: 'Руины' },
  { value: 'DUNGEON', label: 'Подземелья' },
  { value: 'UNDERGROUND', label: 'Подземье' },
  { value: 'WATERS', label: 'Под водой' },
] as const;

/** Уровни обслуживания; значения совпадают с `TavernaCategory` бэкенда. */
export const TAVERN_SERVICE_LEVELS = [
  { value: 'CHEAP', label: 'Дешёвое' },
  { value: 'ORDINARY', label: 'Обычное' },
  { value: 'EXPENSIVE', label: 'Дорогое' },
  { value: 'ELITE', label: 'Элитное' },
] as const;

/**
 * Степени загруженности по позициям ползунка: подпись и доля занятых столиков
 * в процентах для бэкенда. Без доли загруженность берётся из атмосферы.
 */
export const TAVERN_OCCUPANCY_LEVELS = [
  { label: 'По атмосфере', occupancy: undefined },
  { label: 'Почти пусто', occupancy: 10 },
  { label: 'Тихо', occupancy: 30 },
  { label: 'Средне', occupancy: 55 },
  { label: 'Оживлённо', occupancy: 80 },
  { label: 'Битком', occupancy: 100 },
] as const;

/** Части таверны и их ручки; у атмосферы бэкенд ждёт слэш на конце. */
export const TAVERN_PATH = {
  name: 'name',
  menu: 'menu',
  atmosphere: 'atmosphere/',
  rumors: 'rumors',
  event: 'event',
  tables: 'tables',
  bartender: 'bartender',
} as const;

/** Блоки карточки под названием, по порядку. */
export const TAVERN_SECTIONS = [
  'menu',
  'atmosphere',
  'rumors',
  'event',
  'tables',
  'bartender',
] as const;

/** Заполненность зала в HTML атмосферы. */
export const TAVERN_VISITORS_PATTERN = /data-visitors="(\d+)"/;
