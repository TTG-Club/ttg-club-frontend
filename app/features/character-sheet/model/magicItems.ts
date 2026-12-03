import type { ActiveEffect } from '~active-effects/model';

import type { MAGIC_ITEM_BASE_KINDS } from './constants';
import type { MagicItemMechanicsDetail } from './mechanics';
import type { SheetCharges, SheetItem } from './schema';
import type { CatalogOption } from './types';

import {
  DEFAULT_EFFECT_CHANGE_PRIORITY,
  EFFECT_CARRIER_ARMOR_CONDITION_PREFIX,
  normalizeLoadedActiveEffects,
} from '~active-effects/model';

import {
  MAGIC_ITEM_ARMOR_BONUS_EFFECT_ID,
  MAGIC_ITEM_TYPES,
  MAGIC_ITEM_WEAPON_TYPES,
  RECHARGE_EVENTS,
  SHIELD_ARMOR_URL,
} from './constants';
import { sheetWeaponSchema } from './schema';

/*
 * Магический предмет на листе: заряды и магический бонус +N. Бонус лежит в
 * карточке предмета, а кость урона или КД — у обычного оружия или доспеха,
 * на котором предмет основан (`detailType`).
 */

/** Раздел и запись, из которых предмет берёт оружие или доспех. */
export interface MagicItemBaseRef {
  kind: (typeof MAGIC_ITEM_BASE_KINDS)[number];
  option: CatalogOption;
}

/**
 * Заряды предмета. Если механика заполнена, событие восстановления берётся
 * как есть: без события предмет не перезаряжается отдыхом («все заряды через
 * 7 дней», одноразовые заряды). У предмета без механики известно только число
 * зарядов — тогда, как прежде, все заряды возвращаются на рассвете.
 * @param detail - механика карточки предмета
 */
export function getMagicItemCharges(
  detail: MagicItemMechanicsDetail,
): SheetCharges | null {
  const resource = detail.mechanics?.resource;
  const max = resource?.maxCharges ?? detail.charge ?? 0;

  if (!max) {
    return null;
  }

  return {
    max,
    used: 0,
    recharge: resource?.recharge ?? '',
    rechargeEvent: resource
      ? (resource.rechargeEvent ?? '')
      : RECHARGE_EVENTS.dawn,
  };
}

/**
 * Оружие или доспех, на котором основан предмет. Основа берётся, только если
 * она одна: «Копьё +2» годится и для копья, и для метательного копья — его
 * характеристики игрок впишет сам. Щит без основы — обычный щит.
 * @param detail - механика карточки предмета
 */
export function getMagicItemBase(
  detail: MagicItemMechanicsDetail,
): MagicItemBaseRef | null {
  const [base, ...rest] = detail.detailType;

  if (base && !rest.length) {
    return {
      kind: base.type,
      option: { name: base.name, url: base.url, caption: '' },
    };
  }

  if (!base && detail.typeRaw === MAGIC_ITEM_TYPES.shield) {
    return {
      kind: 'armor',
      option: { name: '', url: SHIELD_ARMOR_URL, caption: '' },
    };
  }

  return null;
}

/**
 * Эффект «+N к КД в доспехе» для доспеха +N без основы: сам доспех игрок
 * носит отдельным предметом, предмет только добавляет бонус.
 * @param name - название предмета
 * @param bonus - магический бонус
 */
function createArmorBonusEffects(name: string, bonus: number): ActiveEffect[] {
  return normalizeLoadedActiveEffects([
    {
      id: MAGIC_ITEM_ARMOR_BONUS_EFFECT_ID,
      name,
      description: '',
      disabled: false,
      origin: 'item',
      transfer: true,
      duration: { type: 'permanent' },
      changes: [
        {
          key: 'armorClass',
          mode: 'add',
          value: String(bonus),
          condition: `${EFFECT_CARRIER_ARMOR_CONDITION_PREFIX}"any"`,
          priority: DEFAULT_EFFECT_CHANGE_PRIORITY,
        },
      ],
      flags: [],
    },
  ]);
}

/**
 * Предмет с оружием или доспехом основы и магическим бонусом +N.
 * - есть основа — её оружие или доспех с бонусом предмета, вес основы, если у
 *   предмета своего нет;
 * - оружие без основы — заготовка оружия с бонусом: кость урона игрок
 *   впишет в карточке предмета;
 * - доспех +N без основы — эффект «+N к КД в доспехе»;
 * - остальное (аммуниция, кольца, жезлы) — предмет как есть.
 * @param item - предмет справочника
 * @param detail - механика карточки предмета
 * @param base - загруженная основа; null — основы нет или она не загрузилась
 */
export function applyMagicItemBase(
  item: SheetItem,
  detail: MagicItemMechanicsDetail,
  base: SheetItem | null,
): SheetItem {
  const bonus = detail.bonus ?? 0;
  const weight = item.weight || (base?.weight ?? 0);

  if (base?.weapon) {
    return { ...item, weight, weapon: { ...base.weapon, bonus } };
  }

  if (base?.armor) {
    return { ...item, weight, armor: { ...base.armor, bonus } };
  }

  if (detail.typeRaw && MAGIC_ITEM_WEAPON_TYPES.includes(detail.typeRaw)) {
    return {
      ...item,
      weapon: sheetWeaponSchema.parse({
        bonus,
        isRanged: detail.typeRaw === MAGIC_ITEM_TYPES.ranged,
      }),
    };
  }

  if (detail.typeRaw === MAGIC_ITEM_TYPES.armor && bonus) {
    return {
      ...item,
      activeEffects: [
        ...item.activeEffects,
        ...createArmorBonusEffects(item.name, bonus),
      ],
    };
  }

  return item;
}
