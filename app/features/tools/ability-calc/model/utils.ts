import type { LocationQuery } from 'vue-router';

import type {
  AbilityKey,
  AbilityMethod,
  AbilityScores,
  AbilitySettings,
  AbilitySlotKeys,
  AbilitySplit,
  PointBuySettings,
} from '../../model';
import type { AbilityCalcShare, AbilityCalcState } from './types';

import { isEqual } from 'es-toolkit';
import { z } from 'zod';

import { getQueryString } from '~section/model';

import {
  ABILITIES,
  ABILITY_METHODS,
  ABILITY_ROLL_RANGE,
  ABILITY_SETTINGS_DEFAULT,
  ABILITY_SPLITS,
  ABILITY_STANDARD_RANGE,
  clampPointBuyScores,
  POINT_BUY_POINTS_RANGE,
  POINT_BUY_SCORE_RANGE,
} from '../../model';
import {
  ABILITY_QUERY_CODE_LENGTH,
  ABILITY_QUERY_ENABLED,
  ABILITY_QUERY_KEY,
  ABILITY_QUERY_SEPARATOR,
} from './constants';

/** Пределы числа из адреса. */
interface NumberRange {
  min: number;
  max: number;
}

/** Параметры адреса; пустых в нём нет. */
type AbilityQuery = Record<string, string>;

/**
 * Целое число из адреса; чужое или вне пределов — `undefined`.
 * @param text - значение параметра
 * @param range - пределы
 */
function parseNumber(
  text: string | undefined,
  range: NumberRange,
): number | undefined {
  if (!text) {
    return undefined;
  }

  const schema = z.coerce.number().int().min(range.min).max(range.max);

  return schema.safeParse(text).data;
}

/**
 * Шесть чисел через запятую; если хоть одно не подходит — `undefined`.
 * @param text - значение параметра
 * @param range - пределы каждого числа
 */
function parseNumbers(
  text: string | undefined,
  range: NumberRange,
): Array<number> | undefined {
  const numbers = (text ?? '')
    .split(ABILITY_QUERY_SEPARATOR)
    .map((part) => parseNumber(part, range));

  return numbers.length === ABILITIES.length
    && numbers.every((value) => value !== undefined)
    ? numbers
    : undefined;
}

/**
 * Код характеристики в адресе.
 * @param key - характеристика
 */
function getAbilityCode(key: AbilityKey): string {
  return key.slice(0, ABILITY_QUERY_CODE_LENGTH).toLowerCase();
}

/**
 * Характеристики по ячейкам строкой; пустая ячейка — пустое место.
 * @param keys - характеристика каждой ячейки
 */
function formatKeys(keys: AbilitySlotKeys): string | undefined {
  return keys.some(Boolean)
    ? keys
        .map((key) => (key ? getAbilityCode(key) : ''))
        .join(ABILITY_QUERY_SEPARATOR)
    : undefined;
}

/**
 * Характеристики по ячейкам из адреса. Неизвестный код и повтор
 * характеристики оставляют ячейку пустой.
 * @param text - значение параметра
 */
function parseKeys(text: string | undefined): AbilitySlotKeys {
  const codes = (text ?? '').split(ABILITY_QUERY_SEPARATOR);

  return ABILITIES.map((_, index) => {
    const code = codes[index];

    return codes.indexOf(code ?? '') === index
      ? ABILITIES.find((ability) => getAbilityCode(ability.key) === code)?.key
      : undefined;
  });
}

/**
 * Убирает из параметров пустые значения.
 * @param query - параметры
 */
function compactQuery(query: Record<string, string | undefined>): AbilityQuery {
  return Object.fromEntries(
    Object.entries(query).filter(
      (entry): entry is [string, string] => !!entry[1],
    ),
  );
}

/**
 * Параметры ссылки на настройки: только отличия от «Книги игрока».
 * @param settings - настройки калькулятора
 */
export function buildSettingsQuery(settings: AbilitySettings): AbilityQuery {
  const { pointBuy, standard, isRollOrder } = settings;
  const defaults = ABILITY_SETTINGS_DEFAULT;

  const getChanged = (key: keyof PointBuySettings) =>
    pointBuy[key] === defaults.pointBuy[key]
      ? undefined
      : String(pointBuy[key]);

  return compactQuery({
    [ABILITY_QUERY_KEY.points]: getChanged('points'),
    [ABILITY_QUERY_KEY.min]: getChanged('min'),
    [ABILITY_QUERY_KEY.max]: getChanged('max'),
    [ABILITY_QUERY_KEY.standard]: isEqual([...standard], [...defaults.standard])
      ? undefined
      : standard.join(ABILITY_QUERY_SEPARATOR),
    [ABILITY_QUERY_KEY.rollOrder]: isRollOrder
      ? ABILITY_QUERY_ENABLED
      : undefined,
  });
}

/**
 * Параметры текущего способа: броски, «покупка» или стандартный набор.
 * @param share - калькулятор
 */
function buildMethodQuery(
  share: AbilityCalcShare,
): Record<string, string | undefined> {
  const { settings, state } = share;

  if (state.method === 'pointBuy') {
    const scores = clampPointBuyScores(state.pointBuy, settings.pointBuy);

    return {
      [ABILITY_QUERY_KEY.scores]: ABILITIES.map(
        (ability) => scores[ability.key],
      ).join(ABILITY_QUERY_SEPARATOR),
    };
  }

  if (state.method === 'standard') {
    return { [ABILITY_QUERY_KEY.keys]: formatKeys(state.standardKeys) };
  }

  if (state.rolls.includes(undefined)) {
    return {};
  }

  return {
    [ABILITY_QUERY_KEY.rolls]: state.rolls.join(ABILITY_QUERY_SEPARATOR),
    [ABILITY_QUERY_KEY.keys]: settings.isRollOrder
      ? undefined
      : formatKeys(state.randomKeys),
  };
}

/**
 * Параметры ссылки на характеристики: настройки, раса и значения текущего
 * способа. Настройки нужны, чтобы у получателя сошёлся итог.
 * @param share - калькулятор
 */
export function buildScoresQuery(share: AbilityCalcShare): AbilityQuery {
  const { method, race } = share.state;

  return {
    ...buildSettingsQuery(share.settings),
    ...compactQuery({
      [ABILITY_QUERY_KEY.method]: method,
      [ABILITY_QUERY_KEY.race]: race.raceUrl,
      [ABILITY_QUERY_KEY.subrace]: race.subraceUrl,
      [ABILITY_QUERY_KEY.split]: race.split,
      [ABILITY_QUERY_KEY.bonusKeys]: formatKeys(race.keys),
      ...buildMethodQuery(share),
    }),
  };
}

/**
 * Настройки из адреса; неверное значение заменяется обычным.
 * @param read - чтение параметра
 */
function parseSettings(
  read: (key: string) => string | undefined,
): AbilitySettings {
  const defaults = ABILITY_SETTINGS_DEFAULT;

  const min =
    parseNumber(read(ABILITY_QUERY_KEY.min), POINT_BUY_SCORE_RANGE)
    ?? defaults.pointBuy.min;

  const max =
    parseNumber(read(ABILITY_QUERY_KEY.max), POINT_BUY_SCORE_RANGE)
    ?? defaults.pointBuy.max;

  return {
    pointBuy: {
      points:
        parseNumber(read(ABILITY_QUERY_KEY.points), POINT_BUY_POINTS_RANGE)
        ?? defaults.pointBuy.points,
      // Перепутанные границы не действуют обе: какая из них верная, неясно
      min: min <= max ? min : defaults.pointBuy.min,
      max: min <= max ? max : defaults.pointBuy.max,
    },
    standard:
      parseNumbers(read(ABILITY_QUERY_KEY.standard), ABILITY_STANDARD_RANGE)
      ?? defaults.standard,
    isRollOrder: read(ABILITY_QUERY_KEY.rollOrder) === ABILITY_QUERY_ENABLED,
  };
}

/**
 * Способ из адреса; неизвестный заменяется первым.
 * @param text - значение параметра
 */
function parseMethod(text: string | undefined): AbilityMethod {
  return (
    ABILITY_METHODS.find((method) => method.value === text)
    ?? ABILITY_METHODS[0]
  ).value;
}

/**
 * Набор бонусов «+2 и +1 / +1 к трём» из адреса.
 * @param text - значение параметра
 */
function parseSplit(text: string | undefined): AbilitySplit | undefined {
  return ABILITY_SPLITS.find((split) => split.value === text)?.value;
}

/**
 * Значения «покупки» из адреса, в границах из настроек.
 * @param text - значение параметра
 * @param settings - правила «покупки»
 */
function parsePointBuyScores(
  text: string | undefined,
  settings: PointBuySettings,
): AbilityScores {
  const numbers = parseNumbers(text, POINT_BUY_SCORE_RANGE);

  return clampPointBuyScores(
    Object.fromEntries(
      ABILITIES.map((ability, index) => [ability.key, numbers?.[index]]),
    ),
    settings,
  );
}

/**
 * Восстанавливает калькулятор из адреса. Без параметров — обычные настройки
 * и пустой выбор.
 * @param query - параметры адреса
 */
export function parseAbilityQuery(query: LocationQuery): AbilityCalcShare {
  const read = (key: string) => getQueryString(query[key]) || undefined;

  const settings = parseSettings(read);
  const method = parseMethod(read(ABILITY_QUERY_KEY.method));
  const keys = parseKeys(read(ABILITY_QUERY_KEY.keys));
  const emptyKeys = parseKeys(undefined);

  const state: AbilityCalcState = {
    method,
    race: {
      raceUrl: read(ABILITY_QUERY_KEY.race),
      subraceUrl: read(ABILITY_QUERY_KEY.subrace),
      split: parseSplit(read(ABILITY_QUERY_KEY.split)),
      keys: parseKeys(read(ABILITY_QUERY_KEY.bonusKeys)),
    },
    rolls:
      parseNumbers(read(ABILITY_QUERY_KEY.rolls), ABILITY_ROLL_RANGE)
      ?? ABILITIES.map(() => undefined),
    randomKeys: method === 'random' ? keys : emptyKeys,
    pointBuy: parsePointBuyScores(
      read(ABILITY_QUERY_KEY.scores),
      settings.pointBuy,
    ),
    standardKeys: method === 'standard' ? keys : emptyKeys,
  };

  return { settings, state };
}
