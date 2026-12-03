<script setup lang="ts">
  import type { AbilityBonusForm } from '../model';

  import {
    MECHANICS_TEXT,
    WORKSHOP_ABILITY_OPTIONS,
    WORKSHOP_FIELD_TEXT,
  } from '../model';

  /**
   * Поля одного повышения характеристик: из каких выбирают, на сколько, до
   * какого предела и сколько характеристик. Одни и те же у повышений записи
   * и у повышений внутри варианта расы.
   */
  const bonus = defineModel<AbilityBonusForm>({ required: true });

  const abilityItems = [...WORKSHOP_ABILITY_OPTIONS];
</script>

<template>
  <UFormField
    :label="MECHANICS_TEXT.abilities"
    class="sm:col-span-2"
  >
    <USelectMenu
      v-model="bonus.abilities"
      :items="abilityItems"
      :placeholder="WORKSHOP_FIELD_TEXT.selectPlaceholder"
      :search-input="false"
      value-key="value"
      class="w-full"
      multiple
    />
  </UFormField>

  <UFormField :label="MECHANICS_TEXT.bonus">
    <UInputNumber
      v-model="bonus.bonus"
      class="w-full"
    />
  </UFormField>

  <UFormField :label="MECHANICS_TEXT.upto">
    <UInputNumber
      v-model="bonus.upto"
      :min="1"
      class="w-full"
    />
  </UFormField>

  <UFormField :label="MECHANICS_TEXT.count">
    <UInputNumber
      v-model="bonus.count"
      :min="1"
      class="w-full"
    />
  </UFormField>

  <UFormField :label="MECHANICS_TEXT.fromChoiceKey">
    <UInput
      v-model="bonus.fromChoiceKey"
      class="w-full"
    />
  </UFormField>
</template>
