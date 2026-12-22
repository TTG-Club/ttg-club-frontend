import type { AbilityScores } from './schema';
import type {
  AbilityKey,
  DamageDiceGroup,
  DamageRollSource,
  SheetRollMode,
  WeaponAttack,
} from './types';

import {
  ABILITY_LABELS,
  DEFAULT_ROLL_DICE_FACES,
  DICE_NOTATION_LETTER,
  ROLL_MODE_DICE_COUNT,
  ROLL_MODE_DICE_SUFFIX,
  SHEET_DAMAGE_MODAL_LABELS,
} from './constants';
import { formatModifier, getModifierOf } from './utils';

/**
 * Слагаемое нотации урона: кости («2к6»; своё оружие бывает записано и
 * латиницей — «2d6») либо плоское число («3»).
 */
const DAMAGE_NOTATION_TERM_PATTERN = new RegExp(
  `([+-]?)(\\d+)(?:[${DICE_NOTATION_LETTER}kd](\\d+))?`,
  'gi',
);

/** Типографский минус в формулах листа: «1к6 − 1». */
const TYPOGRAPHIC_MINUS = /−/g;

/** Пробелы между слагаемыми формулы. */
const WHITESPACE = /\s+/g;

/**
 * Число со знаком для формулы бросателя: ASCII-минус, «+0» не пишется.
 * @param value - бонус
 * @returns «+3», «-1»; '' — бонус нулевой
 */
function getFormulaBonus(value: number): string {
  if (value === 0) {
    return '';
  }

  return `${value < 0 ? '-' : '+'}${Math.abs(value)}`;
}

/**
 * Разбор нотации урона на группы костей и плоский остаток: формула бывает
 * составной («1к4+1», «2к6+1к8»), а окно правит кости и бонус по отдельности.
 * @param notation - нотация урона; пробелы и типографский минус допустимы
 * @returns группы костей в порядке записи и суммарный плоский бонус
 */
export function parseDamageNotation(notation: string): {
  dice: DamageDiceGroup[];
  flatBonus: number;
} {
  const normalized = notation
    .replace(TYPOGRAPHIC_MINUS, '-')
    .replace(WHITESPACE, '');

  const dice: DamageDiceGroup[] = [];

  let flatBonus = 0;

  for (const term of normalized.matchAll(DAMAGE_NOTATION_TERM_PATTERN)) {
    const [, sign, amount, faces] = term;
    const value = Number(amount);

    if (!faces) {
      flatBonus += sign === '-' ? -value : value;

      continue;
    }

    // Отрицательных костей в уроне не бывает: минус перед костью трактуем как
    // обычную кость — иначе формула стала бы неразбираемой.
    dice.push({ count: value, faces: Number(faces) });
  }

  return { dice, flatBonus };
}

/**
 * Нотация урона из групп костей и суммарного бонуса. Минус — ASCII: формула
 * уходит в парсер бросателя.
 * @param dice - группы костей урона
 * @param bonus - суммарный плоский бонус
 * @returns формула для бросателя («1к8+1к6+3»); '' — костей и бонуса нет
 */
export function getDamageDiceFormula(
  dice: ReadonlyArray<DamageDiceGroup>,
  bonus: number,
): string {
  const dicePart = dice
    .map((group) => `${group.count}${DICE_NOTATION_LETTER}${group.faces}`)
    .join('+');

  if (!dicePart) {
    return bonus === 0 ? '' : String(bonus);
  }

  return `${dicePart}${getFormulaBonus(bonus)}`;
}

/**
 * Нотация костей броска проверки: режим задаёт их количество и отбор лучшей
 * либо худшей.
 * @param mode - режим броска
 * @param faces - номинал кости (20 — к20)
 * @returns нотация костей («2к20вл1»)
 */
export function getRollDiceNotation(
  mode: SheetRollMode,
  faces: number,
): string {
  return `${ROLL_MODE_DICE_COUNT[mode]}${DICE_NOTATION_LETTER}${faces}${ROLL_MODE_DICE_SUFFIX[mode]}`;
}

/**
 * Формула броска проверки с учётом режима, модификатора и дополнительного
 * бонуса. Минус — ASCII: формула передаётся в парсер.
 * @param modifier - модификатор проверки
 * @param mode - режим броска
 * @param bonus - дополнительный бонус
 * @param faces - номинал кости; по умолчанию к20
 * @returns формула броска («2к20вл1+4»)
 */
export function getCheckFormula(
  modifier: number,
  mode: SheetRollMode,
  bonus: number,
  faces: number = DEFAULT_ROLL_DICE_FACES,
): string {
  return `${getRollDiceNotation(mode, faces)}${getFormulaBonus(modifier + bonus)}`;
}

/**
 * Модификатор броска с подменой характеристики: из готового модификатора
 * вычитается вклад базовой характеристики и прибавляется вклад выбранной.
 * Остальные слагаемые (мастерство, владение, эффекты) остаются на месте.
 * @param abilities - значения характеристик персонажа
 * @param modifier - модификатор броска по правилам
 * @param baseAbility - характеристика, от которой бросок идёт по правилам
 * @param ability - характеристика, выбранная игроком
 * @returns модификатор броска от выбранной характеристики
 */
export function getSwappedRollModifier(
  abilities: AbilityScores,
  modifier: number,
  baseAbility: AbilityKey,
  ability: AbilityKey,
): number {
  return (
    modifier
    - getModifierOf(abilities, baseAbility)
    + getModifierOf(abilities, ability)
  );
}

/**
 * Разбор урона оружия для окна броска: кости оружия и дополнительного урона,
 * магический бонус и характеристика по отдельности.
 * @param attack - атака оружием
 * @returns разбор урона; null — у оружия нет урона
 */
export function getWeaponDamageSource(
  attack: WeaponAttack,
): DamageRollSource | null {
  if (!attack.damageDice) {
    return null;
  }

  return {
    notation: attack.extraDamage
      ? `${attack.damageDice}+${attack.extraDamage}`
      : attack.damageDice,
    weaponBonus: attack.magicBonus,
    effectBonus: attack.effectDamageBonus,
    ability: attack.ability,
    abilityModifier: attack.abilityModifier,
    typeLabel: [attack.damageType, attack.extraDamageType]
      .filter(Boolean)
      .join(' + '),
  };
}

/**
 * Разбор готовой формулы урона, где модификатор уже сложен (заклинание):
 * характеристику в окне подменять нечем.
 * @param formula - формула урона («3к6», «1к8+3»)
 * @param typeLabel - тип урона для подписи
 * @returns разбор урона
 */
export function getFormulaDamageSource(
  formula: string,
  typeLabel: string,
): DamageRollSource {
  return {
    notation: formula,
    weaponBonus: 0,
    effectBonus: 0,
    ability: null,
    abilityModifier: 0,
    typeLabel,
  };
}

/**
 * Подпись под формулой окна урона: слагаемые базового броска и тип.
 * @param source - разбор урона
 * @param ability - характеристика броска с учётом выбора игрока
 * @param abilityModifier - модификатор этой характеристики
 * @returns подпись («Основа: 1к8 + оружие +1 + Сила +3 · Рубящий»)
 */
export function getDamageBaseHint(
  source: DamageRollSource,
  ability: AbilityKey | null,
  abilityModifier: number,
): string {
  const parts = [source.notation];

  if (source.weaponBonus !== 0) {
    parts.push(
      `${SHEET_DAMAGE_MODAL_LABELS.weaponBonus} ${formatModifier(source.weaponBonus)}`,
    );
  }

  if (source.effectBonus !== 0) {
    parts.push(
      `${SHEET_DAMAGE_MODAL_LABELS.effectBonus} ${formatModifier(source.effectBonus)}`,
    );
  }

  if (ability) {
    parts.push(
      `${ABILITY_LABELS[ability].name} ${formatModifier(abilityModifier)}`,
    );
  }

  const typePart = source.typeLabel ? ` · ${source.typeLabel}` : '';

  return `${SHEET_DAMAGE_MODAL_LABELS.basePrefix} ${parts.join(' + ')}${typePart}`;
}
