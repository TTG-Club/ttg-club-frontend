<script setup lang="ts">
  import type { AbilityKey, AbilityScores, PointBuySettings } from '../model';

  import {
    ABILITIES,
    ABILITY_CALC_TEXT,
    ABILITY_SETTINGS_DEFAULT,
    clampPointBuyScores,
    getPointBuyItems,
    getPointBuySpent,
    TOOLS_ICON,
  } from '../model';

  /**
   * «Покупка» значений: 27 очков, значения от 8 до 15 или свои границы из
   * настроек. У каждого варианта видно, сколько очков он добавит или вернёт.
   */
  const { settings = ABILITY_SETTINGS_DEFAULT.pointBuy } = defineProps<{
    settings?: PointBuySettings;
  }>();

  const scores = defineModel<AbilityScores>({ required: true });

  /** Выбранные значения; пустые начинаются с 8. */
  const selected = defineModel<AbilityScores>('selected', {
    default: () => ({}),
  });

  // Границы могли сузиться после выбора — держим значения в них
  const values = computed(() => clampPointBuyScores(selected.value, settings));

  const left = computed(() => settings.points - getPointBuySpent(values.value));

  const leftClass = computed(() =>
    left.value < 0 ? 'text-error' : 'text-highlighted',
  );

  /**
   * Варианты значения для характеристики.
   * @param key - характеристика
   */
  function getItems(key: AbilityKey) {
    return getPointBuyItems(values.value, key, settings);
  }

  /**
   * Меняет значение характеристики.
   * @param key - характеристика
   * @param value - новое значение
   */
  function setValue(key: AbilityKey, value: number): void {
    selected.value = { ...values.value, [key]: value };
  }

  function reset(): void {
    selected.value = {};
  }

  watch(
    values,
    (value) => {
      scores.value = value;
    },
    { immediate: true },
  );
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center gap-3">
      <UButton
        :label="ABILITY_CALC_TEXT.reset"
        :icon="TOOLS_ICON.reset"
        color="neutral"
        variant="subtle"
        @click.left.exact.prevent="reset"
      />

      <span class="text-muted">
        {{ ABILITY_CALC_TEXT.points }}:
        <span :class="leftClass">{{ left }} / {{ settings.points }}</span>
      </span>
    </div>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <UFieldGroup
        v-for="ability in ABILITIES"
        :key="ability.key"
        class="w-full"
      >
        <UBadge
          :label="ability.short"
          color="neutral"
          variant="subtle"
          size="lg"
          class="w-14 shrink-0 justify-center uppercase"
        />

        <USelect
          :model-value="values[ability.key]"
          :items="getItems(ability.key)"
          :placeholder="ABILITY_CALC_TEXT.valuePlaceholder"
          :aria-label="ability.name"
          class="w-full"
          @update:model-value="setValue(ability.key, $event)"
        />
      </UFieldGroup>
    </div>
  </div>
</template>
