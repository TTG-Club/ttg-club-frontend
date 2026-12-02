import type { SheetItem } from '~character-sheet/model';

import { describe, expect, it } from 'vitest';

import {
  applyMagicItemBase,
  createEmptySheetDocument,
  createSheetItem,
  getMagicItemBase,
  getMagicItemCharges,
  getSheetStats,
  magicItemMechanicsDetailSchema,
  RECHARGE_EVENTS,
  sheetArmorSchema,
  sheetWeaponSchema,
  SHIELD_ARMOR_URL,
} from '~character-sheet/model';

/**
 * Разобранная карточка магического предмета.
 * @param raw - ответ справочника
 */
function parseDetail(raw: Record<string, unknown>) {
  return magicItemMechanicsDetailSchema.parse(raw);
}

/**
 * Предмет справочника на листе.
 * @param name - название
 */
function makeMagicItem(name: string): SheetItem {
  return createSheetItem(name, `/items/magic/${name}`);
}

const MACE: SheetItem = {
  ...createSheetItem('Булава', '/weapons/mace'),
  weight: 4,
  weapon: sheetWeaponSchema.parse({ damage: '1к6', damageType: 'дробящий' }),
};

const BREASTPLATE: SheetItem = {
  ...createSheetItem('Кираса', '/armors/breastplate'),
  weight: 20,
  armor: sheetArmorSchema.parse({ category: 'MEDIUM', baseArmorClass: 14 }),
};

describe('заряды магического предмета', () => {
  it('с механикой без события заряды не восстанавливаются отдыхом', () => {
    const detail = parseDetail({
      charge: 12,
      mechanics: { resource: { maxCharges: 12 } },
    });

    expect(getMagicItemCharges(detail)).toEqual({
      max: 12,
      used: 0,
      recharge: '',
      rechargeEvent: '',
    });
  });

  it('с механикой событие и формула берутся из неё', () => {
    const detail = parseDetail({
      charge: 7,
      mechanics: {
        resource: { maxCharges: 7, recharge: '1к6+1', rechargeEvent: 'DAWN' },
      },
    });

    expect(getMagicItemCharges(detail)).toMatchObject({
      max: 7,
      recharge: '1к6+1',
      rechargeEvent: RECHARGE_EVENTS.dawn,
    });
  });

  it('без механики — все заряды на рассвете, как прежде', () => {
    const detail = parseDetail({ charge: 3, mechanics: null });

    expect(getMagicItemCharges(detail)).toMatchObject({
      max: 3,
      recharge: '',
      rechargeEvent: RECHARGE_EVENTS.dawn,
    });
  });

  it('без зарядов — null', () => {
    expect(getMagicItemCharges(parseDetail({ charge: 0 }))).toBeNull();
  });
});

describe('основа магического предмета', () => {
  it('одна основа — её раздел и адрес', () => {
    const detail = parseDetail({
      typeRaw: 'MELE_WEAPON',
      detailType: [{ name: 'булава', type: 'weapon', url: '/weapons/mace' }],
    });

    expect(getMagicItemBase(detail)).toEqual({
      kind: 'weapon',
      option: { name: 'булава', url: '/weapons/mace', caption: '' },
    });
  });

  it('несколько основ — основы нет, характеристики впишет игрок', () => {
    const detail = parseDetail({
      typeRaw: 'MELE_WEAPON',
      detailType: [
        { name: 'копьё', type: 'weapon', url: '/weapons/spear' },
        { name: 'метательное копьё', type: 'weapon', url: '/weapons/javelin' },
      ],
    });

    expect(getMagicItemBase(detail)).toBeNull();
  });

  it('щит без основы — обычный щит', () => {
    const detail = parseDetail({ typeRaw: 'SHIELD', detailType: null });

    expect(getMagicItemBase(detail)?.option.url).toBe(SHIELD_ARMOR_URL);
  });

  it('незнакомая основа отбрасывается', () => {
    const detail = parseDetail({
      typeRaw: 'SUBJECT',
      detailType: [{ name: 'стрела', type: 'ammo', url: '/items/arrow' }],
    });

    expect(detail.detailType).toEqual([]);
    expect(getMagicItemBase(detail)).toBeNull();
  });
});

describe('магический бонус +N', () => {
  it('оружие с основой получает кость урона основы и бонус', () => {
    const detail = parseDetail({ typeRaw: 'MELE_WEAPON', bonus: 1 });
    const item = applyMagicItemBase(makeMagicItem('Булава кары'), detail, MACE);

    expect(item.name).toBe('Булава кары');
    expect(item.weight).toBe(4);
    expect(item.weapon).toMatchObject({ damage: '1к6', bonus: 1 });
  });

  it('доспех с основой получает КД основы и бонус', () => {
    const detail = parseDetail({ typeRaw: 'ARMOR', bonus: 1 });

    const item = applyMagicItemBase(
      makeMagicItem('Доспех из драконьей чешуи'),
      detail,
      BREASTPLATE,
    );

    expect(item.armor).toMatchObject({ baseArmorClass: 14, bonus: 1 });
  });

  it('оружие без основы — заготовка с бонусом', () => {
    const detail = parseDetail({ typeRaw: 'RANGED_WEAPON', bonus: 2 });
    const item = applyMagicItemBase(makeMagicItem('Оружие +2'), detail, null);

    expect(item.weapon).toMatchObject({ damage: '', bonus: 2, isRanged: true });
  });

  it('доспех +N без основы добавляет КД в доспехе', () => {
    const detail = parseDetail({ typeRaw: 'ARMOR', bonus: 2 });

    const magic: SheetItem = {
      ...applyMagicItemBase(makeMagicItem('Доспех +2'), detail, null),
      isEquipped: true,
    };

    const armorClass = (inventory: SheetItem[]): number =>
      getSheetStats({ ...createEmptySheetDocument(), inventory }).armorClass;

    const worn = { ...BREASTPLATE, isEquipped: true };

    expect(magic.armor).toBeNull();
    expect(armorClass([worn, magic])).toBe(armorClass([worn]) + 2);
    expect(armorClass([magic])).toBe(armorClass([]));
  });

  it('прочие предметы не меняются', () => {
    const ring = makeMagicItem('Кольцо защиты');

    expect(
      applyMagicItemBase(ring, parseDetail({ typeRaw: 'RING' }), null),
    ).toBe(ring);

    expect(
      applyMagicItemBase(
        ring,
        parseDetail({ typeRaw: 'AMMUNITION', bonus: 1 }),
        null,
      ),
    ).toBe(ring);
  });
});
