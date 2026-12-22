import type { CarriedChange } from './effects';
import type { EffectDamage, FormulaContext } from './types';

import { uniq } from 'es-toolkit';

import {
  EFFECT_DAMAGE_TYPE_SHORT_LABELS,
  EFFECT_DAMAGE_TYPE_TOKEN_PREFIX,
  isEffectDamageType,
} from '~active-effects/model';

import { evaluateFormula, getContextClassLevel } from './counters';
import { formatDice } from './inventory';

/*
 * Прибавки эффектов к урону (`damage.melee`, `damage.spell`, `damage.all`).
 * В отличие от остальных значений листа, здесь допустимы кости и тип урона у
 * слагаемого: «2», «@prof», «1к6@dmg.fire».
 */

/** Прибавки к урону нет. */
export const EMPTY_EFFECT_DAMAGE: EffectDamage = {
  bonus: 0,
  extra: '',
  extraType: '',
};

/** Слагаемое формулы урона со знаком. */
const DAMAGE_TERM_PATTERN = /[+-]?[^+-]+/g;

/** Кости слагаемого: «1к6», «к8»; латиница тоже встречается. */
const DAMAGE_DICE_PATTERN = /^(\d*)[кkd](\d+)$/;

/** Приставка тега типа урона у слагаемого: `@dmg.fire`. */
const DAMAGE_TYPE_TAG = `@${EFFECT_DAMAGE_TYPE_TOKEN_PREFIX}`;

/**
 * Разбор значения эффекта на плоский бонус и дополнительный урон. Слагаемое
 * с условием по цели, лечением или незнакомой переменной делает значение
 * непонятным целиком: лист не знает, сработает ли оно.
 * @param value - значение изменения эффекта
 * @param context - значения листа для формул
 * @param classLevel - уровень класса, выдавшего эффект
 * @returns разбор; null — значение непонятно
 */
export function parseEffectDamage(
  value: string,
  context: FormulaContext,
  classLevel: number,
): EffectDamage | null {
  const terms = value
    .toLowerCase()
    .replaceAll(/\s+/g, '')
    .match(DAMAGE_TERM_PATTERN);

  if (!terms) {
    return null;
  }

  const extra: string[] = [];
  const types: string[] = [];

  let bonus = 0;

  for (const term of terms) {
    const isNegative = term.startsWith('-');

    const [body = '', type, ...rest] = term
      .replace(/^[+-]/, '')
      .split(DAMAGE_TYPE_TAG);

    if (rest.length || (type !== undefined && !isEffectDamageType(type))) {
      return null;
    }

    const dice = DAMAGE_DICE_PATTERN.exec(body);

    if (dice) {
      // Вычесть кости бросок листа не умеет
      if (isNegative) {
        return null;
      }

      extra.push(formatDice(Number(dice[1] || 1), Number(dice[2])));
    } else {
      const amount = evaluateFormula(body, context, classLevel);

      if (amount === null) {
        return null;
      }

      if (type === undefined || isNegative || amount < 0) {
        bonus += isNegative ? -amount : amount;

        continue;
      }

      extra.push(String(amount));
    }

    if (type !== undefined && isEffectDamageType(type)) {
      types.push(EFFECT_DAMAGE_TYPE_SHORT_LABELS[type]);
    }
  }

  return { bonus, extra: extra.join('+'), extraType: uniq(types).join(' + ') };
}

/**
 * Прибавка к урону от изменений эффектов. Урон эффекты только прибавляют:
 * остальные режимы (замена, множитель) к броску костей неприменимы.
 * @param changes - изменения подходящих ключей урона
 * @param context - значения листа для формул
 */
export function getEffectDamage(
  changes: ReadonlyArray<CarriedChange>,
  context: FormulaContext,
): EffectDamage {
  const parts = changes.flatMap(({ change, classId }) => {
    const part =
      change.mode === 'add'
        ? parseEffectDamage(
            change.value,
            context,
            getContextClassLevel(context, classId),
          )
        : null;

    return part ? [part] : [];
  });

  return {
    bonus: parts.reduce((sum, part) => sum + part.bonus, 0),
    extra: parts
      .map((part) => part.extra)
      .filter(Boolean)
      .join('+'),
    extraType: uniq(parts.map((part) => part.extraType).filter(Boolean)).join(
      ' + ',
    ),
  };
}
