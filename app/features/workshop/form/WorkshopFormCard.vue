<script setup lang="ts">
  /**
   * Карточка формы редактора с заголовком, как на new.ttg.club. Раскладку
   * полей внутри задаёт сам редактор.
   */
  const { title } = defineProps<{
    title: string;
  }>();

  defineSlots<{
    default: () => unknown;
    /** Кнопки справа от заголовка. */
    actions?: () => unknown;
  }>();
</script>

<template>
  <UCard
    variant="subtle"
    class="min-w-0"
  >
    <template #header>
      <div class="flex items-center gap-2">
        <h2 class="truncate text-base text-highlighted">
          {{ title }}
        </h2>

        <div
          v-if="$slots.actions"
          class="ml-auto flex shrink-0 items-center gap-1"
        >
          <slot name="actions" />
        </div>
      </div>
    </template>

    <slot />
  </UCard>
</template>
