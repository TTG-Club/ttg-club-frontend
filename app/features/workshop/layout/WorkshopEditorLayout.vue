<script setup lang="ts">
  import {
    getWorkshopSectionRoute,
    WORKSHOP_ICON,
    WORKSHOP_TEXT,
  } from '../model';

  /**
   * Страница редактора, как на new.ttg.club: заголовок с кнопкой закрытия
   * над формой, форма — карточками по ширине содержимого сайта.
   */
  const {
    title,
    sectionKey,
    closeTo = undefined,
  } = defineProps<{
    title: string;
    /** Раздел мастерской: закрытие ведёт к его списку. */
    sectionKey: string;
    /** Куда ведёт закрытие, если не к списку раздела. */
    closeTo?: string;
  }>();

  defineSlots<{
    default: () => unknown;
  }>();

  const closeRoute = computed(
    () => closeTo ?? getWorkshopSectionRoute(sectionKey),
  );
</script>

<template>
  <div class="mx-auto flex w-full max-w-(--max-content) flex-col">
    <div class="flex items-center gap-2 p-4 md:pt-6">
      <h1 class="truncate text-2xl text-highlighted">
        {{ title }}
      </h1>

      <UTooltip :text="WORKSHOP_TEXT.close">
        <UButton
          :icon="WORKSHOP_ICON.close"
          :to="closeRoute"
          :aria-label="WORKSHOP_TEXT.close"
          class="ml-auto"
          color="neutral"
          variant="ghost"
        />
      </UTooltip>
    </div>

    <div class="flex min-w-0 flex-col px-4 pb-8">
      <slot />
    </div>
  </div>
</template>
