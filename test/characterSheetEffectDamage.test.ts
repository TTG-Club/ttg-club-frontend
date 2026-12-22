import type { ActiveEffect, EffectChange } from '~active-effects/model';
import type { SheetDocument } from '~character-sheet/model';

import { describe, expect, it } from 'vitest';

import {
  createEmptySheetDocument,
  createFormulaContext,
  getDamageBaseHint,
  getSheetStats,
  getSpellDamageTiles,
  getWeaponAttack,
  getWeaponDamageSource,
  parseEffectDamage,
  sheetDocumentSchema,
} from '~character-sheet/model';

/**
 * Свой эффект игрока с изменениями.
 * @param changes - ключ и значение изменений
 */
function makeEffect(
  changes: Array<Pick<EffectChange, 'key' | 'value'> & Partial<EffectChange>>,
): ActiveEffect {
  return {
    id: 'effect',
    name: 'Эффект',
    description: '',
    disabled: false,
    origin: 'feature',
    transfer: true,
    duration: { type: 'permanent' },
    changes: changes.map((change) => ({
      mode: 'add',
      priority: 20,
      ...change,
    })),
    flags: [],
  };
}

const WEAPON = {
  damage: '1к8',
  damageType: 'рубящий',
  isRanged: false,
  isFinesse: false,
  bonus: 0,
};

/**
 * Лист с мечом, луком и эффектами; Сила 16.
 * @param effects - свои эффекты
 * @param swordEffects - эффекты меча
 */
function makeDocument(
  effects: Array<ActiveEffect>,
  swordEffects: Array<ActiveEffect> = [],
): SheetDocument {
  const empty = createEmptySheetDocument();

  return sheetDocumentSchema.parse({
    ...empty,
    abilities: { ...empty.abilities, STRENGTH: 16 },
    speed: 30,
    activeEffects: effects,
    inventory: [
      {
        id: 'sword',
        name: 'Меч',
        quantity: 1,
        isEquipped: true,
        weapon: WEAPON,
        activeEffects: swordEffects,
      },
      {
        id: 'bow',
        name: 'Лук',
        quantity: 1,
        weapon: { ...WEAPON, isRanged: true },
      },
    ],
  });
}

/**
 * Атака оружием листа с эффектами.
 * @param document - лист персонажа
 * @param id - идентификатор оружия
 */
function getAttack(document: SheetDocument, id: string) {
  const stats = getSheetStats(document);
  const item = document.inventory.find((candidate) => candidate.id === id);

  return item
    ? getWeaponAttack(
        document,
        item,
        stats.proficiencyBonus,
        stats.weaponEffects[id],
      )
    : null;
}

describe('урон из эффектов', () => {
  const context = createFormulaContext(createEmptySheetDocument());

  it('разбирает бонус, кости и тип урона', () => {
    expect(parseEffectDamage('2', context, 1)).toEqual({
      bonus: 2,
      extra: '',
      extraType: '',
    });

    expect(parseEffectDamage('1к6@dmg.fire + @prof', context, 1)).toEqual({
      bonus: context.proficiencyBonus,
      extra: '1к6',
      extraType: 'огненный',
    });
  });

  it('условие по цели и лечение не применяются', () => {
    expect(parseEffectDamage('1к6@target.full', context, 1)).toBeNull();
    expect(parseEffectDamage('1к8@heal', context, 1)).toBeNull();
    expect(parseEffectDamage('@unknown', context, 1)).toBeNull();
  });

  it('ярость прибавляет к рукопашному урону, но не к дальнобойному', () => {
    const document = makeDocument([
      makeEffect([{ key: 'damage.melee', value: '2' }]),
    ]);

    const sword = getAttack(document, 'sword');

    expect(sword?.damage).toBe('1к8 + 5');
    expect(getAttack(document, 'bow')?.damage).toBe('1к8');

    const source = sword && getWeaponDamageSource(sword);

    expect(source?.effectBonus).toBe(2);

    expect(source && getDamageBaseHint(source, 'STRENGTH', 3)).toContain(
      'эффекты +2',
    );
  });

  it('кости эффекта идут дополнительным уроном со своим типом', () => {
    const attack = getAttack(
      makeDocument([
        makeEffect([{ key: 'damage.all', value: '1к6@dmg.fire' }]),
      ]),
      'sword',
    );

    expect(attack?.damage).toBe('1к8 + 3');
    expect(attack?.extraDamage).toBe('1к6');
    expect(attack?.extraDamageType).toBe('огненный');
  });

  it('«только этим предметом» работает на своё оружие', () => {
    const document = makeDocument(
      [],
      [
        makeEffect([
          { key: 'attack.weapon', value: '1' },
          { key: 'damage.weapon', value: '1' },
        ]),
      ],
    );

    const { weaponEffects } = getSheetStats(document);

    expect(weaponEffects.sword).toMatchObject({
      attack: 1,
      damage: { bonus: 1 },
    });

    expect(weaponEffects.bow).toMatchObject({
      attack: 0,
      damage: { bonus: 0 },
    });
  });

  it('прибавка к урону заклинаний идёт в первый бросок урона, не лечения', () => {
    const { spellDamage } = getSheetStats(
      makeDocument([makeEffect([{ key: 'damage.spell', value: '2' }])]),
    );

    const roll = {
      dice: '1к8',
      bonus: 0,
      abilityModifier: false,
      types: [],
      condition: null,
    };

    const tiles = getSpellDamageTiles(
      {
        rolls: [
          { ...roll, healing: true },
          { ...roll, healing: false },
          { ...roll, healing: false },
        ],
        cantripScaling: false,
        upcastDice: null,
      },
      {
        abilityModifier: 0,
        characterLevel: 1,
        spellLevel: 1,
        slotLevel: 1,
        effectDamage: spellDamage,
      },
    );

    expect(tiles.map((tile) => tile.formula)).toEqual(['1к8', '1к8+2', '1к8']);
  });
});

describe('скорость в формулах эффектов', () => {
  it('полёт эффектом равен скорости ходьбы', () => {
    const { speeds } = getSheetStats(
      makeDocument([
        makeEffect([
          { key: 'movement.walk', value: '10' },
          { key: 'movement.fly', value: '@speed.walk', mode: 'upgrade' },
        ]),
      ]),
    );

    expect(speeds.walk).toBe(40);
    expect(speeds.fly).toBe(40);
  });
});
