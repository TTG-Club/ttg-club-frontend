/** Параметры адреса, которыми калькулятор делится. */
export const ABILITY_QUERY_KEY = {
  points: 'points',
  min: 'min',
  max: 'max',
  standard: 'array',
  rollOrder: 'order',
  method: 'method',
  race: 'race',
  subrace: 'subrace',
  split: 'split',
  bonusKeys: 'bonus',
  rolls: 'rolls',
  keys: 'keys',
  scores: 'scores',
} as const;

/** Значение включённой настройки в адресе. */
export const ABILITY_QUERY_ENABLED = '1';

/** Разделитель списка в параметре адреса. */
export const ABILITY_QUERY_SEPARATOR = ',';

/** Длина кода характеристики в адресе: `str`, `dex`... */
export const ABILITY_QUERY_CODE_LENGTH = 3;
