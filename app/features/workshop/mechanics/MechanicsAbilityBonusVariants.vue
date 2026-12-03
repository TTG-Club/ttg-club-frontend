<script setup lang="ts">
  import type { AbilityBonusForm, AbilityBonusVariantForm } from '../model';

  import {
    createAbilityBonusForm,
    createAbilityBonusVariantForm,
    MECHANICS_ICON,
    MECHANICS_TEXT,
  } from '../model';
  import MechanicsAbilityBonusFields from './MechanicsAbilityBonusFields.vue';
  import MechanicsRow from './MechanicsRow.vue';
  import MechanicsSection from './MechanicsSection.vue';

  /**
   * Варианты повышения характеристик расы: «Выберите одно из: (а) +2 к одной
   * и +1 к другой; (б) +1 к трём различным». Игрок на листе выбирает один
   * вариант, повышения внутри него складываются, характеристики различны.
   */
  const variants = defineModel<Array<AbilityBonusVariantForm>>({
    required: true,
  });

  function addVariant(): void {
    variants.value = [...variants.value, createAbilityBonusVariantForm()];
  }

  /**
   * Убирает вариант.
   * @param index - номер варианта
   */
  function removeVariant(index: number): void {
    variants.value = variants.value.filter((_, position) => position !== index);
  }

  /**
   * Добавляет повышение в вариант.
   * @param variant - вариант
   */
  function addBonus(variant: AbilityBonusVariantForm): void {
    variant.abilityBonuses = [
      ...variant.abilityBonuses,
      createAbilityBonusForm(),
    ];
  }

  /**
   * Заменяет повышение в варианте.
   * @param variant - вариант
   * @param index - номер повышения
   * @param bonus - новое повышение
   */
  function replaceBonus(
    variant: AbilityBonusVariantForm,
    index: number,
    bonus: AbilityBonusForm,
  ): void {
    variant.abilityBonuses = variant.abilityBonuses.map((current, position) =>
      position === index ? bonus : current,
    );
  }

  /**
   * Убирает повышение из варианта.
   * @param variant - вариант
   * @param index - номер повышения
   */
  function removeBonus(variant: AbilityBonusVariantForm, index: number): void {
    variant.abilityBonuses = variant.abilityBonuses.filter(
      (_, position) => position !== index,
    );
  }
</script>

<template>
  <MechanicsSection
    :title="MECHANICS_TEXT.abilityBonusVariants"
    :hint="MECHANICS_TEXT.abilityBonusVariantsHint"
    :count="variants.length"
    :add-label="MECHANICS_TEXT.addAbilityBonusVariant"
    @add="addVariant"
  >
    <div
      v-for="(variant, variantIndex) in variants"
      :key="variantIndex"
      class="flex flex-col gap-2 rounded-lg border border-default p-2"
    >
      <div class="flex items-end gap-2">
        <UFormField
          :label="MECHANICS_TEXT.variantName"
          class="min-w-0 flex-1"
        >
          <UInput
            v-model="variant.name"
            :placeholder="MECHANICS_TEXT.variantNamePlaceholder"
            class="w-full"
          />
        </UFormField>

        <UButton
          :icon="MECHANICS_ICON.add"
          :label="MECHANICS_TEXT.addAbilityBonus"
          color="neutral"
          variant="soft"
          size="xs"
          class="mb-1.5"
          @click.left.exact.prevent="addBonus(variant)"
        />

        <UButton
          :icon="MECHANICS_ICON.remove"
          :aria-label="MECHANICS_TEXT.remove"
          color="error"
          variant="ghost"
          size="xs"
          class="mb-1.5"
          @click.left.exact.prevent="removeVariant(variantIndex)"
        />
      </div>

      <MechanicsRow
        v-for="(bonus, bonusIndex) in variant.abilityBonuses"
        :key="bonusIndex"
        @remove="removeBonus(variant, bonusIndex)"
      >
        <MechanicsAbilityBonusFields
          :model-value="bonus"
          @update:model-value="replaceBonus(variant, bonusIndex, $event)"
        />
      </MechanicsRow>

      <span
        v-if="!variant.abilityBonuses.length"
        class="text-xs text-muted"
      >
        {{ MECHANICS_TEXT.variantBonusesEmpty }}
      </span>
    </div>
  </MechanicsSection>
</template>
