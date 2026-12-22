import type { AbilityScores, WeaponAttack } from '~character-sheet/model';

import { describe, expect, it } from 'vitest';

import {
  getCheckFormula,
  getDamageBaseHint,
  getDamageDiceFormula,
  getFormulaDamageSource,
  getRollDiceNotation,
  getSwappedRollModifier,
  getWeaponDamageSource,
  parseDamageNotation,
} from '~character-sheet/model';
import { formatFormula } from '~dice-roller/model';

const ABILITIES: AbilityScores = {
  STRENGTH: 16,
  DEXTERITY: 12,
  CONSTITUTION: 14,
  INTELLIGENCE: 8,
  WISDOM: 10,
  CHARISMA: 18,
};

const LONGSWORD: WeaponAttack = {
  id: 'longsword',
  name: 'Длинный меч',
  url: null,
  attackBonus: 6,
  damage: '1к8 + 4',
  damageDice: '1к8',
  damageType: 'Рубящий',
  extraDamage: '',
  extraDamageType: '',
  ability: 'STRENGTH',
  abilityModifier: 3,
  proficiency: 2,
  magicBonus: 1,
  effectDamageBonus: 0,
};

describe('parseDamageNotation', () => {
  it('разбирает кости и плоский бонус', () => {
    expect(parseDamageNotation('2к6+1к8+3')).toEqual({
      dice: [
        { count: 2, faces: 6 },
        { count: 1, faces: 8 },
      ],
      flatBonus: 3,
    });
  });

  it('понимает пробелы и типографский минус', () => {
    expect(parseDamageNotation('1к6 − 1')).toEqual({
      dice: [{ count: 1, faces: 6 }],
      flatBonus: -1,
    });
  });

  it('понимает латинскую запись костей', () => {
    expect(parseDamageNotation('1d10+2')).toEqual({
      dice: [{ count: 1, faces: 10 }],
      flatBonus: 2,
    });
  });

  it('формула без костей — только бонус', () => {
    expect(parseDamageNotation('5')).toEqual({ dice: [], flatBonus: 5 });
  });
});

describe('getDamageDiceFormula', () => {
  it('собирает кости и бонус', () => {
    expect(
      getDamageDiceFormula(
        [
          { count: 3, faces: 6 },
          { count: 1, faces: 4 },
        ],
        2,
      ),
    ).toBe('3к6+1к4+2');
  });

  it('нулевой бонус не пишет, отрицательный — ASCII-минусом', () => {
    expect(getDamageDiceFormula([{ count: 3, faces: 6 }], 0)).toBe('3к6');
    expect(getDamageDiceFormula([{ count: 1, faces: 6 }], -1)).toBe('1к6-1');
  });

  it('без костей остаётся бонус, без всего — пусто', () => {
    expect(getDamageDiceFormula([], 4)).toBe('4');
    expect(getDamageDiceFormula([], 0)).toBe('');
  });
});

describe('getCheckFormula', () => {
  it('обычный бросок — одна кость', () => {
    expect(getRollDiceNotation('normal', 20)).toBe('1к20');
    expect(getCheckFormula(3, 'normal', 0)).toBe('1к20+3');
  });

  it('преимущество и помеха — две кости с отбором', () => {
    expect(getCheckFormula(3, 'advantage', 1)).toBe('2к20вл1+4');
    expect(getCheckFormula(-1, 'disadvantage', 0, 12)).toBe('2к12вх1-1');
  });

  it('нулевой итог модификатора не пишется', () => {
    expect(getCheckFormula(2, 'normal', -2)).toBe('1к20');
  });

  it('бросатель понимает отбор лучшей и худшей кости', () => {
    expect(formatFormula('2к20вл1+4')).toBe('2d20kh1+4');
    expect(formatFormula('2к12вх1-1')).toBe('2d12kl1-1');
  });
});

describe('getSwappedRollModifier', () => {
  it('меняет вклад характеристики, не трогая мастерство', () => {
    // Сила +3 и мастерство +2 → Харизма +4 и мастерство +2
    expect(getSwappedRollModifier(ABILITIES, 5, 'STRENGTH', 'CHARISMA')).toBe(
      6,
    );
  });

  it('та же характеристика — модификатор без изменений', () => {
    expect(getSwappedRollModifier(ABILITIES, 5, 'STRENGTH', 'STRENGTH')).toBe(
      5,
    );
  });
});

describe('разбор урона для окна', () => {
  it('оружие: кости, магический бонус и характеристика отдельно', () => {
    expect(getWeaponDamageSource(LONGSWORD)).toEqual({
      notation: '1к8',
      weaponBonus: 1,
      effectBonus: 0,
      ability: 'STRENGTH',
      abilityModifier: 3,
      typeLabel: 'Рубящий',
    });
  });

  it('дополнительный урон оружия идёт в кости и тип', () => {
    expect(
      getWeaponDamageSource({
        ...LONGSWORD,
        extraDamage: '1к6',
        extraDamageType: 'Огонь',
      }),
    ).toMatchObject({ notation: '1к8+1к6', typeLabel: 'Рубящий + Огонь' });
  });

  it('оружие без урона окна не открывает', () => {
    expect(getWeaponDamageSource({ ...LONGSWORD, damageDice: '' })).toBeNull();
  });

  it('подпись основы перечисляет слагаемые и тип', () => {
    const source = getWeaponDamageSource(LONGSWORD);

    expect(source).not.toBeNull();

    if (source) {
      expect(getDamageBaseHint(source, 'STRENGTH', 3)).toBe(
        'Основа: 1к8 + оружие +1 + Сила +3 · Рубящий',
      );
    }

    expect(
      getDamageBaseHint(getFormulaDamageSource('3к6', 'Психический'), null, 0),
    ).toBe('Основа: 3к6 · Психический');
  });
});
