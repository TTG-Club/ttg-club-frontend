<script setup lang="ts">
  import type { AbilityScores, AbilitySlotKeys } from '../model';

  import { useDiceRoll } from '~dice-roller/composables';
  import { ROLL_TOAST_ICON } from '~dice-roller/model';

  import {
    ABILITIES,
    ABILITY_CALC_TEXT,
    ABILITY_ROLL_FORMULA,
    buildAssignedScores,
    getRollKeys,
    getRollValues,
    TOOLS_ICON,
  } from '../model';
  import AbilityAssign from './AbilityAssign.vue';

  /**
   * Случайный набор: шесть бросков 4к6 без худшего кубика, от большего к
   * меньшему, и каждому назначается характеристика. По настройке броски
   * остаются в порядке следования и сразу достаются характеристикам.
   */
  const { isRollOrder = false } = defineProps<{
    isRollOrder?: boolean;
  }>();

  const scores = defineModel<AbilityScores>({ required: true });

  const { roll } = useDiceRoll();

  const toast = useToast();

  /** Броски в порядке следования: порядок показа зависит от настройки. */
  const rolls = defineModel<Array<number | undefined>>('rolls', {
    default: () => ABILITIES.map(() => undefined),
  });

  const selectedKeys = defineModel<AbilitySlotKeys>('keys', {
    default: () => ABILITIES.map(() => undefined),
  });

  const values = computed(() => getRollValues(rolls.value, isRollOrder));

  const keys = computed<AbilitySlotKeys>({
    get: () => getRollKeys(selectedKeys.value, isRollOrder),
    set: (next) => {
      selectedKeys.value = next;
    },
  });

  const sum = computed(() =>
    values.value.reduce<number>((total, value) => total + (value ?? 0), 0),
  );

  const isRolled = computed(() => sum.value > 0);

  const rollLabel = computed(() =>
    isRolled.value ? ABILITY_CALC_TEXT.reroll : ABILITY_CALC_TEXT.roll,
  );

  /** Бросает все шесть значений заново и снимает назначения. */
  function rollAll(): void {
    const rolled = ABILITIES.map(
      (_, index) =>
        roll({
          formula: ABILITY_ROLL_FORMULA,
          label: `${ABILITY_CALC_TEXT.rollLabel}${index + 1}`,
          source: ABILITY_CALC_TEXT.source,
          isQuiet: true,
        })?.value,
    );

    if (rolled.includes(undefined)) {
      return;
    }

    rolls.value = rolled;
    selectedKeys.value = ABILITIES.map(() => undefined);

    const rolledLabel = getRollValues(rolled, isRollOrder).join(', ');

    // Шесть бросков — одно уведомление, подробности в истории бросков
    toast.add({
      title: `${ABILITY_CALC_TEXT.rolled}: ${rolledLabel}`,
      description: ABILITY_CALC_TEXT.source,
      icon: ROLL_TOAST_ICON,
      color: 'neutral',
    });
  }

  watch(
    [values, keys],
    () => {
      scores.value = buildAssignedScores(values.value, keys.value);
    },
    { immediate: true },
  );
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center gap-3">
      <UButton
        :label="rollLabel"
        :icon="TOOLS_ICON.generate"
        @click.left.exact.prevent="rollAll"
      />

      <span class="text-muted">
        {{ ABILITY_CALC_TEXT.sum }}:
        <span class="text-highlighted">{{ sum }}</span>
      </span>
    </div>

    <AbilityAssign
      v-model="keys"
      :values="values"
      :is-disabled="isRollOrder"
    />
  </div>
</template>
