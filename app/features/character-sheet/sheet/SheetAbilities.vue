<script setup lang="ts">
  import type { AbilityKey } from '../model';

  import { clamp } from 'es-toolkit';

  import {
    useCharacterSheet,
    useSheetRollDialogs,
    useSheetStats,
  } from '../composables';
  import { SheetAbilityModal } from '../dialogs';
  import {
    ABILITY_EFFECT_KEYS,
    ABILITY_KEYS,
    ABILITY_LABELS,
    ABILITY_SCORE,
    getAbilityModifier,
    getAbilityScoreMinimum,
    ROLL_MODAL_TITLES,
  } from '../model';
  import SheetAbilityTile from './SheetAbilityTile.vue';

  /**
   * Ряд характеристик: шесть плиток в строку (на узком — по три), клик —
   * проверка с преимуществом или помехой от эффектов, ± — быстрая правка
   * записанного значения, шестерёнка — окно характеристики со своими
   * бонусами.
   */
  const { document, update, ensureEditable } = useCharacterSheet();
  const { stats } = useSheetStats();
  const { openCheckDialog } = useSheetRollDialogs();

  const editedAbility = ref<AbilityKey | null>(null);

  const isEditOpen = computed({
    get: () => editedAbility.value !== null,
    set: (open: boolean) => {
      if (!open) {
        editedAbility.value = null;
      }
    },
  });

  /** Откуда прибавка к характеристике: источники механики. */
  const hints = computed(() =>
    Object.fromEntries(
      ABILITY_KEYS.map((key) => [
        key,
        document.value.sources
          .filter((source) => source.abilityIncreases[key])
          .map((source) => `${source.name} +${source.abilityIncreases[key]}`)
          .join(', '),
      ]),
    ),
  );

  /** Ниже чего характеристику не опустить: единица и бонусы. */
  const minimums = computed(() =>
    Object.fromEntries(
      ABILITY_KEYS.map((key) => [
        key,
        getAbilityScoreMinimum(document.value, key),
      ]),
    ),
  );

  /**
   * Меняет записанное значение.
   * @param key - характеристика
   * @param value - новое значение
   */
  function setScore(key: AbilityKey, value: number | null): void {
    if (value === null) {
      return;
    }

    update((current) => ({
      ...current,
      abilities: {
        ...current.abilities,
        [key]: clamp(
          value,
          getAbilityScoreMinimum(current, key),
          ABILITY_SCORE.max,
        ),
      },
    }));
  }

  /**
   * Быстрая правка ±.
   * @param key - характеристика
   * @param delta - на сколько
   */
  function adjust(key: AbilityKey, delta: number): void {
    if (!ensureEditable()) {
      return;
    }

    setScore(key, document.value.abilities[key] + delta);
  }

  /**
   * Окно проверки характеристики.
   * @param key - характеристика
   * @param event - клик: Shift — с преимуществом, Ctrl/Cmd — с помехой
   */
  function rollCheck(key: AbilityKey, event: MouseEvent): void {
    const { name } = ABILITY_LABELS[key];

    void openCheckDialog({
      title: `${ROLL_MODAL_TITLES.check}: ${name}`,
      rollLabel: name,
      modifier: getAbilityModifier(stats.value.abilities[key]),
      ability: key,
      context: { kind: 'abilityCheck', ability: ABILITY_EFFECT_KEYS[key] },
      event,
    });
  }

  /**
   * Открывает точную правку.
   * @param key - характеристика
   */
  function openEdit(key: AbilityKey): void {
    if (!ensureEditable()) {
      return;
    }

    editedAbility.value = key;
  }
</script>

<template>
  <div class="@container">
    <div class="grid grid-cols-3 gap-3 pb-2 @xl:grid-cols-6">
      <SheetAbilityTile
        v-for="key in ABILITY_KEYS"
        :key="key"
        :ability-key="key"
        :score="stats.abilities[key]"
        :base-score="document.abilities[key]"
        :min-score="minimums[key]"
        :hint="hints[key]"
        @roll="rollCheck(key, $event)"
        @settings="openEdit(key)"
        @adjust="adjust(key, $event)"
      />
    </div>

    <SheetAbilityModal
      v-model:open="isEditOpen"
      :ability="editedAbility"
    />
  </div>
</template>
