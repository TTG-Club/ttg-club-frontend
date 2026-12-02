import type { ActiveEffect, EffectConditionKey } from '~active-effects/model';

import {
  buildConditionActiveEffect,
  createEmptyActiveEffect,
  EFFECT_FORM_CONTEXT,
  EFFECT_ORIGIN,
} from '~active-effects/model';

import {
  EFFECTS_TAB_TEXT,
  getSourceEffectCost,
  isItemMechanicsActive,
  isSourceEffectActive,
  toggleSourceEffect,
} from '../model';
import { useCharacterSheet } from './useCharacterSheet';

/**
 * Активные эффекты листа — порт `useSheetActiveEffects` core-app: свои
 * эффекты и состояния игрока (состояние — свой эффект с `conditionKey`,
 * собранный из шаблона PHB 2014), эффекты умений и черт (правке не подлежат,
 * но выключаются; «Ярость» и прочее с применением включается и тратит свой
 * счётчик) и эффекты надетого и настроенного снаряжения (только показ).
 */
export function useSheetActiveEffects() {
  const { document, update } = useCharacterSheet();
  const toast = useToast();

  const customEffects = computed(() =>
    document.value.activeEffects.filter((effect) => !effect.conditionKey),
  );

  /** Наложенные: состояния и свои эффекты одним списком, состояния первыми. */
  const appliedEffects = computed(() => [
    ...document.value.activeEffects.filter((effect) => effect.conditionKey),
    ...customEffects.value,
  ]);

  const activeConditionKeys = computed(
    () =>
      new Set(
        document.value.activeEffects.flatMap((effect) =>
          effect.conditionKey ? [effect.conditionKey] : [],
        ),
      ),
  );

  const featureEffects = computed(() =>
    document.value.sources.flatMap((source) =>
      source.activeEffects.map((effect) => ({
        effect,
        sourceId: source.id,
        sourceName: source.name,
        isDisabled: !isSourceEffectActive(source, effect),
        cost: getSourceEffectCost(document.value, source.id, effect),
      })),
    ),
  );

  const equipmentEffects = computed(() =>
    document.value.inventory
      .filter(isItemMechanicsActive)
      .flatMap((item) =>
        item.activeEffects
          .filter((effect) => !effect.disabled)
          .map((effect) => ({ effect, sourceName: item.name })),
      ),
  );

  /**
   * Меняет список своих эффектов.
   * @param change - новый список из текущего
   */
  function updateEffects(
    change: (effects: Array<ActiveEffect>) => Array<ActiveEffect>,
  ): void {
    update((current) => ({
      ...current,
      activeEffects: change(current.activeEffects),
    }));
  }

  /**
   * Новый свой эффект — ещё не на листе.
   * @returns черновик эффекта
   */
  function createEffect(): ActiveEffect {
    return createEmptyActiveEffect(
      EFFECT_ORIGIN.manual,
      EFFECT_FORM_CONTEXT.ownEffects,
    );
  }

  /**
   * Сохраняет свой эффект: правит по идентификатору либо добавляет.
   * @param effect - эффект целиком
   */
  function saveEffect(effect: ActiveEffect): void {
    updateEffects((effects) =>
      effects.some((item) => item.id === effect.id)
        ? effects.map((item) => (item.id === effect.id ? effect : item))
        : [...effects, effect],
    );
  }

  /**
   * Удаляет свой эффект.
   * @param effectId - идентификатор эффекта
   */
  function removeEffect(effectId: string): void {
    updateEffects((effects) => effects.filter((item) => item.id !== effectId));
  }

  /**
   * Выключает или включает свой эффект.
   * @param effectId - идентификатор эффекта
   */
  function toggleEffectDisabled(effectId: string): void {
    updateEffects((effects) =>
      effects.map((item) =>
        item.id === effectId ? { ...item, disabled: !item.disabled } : item,
      ),
    );
  }

  /**
   * Выключает или включает эффект умения. Включение эффекта с применением
   * тратит его счётчик; не хватает — эффект не включается.
   * @param sourceId - источник
   * @param effectId - эффект
   */
  function toggleFeatureEffect(sourceId: string, effectId: string): void {
    const { document: toggled, shortage } = toggleSourceEffect(
      document.value,
      sourceId,
      effectId,
    );

    if (shortage) {
      toast.add({
        title: EFFECTS_TAB_TEXT.shortageTitle,
        description: `${shortage.resource.name}: ${EFFECTS_TAB_TEXT.remaining} ${shortage.remaining}, ${EFFECTS_TAB_TEXT.needed} ${shortage.amount}`,
        icon: 'tabler:battery-off',
        color: 'warning',
      });

      return;
    }

    update(() => toggled);
  }

  /**
   * Накладывает состояние или снимает наложенное.
   * @param key - ключ состояния
   */
  function toggleCondition(key: EffectConditionKey): void {
    if (activeConditionKeys.value.has(key)) {
      updateEffects((effects) =>
        effects.filter((item) => item.conditionKey !== key),
      );

      return;
    }

    const effect = buildConditionActiveEffect(key);

    if (effect) {
      updateEffects((effects) => [...effects, effect]);
    }
  }

  return {
    customEffects,
    appliedEffects,
    activeConditionKeys,
    featureEffects,
    equipmentEffects,
    createEffect,
    saveEffect,
    removeEffect,
    toggleEffectDisabled,
    toggleFeatureEffect,
    toggleCondition,
  };
}
