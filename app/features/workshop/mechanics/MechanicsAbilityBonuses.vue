<script setup lang="ts">
  import type { AbilityBonusForm } from '../model';

  import { createAbilityBonusForm, MECHANICS_TEXT } from '../model';
  import MechanicsAbilityBonusFields from './MechanicsAbilityBonusFields.vue';
  import MechanicsRow from './MechanicsRow.vue';
  import MechanicsSection from './MechanicsSection.vue';

  /**
   * Повышения характеристик: из каких выбирают, на сколько, до какого предела
   * и сколько характеристик. У расы строки складываются, у черты и
   * предыстории — это варианты «или».
   */
  const bonuses = defineModel<Array<AbilityBonusForm>>({ required: true });

  function add(): void {
    bonuses.value = [...bonuses.value, createAbilityBonusForm()];
  }

  /**
   * Заменяет повышение.
   * @param index - номер строки
   * @param bonus - новое повышение
   */
  function replace(index: number, bonus: AbilityBonusForm): void {
    bonuses.value = bonuses.value.map((current, position) =>
      position === index ? bonus : current,
    );
  }

  /**
   * Убирает повышение.
   * @param index - номер строки
   */
  function remove(index: number): void {
    bonuses.value = bonuses.value.filter((_, position) => position !== index);
  }
</script>

<template>
  <MechanicsSection
    :title="MECHANICS_TEXT.abilityBonuses"
    :hint="MECHANICS_TEXT.abilityBonusesHint"
    :count="bonuses.length"
    :add-label="MECHANICS_TEXT.addAbilityBonus"
    @add="add"
  >
    <MechanicsRow
      v-for="(bonus, index) in bonuses"
      :key="index"
      @remove="remove(index)"
    >
      <MechanicsAbilityBonusFields
        :model-value="bonus"
        @update:model-value="replace(index, $event)"
      />
    </MechanicsRow>
  </MechanicsSection>
</template>
