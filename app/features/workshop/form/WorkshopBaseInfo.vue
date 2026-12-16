<script setup lang="ts">
  import { WORKSHOP_CARD_TEXT, WORKSHOP_FIELD_TEXT } from '../model';
  import WorkshopFormCard from './WorkshopFormCard.vue';

  /**
   * Карточка «Основная информация», как на new.ttg.club: слева русское и
   * английское названия, справа альтернативное и поля из слота — источник
   * и прочее, что нужно записи. Альтернативное название показывается, только
   * если его передали: карточки оружия и доспехов его не отдают.
   */
  const name = defineModel<string>('name', { required: true });
  const englishName = defineModel<string>('englishName', { required: true });
  const altName = defineModel<string>('altName');

  defineSlots<{
    /** Поля правой колонки под альтернативным названием. */
    default?: () => unknown;
  }>();
</script>

<template>
  <WorkshopFormCard :title="WORKSHOP_CARD_TEXT.baseInfo">
    <div class="grid grid-cols-1 gap-x-6 gap-y-3 lg:grid-cols-2">
      <div class="flex flex-col gap-3">
        <UFormField
          :label="WORKSHOP_FIELD_TEXT.name"
          name="name"
          required
        >
          <UInput
            v-model="name"
            class="w-full"
          />
        </UFormField>

        <UFormField
          :label="WORKSHOP_FIELD_TEXT.englishName"
          name="englishName"
          required
        >
          <UInput
            v-model="englishName"
            class="w-full"
          />
        </UFormField>
      </div>

      <div class="flex flex-col gap-3">
        <UFormField
          v-if="altName !== undefined"
          :label="WORKSHOP_FIELD_TEXT.altName"
          name="altName"
        >
          <UInput
            v-model="altName"
            class="w-full"
          />
        </UFormField>

        <slot />
      </div>
    </div>
  </WorkshopFormCard>
</template>
