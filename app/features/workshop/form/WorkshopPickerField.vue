<script setup lang="ts">
  import type { WorkshopPickerEntry } from '../model';

  import {
    WORKSHOP_ICON,
    WORKSHOP_PICKER_CHIPS_LIMIT,
    WORKSHOP_PICKER_ICON,
    WORKSHOP_PICKER_TEXT,
  } from '../model';
  import WorkshopPickerModal from './WorkshopPickerModal.vue';

  /**
   * Поле выбора нескольких записей: кнопка, открывающая окно с поиском и
   * фильтрами, и чипы выбранного. Значение — идентификаторы в порядке выбора.
   */
  const {
    title,
    entries,
    groupLabel = undefined,
    isLoading = false,
    isDisabled = false,
    isChipsHidden = false,
  } = defineProps<{
    /** Заголовок окна выбора. */
    title: string;
    entries: Array<WorkshopPickerEntry>;
    /** Подпись фильтра по группе записей в окне. */
    groupLabel?: string;
    isLoading?: boolean;
    isDisabled?: boolean;
    /** Выбранное показано рядом другим списком: чипы его бы повторили. */
    isChipsHidden?: boolean;
  }>();

  const ids = defineModel<Array<number>>({ required: true });

  const overlay = useOverlay();

  /** Чип выбранного: подпись есть, даже если записи нет в списке. */
  interface PickerChip {
    id: number;
    label: string;
  }

  const entriesById = computed(
    () => new Map(entries.map((entry) => [entry.id, entry])),
  );

  const chips = computed<Array<PickerChip>>(() =>
    ids.value.map((id) => ({
      id,
      label: entriesById.value.get(id)?.name ?? `#${id}`,
    })),
  );

  const isExpanded = ref(false);

  const visibleChips = computed(() => {
    if (isChipsHidden) {
      return [];
    }

    return isExpanded.value || chips.value.length <= WORKSHOP_PICKER_CHIPS_LIMIT
      ? chips.value
      : chips.value.slice(0, WORKSHOP_PICKER_CHIPS_LIMIT);
  });

  const hiddenCount = computed(
    () => chips.value.length - visibleChips.value.length,
  );

  const isExpandShown = computed(
    () => !isChipsHidden && chips.value.length > WORKSHOP_PICKER_CHIPS_LIMIT,
  );

  const expandLabel = computed(() =>
    hiddenCount.value
      ? `${WORKSHOP_PICKER_TEXT.showMore} ${hiddenCount.value}`
      : WORKSHOP_PICKER_TEXT.collapse,
  );

  const expandIcon = computed(() =>
    hiddenCount.value ? WORKSHOP_ICON.expand : WORKSHOP_ICON.collapse,
  );

  const buttonLabel = computed(() =>
    ids.value.length ? WORKSHOP_PICKER_TEXT.change : WORKSHOP_PICKER_TEXT.open,
  );

  /** Пустое поле кнопка занимает целиком, рядом с чипами — сжимается. */
  const buttonWidthClass = computed(() =>
    visibleChips.value.length ? 'shrink-0' : 'grow',
  );

  const isClearShown = computed(() => !isChipsHidden && ids.value.length > 1);

  async function open(): Promise<void> {
    if (isDisabled) {
      return;
    }

    const modal = overlay.create(WorkshopPickerModal, {
      destroyOnClose: true,
      props: {
        title,
        entries,
        selectedIds: ids.value,
        groupLabel,
      },
    });

    const selected = await modal.open();

    if (selected) {
      ids.value = selected;
    }
  }

  /**
   * Убирает запись из выбранного.
   * @param id - идентификатор записи
   */
  function remove(id: number): void {
    ids.value = ids.value.filter((selectedId) => selectedId !== id);
  }

  function clear(): void {
    ids.value = [];
  }

  function toggleExpanded(): void {
    isExpanded.value = !isExpanded.value;
  }
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <UButton
      :icon="WORKSHOP_PICKER_ICON.open"
      :class="buttonWidthClass"
      :disabled="isDisabled"
      :loading="isLoading"
      :label="buttonLabel"
      color="neutral"
      variant="subtle"
      class="min-w-0 justify-start"
      @click.left.exact.prevent="open"
    />

    <UBadge
      v-for="chip in visibleChips"
      :key="chip.id"
      color="neutral"
      variant="subtle"
      class="gap-1"
    >
      {{ chip.label }}

      <UButton
        :icon="WORKSHOP_PICKER_ICON.clear"
        :disabled="isDisabled"
        :aria-label="`${WORKSHOP_PICKER_TEXT.remove}: ${chip.label}`"
        color="neutral"
        variant="ghost"
        size="xs"
        @click.left.exact.prevent="remove(chip.id)"
      />
    </UBadge>

    <UButton
      v-if="isExpandShown"
      :trailing-icon="expandIcon"
      :disabled="isDisabled"
      :label="expandLabel"
      color="neutral"
      variant="subtle"
      size="xs"
      @click.left.exact.prevent="toggleExpanded"
    />

    <UButton
      v-if="isClearShown"
      :icon="WORKSHOP_PICKER_ICON.clear"
      :disabled="isDisabled"
      :aria-label="WORKSHOP_PICKER_TEXT.clear"
      color="neutral"
      variant="ghost"
      @click.left.exact.prevent="clear"
    />
  </div>
</template>
