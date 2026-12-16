<script setup lang="ts">
  /**
   * Список однотипных блоков формы карточкой, как на new.ttg.club: в шапке
   * заголовок с кнопкой добавления, в теле сами блоки или пометка о пустом
   * списке.
   */
  const {
    title,
    description = undefined,
    addLabel,
    addIcon,
    isAddDisabled = false,
    isEmpty,
    emptyText,
  } = defineProps<{
    title: string;
    /** Пояснение под заголовком. */
    description?: string;
    addLabel: string;
    addIcon: string;
    isAddDisabled?: boolean;
    isEmpty: boolean;
    emptyText: string;
  }>();

  const emit = defineEmits<{
    add: [];
  }>();

  defineSlots<{
    default?: () => unknown;
  }>();

  // Пустой список — короткой пометкой, без отступов тела карточки
  const cardUi = computed(() =>
    isEmpty && !description ? { body: 'hidden' } : {},
  );

  function handleAdd(): void {
    emit('add');
  }
</script>

<template>
  <UCard
    variant="subtle"
    class="min-w-0"
    :ui="cardUi"
  >
    <template #header>
      <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2
          class="flex min-w-0 items-baseline gap-2 text-base text-highlighted"
        >
          <span class="truncate">{{ title }}</span>

          <span
            v-if="isEmpty"
            class="text-sm text-muted"
          >
            {{ emptyText }}
          </span>
        </h2>

        <UButton
          :label="addLabel"
          :icon="addIcon"
          :disabled="isAddDisabled"
          color="neutral"
          variant="soft"
          size="sm"
          @click.left.exact.prevent="handleAdd"
        />
      </div>
    </template>

    <div class="flex flex-col gap-3">
      <p
        v-if="description"
        class="text-sm text-muted"
      >
        {{ description }}
      </p>

      <slot v-if="!isEmpty" />
    </div>
  </UCard>
</template>
