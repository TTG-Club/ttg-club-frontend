import type {
  AbilityKey,
  DamageRollSource,
  SheetRollContext,
  SpellDamageTile,
} from '../model';

import { SheetDamageModal, SheetRollModal } from '../dialogs';
import {
  getFormulaDamageSource,
  ROLL_ACTION_LABELS,
  SPELL_TAB_TEXT,
} from '../model';
import { useSheetRoll } from './useSheetRoll';

/** Что нужно окну броска проверки. */
export interface SheetCheckDialogOptions {
  /** Заголовок окна («Проверка: Сила»). */
  title: string;
  /** Подпись броска в истории. */
  rollLabel: string;
  /** Модификатор броска по правилам. */
  modifier: number;
  /** Характеристика, от которой бросок идёт по правилам. */
  ability: AbilityKey;
  /** Надпись на кнопке броска; не задана — «Бросить проверку». */
  actionLabel?: string;
  /** Вид броска: по нему эффекты листа дают преимущество или помеху. */
  context: SheetRollContext;
  /** Клик: Shift открывает окно с преимуществом, Ctrl/Cmd — с помехой. */
  event?: MouseEvent;
}

/** Что нужно окну броска урона. */
export interface SheetDamageDialogOptions {
  /** Заголовок окна («Урон: Длинный меч»); он же подпись в истории. */
  title: string;
  /** Разбор урона. */
  damage: DamageRollSource;
  /** Надпись на кнопке броска; не задана — «Бросить урон». */
  actionLabel?: string;
  /** Бросок лечения. */
  isHealing?: boolean;
}

/**
 * Окна броска листа: проверка (к20) и урон. Окно создаётся на каждый бросок и
 * снимается после закрытия, поэтому черновик (бонус, кости) не переживает
 * его. Промис открытия отвечает, сделан ли бросок, — сотворение заклинания
 * тратит ячейку только после него.
 */
export function useSheetRollDialogs() {
  const overlay = useOverlay();
  const { getRollMode } = useSheetRoll();

  /**
   * Окно броска проверки, спасброска, инициативы или атаки.
   * @param options - заголовок, модификатор, характеристика и вид броска
   * @returns true — бросок сделан, false — окно закрыто без броска
   */
  async function openCheckDialog(
    options: SheetCheckDialogOptions,
  ): Promise<boolean> {
    const modal = overlay.create(SheetRollModal, {
      destroyOnClose: true,
      props: {
        title: options.title,
        rollLabel: options.rollLabel,
        modifier: options.modifier,
        ability: options.ability,
        actionLabel: options.actionLabel,
        mode: getRollMode(options.context, options.event),
      },
    });

    return (await modal.open()) === true;
  }

  /**
   * Окно броска урона или лечения.
   * @param options - заголовок и разбор урона
   * @returns true — бросок сделан, false — окно закрыто без броска
   */
  async function openDamageDialog(
    options: SheetDamageDialogOptions,
  ): Promise<boolean> {
    const modal = overlay.create(SheetDamageModal, {
      destroyOnClose: true,
      props: {
        title: options.title,
        rollLabel: options.title,
        damage: options.damage,
        actionLabel: options.actionLabel,
        isHealing: options.isHealing,
      },
    });

    return (await modal.open()) === true;
  }

  /**
   * Окно броска урона или лечения заклинанием: формула плитки уже учитывает
   * усиление заговора, ячейку и модификатор заклинательной характеристики.
   * @param spellName - название заклинания
   * @param tile - плитка урона
   * @returns true — бросок сделан, false — окно закрыто без броска
   */
  function openSpellDamageDialog(
    spellName: string,
    tile: SpellDamageTile,
  ): Promise<boolean> {
    const label = tile.isHealing
      ? SPELL_TAB_TEXT.healing
      : SPELL_TAB_TEXT.damage;

    return openDamageDialog({
      title: `${label}: ${spellName}`,
      damage: getFormulaDamageSource(
        tile.formula,
        tile.isHealing ? '' : tile.typeLabel,
      ),
      actionLabel: tile.isHealing ? ROLL_ACTION_LABELS.healing : undefined,
      isHealing: tile.isHealing,
    });
  }

  return { openCheckDialog, openDamageDialog, openSpellDamageDialog };
}
