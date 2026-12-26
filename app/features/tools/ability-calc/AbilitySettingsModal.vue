<script setup lang="ts">
  import type { AbilitySettings, PointBuySettings } from '../model';

  import {
    ABILITY_CALC_TEXT,
    ABILITY_SETTINGS_DEFAULT,
    ABILITY_STANDARD_RANGE,
    POINT_BUY_POINTS_RANGE,
    POINT_BUY_SCORE_RANGE,
    TOOLS_ICON,
  } from '../model';

  /**
   * Настройки калькулятора: очки и границы «покупки», значения стандартного
   * набора и порядок бросков. Действуют сразу.
   */
  const isOpen = defineModel<boolean>('open', { required: true });

  const settings = defineModel<AbilitySettings>({ required: true });

  const { isCustomized } = defineProps<{
    /** Отличаются ли настройки от обычных. */
    isCustomized: boolean;
  }>();

  // Границы не заходят друг за друга
  const pointBuyFields = computed(() => {
    const { min, max } = settings.value.pointBuy;

    return [
      {
        key: 'points',
        label: ABILITY_CALC_TEXT.pointBuyPoints,
        range: POINT_BUY_POINTS_RANGE,
      },
      {
        key: 'min',
        label: ABILITY_CALC_TEXT.pointBuyMin,
        range: { min: POINT_BUY_SCORE_RANGE.min, max },
      },
      {
        key: 'max',
        label: ABILITY_CALC_TEXT.pointBuyMax,
        range: { min, max: POINT_BUY_SCORE_RANGE.max },
      },
    ] as const;
  });

  /**
   * Меняет правило «покупки»; стёртое поле хранит прежнее значение.
   * @param key - правило
   * @param value - значение из поля
   */
  function setPointBuy(
    key: keyof PointBuySettings,
    value: number | null | undefined,
  ): void {
    if (typeof value !== 'number') {
      return;
    }

    settings.value = {
      ...settings.value,
      pointBuy: { ...settings.value.pointBuy, [key]: value },
    };
  }

  /**
   * Меняет значение стандартного набора; стёртое поле хранит прежнее.
   * @param index - место в наборе
   * @param value - значение из поля
   */
  function setStandard(index: number, value: number | null | undefined): void {
    if (typeof value !== 'number') {
      return;
    }

    settings.value = {
      ...settings.value,
      standard: settings.value.standard.map((current, position) =>
        position === index ? value : current,
      ),
    };
  }

  /**
   * Включает распределение бросков по порядку.
   * @param isRollOrder - по порядку ли
   */
  function setRollOrder(isRollOrder: boolean): void {
    settings.value = { ...settings.value, isRollOrder };
  }

  function reset(): void {
    settings.value = ABILITY_SETTINGS_DEFAULT;
  }
</script>

<template>
  <UModal
    v-model:open="isOpen"
    :title="ABILITY_CALC_TEXT.settings"
    :description="ABILITY_CALC_TEXT.settingsHint"
  >
    <template #body>
      <div class="flex flex-col gap-6">
        <section class="flex flex-col gap-3">
          <h3 class="font-semibold text-highlighted">
            {{ ABILITY_CALC_TEXT.randomSettings }}
          </h3>

          <USwitch
            :model-value="settings.isRollOrder"
            :label="ABILITY_CALC_TEXT.rollOrder"
            :description="ABILITY_CALC_TEXT.rollOrderHint"
            @update:model-value="setRollOrder"
          />
        </section>

        <section class="flex flex-col gap-3">
          <h3 class="font-semibold text-highlighted">
            {{ ABILITY_CALC_TEXT.pointBuySettings }}
          </h3>

          <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <UFormField
              v-for="field in pointBuyFields"
              :key="field.key"
              :label="field.label"
            >
              <UInputNumber
                :model-value="settings.pointBuy[field.key]"
                :min="field.range.min"
                :max="field.range.max"
                class="w-full"
                @update:model-value="setPointBuy(field.key, $event)"
              />
            </UFormField>
          </div>
        </section>

        <section class="flex flex-col gap-3">
          <h3 class="font-semibold text-highlighted">
            {{ ABILITY_CALC_TEXT.standardSettings }}
          </h3>

          <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <UInputNumber
              v-for="(value, index) in settings.standard"
              :key="index"
              :model-value="value"
              :min="ABILITY_STANDARD_RANGE.min"
              :max="ABILITY_STANDARD_RANGE.max"
              :aria-label="`${ABILITY_CALC_TEXT.standardValue}${index + 1}`"
              class="w-full"
              @update:model-value="setStandard(index, $event)"
            />
          </div>
        </section>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full flex-wrap justify-end gap-2">
        <UButton
          :label="ABILITY_CALC_TEXT.reset"
          :icon="TOOLS_ICON.reset"
          :disabled="!isCustomized"
          color="neutral"
          variant="subtle"
          @click.left.exact.prevent="reset"
        />
      </div>
    </template>
  </UModal>
</template>
