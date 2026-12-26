<script setup lang="ts">
  import type { AbilityScores, AbilitySlotKeys } from '../model';

  import {
    ABILITIES,
    ABILITY_STANDARD_ARRAY,
    buildAssignedScores,
  } from '../model';
  import AbilityAssign from './AbilityAssign.vue';

  /**
   * Стандартный набор по характеристикам: 15, 14, 13, 12, 10, 8 или свой из
   * настроек.
   */
  const { values = ABILITY_STANDARD_ARRAY } = defineProps<{
    values?: ReadonlyArray<number>;
  }>();

  const scores = defineModel<AbilityScores>({ required: true });

  const keys = defineModel<AbilitySlotKeys>('keys', {
    default: () => ABILITIES.map(() => undefined),
  });

  watch(
    [() => values, keys],
    () => {
      scores.value = buildAssignedScores(values, keys.value);
    },
    { immediate: true },
  );
</script>

<template>
  <AbilityAssign
    v-model="keys"
    :values="values"
  />
</template>
