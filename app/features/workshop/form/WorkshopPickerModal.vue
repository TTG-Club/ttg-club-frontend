<script setup lang="ts">
  import type { TabsItem } from '@nuxt/ui';

  import type { WorkshopPickerEntry } from '../model';

  import {
    WORKSHOP_PICKER_ICON,
    WORKSHOP_PICKER_TEXT,
    WORKSHOP_PICKER_VIEW,
  } from '../model';

  /**
   * Окно выбора нескольких записей, как в каталоге нового сайта: слева
   * фильтры, справа поиск, вкладки «Все» и «Выбранные» и список с галочками.
   * Все записи уже загружены, поэтому поиск и фильтры работают без запросов.
   * Открывается через `useOverlay`: выбор отдаётся событием закрытия.
   */
  const {
    title,
    entries,
    selectedIds,
    groupLabel = undefined,
  } = defineProps<{
    title: string;
    entries: Array<WorkshopPickerEntry>;
    /** Выбранное при открытии окна. */
    selectedIds: Array<number>;
    /** Подпись фильтра по группе записей; без неё фильтра нет. */
    groupLabel?: string;
  }>();

  const emit = defineEmits<{
    /** Закрытие окна; идентификаторы передаются только при сохранении. */
    close: [ids?: Array<number>];
  }>();

  type PickerView =
    (typeof WORKSHOP_PICKER_VIEW)[keyof typeof WORKSHOP_PICKER_VIEW];

  /**
   * Уникальные непустые значения в порядке появления.
   * @param values - значения записей
   */
  function getUniqueValues(values: Array<string | undefined>): Array<string> {
    return [...new Set(values.filter((value): value is string => !!value))];
  }

  /** Черновик: поле формы меняется только по «Готово». */
  const draft = ref<Array<number>>([...selectedIds]);

  const draftIds = computed(() => new Set(draft.value));

  const entriesById = computed(
    () => new Map(entries.map((entry) => [entry.id, entry])),
  );

  const searchTerm = ref('');
  const sourceFilter = ref<Array<string>>([]);
  const groupFilter = ref<Array<string>>([]);
  const activeView = ref<PickerView>(WORKSHOP_PICKER_VIEW.all);

  const sourceItems = computed(() =>
    getUniqueValues(entries.map((entry) => entry.source)),
  );

  const groupItems = computed(() =>
    getUniqueValues(entries.map((entry) => entry.group)),
  );

  const isGroupFilterShown = computed(
    () => !!groupLabel && groupItems.value.length > 0,
  );

  const hasActiveFilters = computed(
    () => sourceFilter.value.length > 0 || groupFilter.value.length > 0,
  );

  const isSelectedView = computed(
    () => activeView.value === WORKSHOP_PICKER_VIEW.selected,
  );

  const viewTabItems = computed<Array<TabsItem>>(() => [
    { value: WORKSHOP_PICKER_VIEW.all, label: WORKSHOP_PICKER_TEXT.allTab },
    {
      value: WORKSHOP_PICKER_VIEW.selected,
      label: WORKSHOP_PICKER_TEXT.selectedTab,
      badge: {
        label: String(draft.value.length),
        color: 'neutral',
        variant: 'subtle',
      },
    },
  ]);

  /**
   * Подходит ли запись под поиск по русскому или английскому названию.
   * @param entry - запись
   * @param term - запрос строчными буквами
   */
  function matchesSearch(entry: WorkshopPickerEntry, term: string): boolean {
    return (
      !term
      || entry.name.toLowerCase().includes(term)
      || entry.englishName.toLowerCase().includes(term)
    );
  }

  /** Записи под фильтры и поиск — вкладка «Все». */
  const filteredEntries = computed(() => {
    const term = searchTerm.value.trim().toLowerCase();
    const sources = new Set(sourceFilter.value);
    const groups = new Set(groupFilter.value);

    return entries.filter(
      (entry) =>
        (!sources.size || (!!entry.source && sources.has(entry.source)))
        && (!groups.size || (!!entry.group && groups.has(entry.group)))
        && matchesSearch(entry, term),
    );
  });

  /** Выбранное под поиск — вкладка «Выбранные»; фильтры её не трогают. */
  const selectedEntries = computed(() => {
    const term = searchTerm.value.trim().toLowerCase();

    return draft.value
      .map((id) => entriesById.value.get(id))
      .filter((entry): entry is WorkshopPickerEntry => entry !== undefined)
      .filter((entry) => matchesSearch(entry, term));
  });

  const displayedEntries = computed(() =>
    isSelectedView.value ? selectedEntries.value : filteredEntries.value,
  );

  const isAllSelected = computed(
    () =>
      filteredEntries.value.length > 0
      && filteredEntries.value.every((entry) => draftIds.value.has(entry.id)),
  );

  /** Галочка «Все»: отмечено целиком, частично или пусто. */
  const allCheckboxValue = computed<boolean | 'indeterminate'>(() => {
    if (isAllSelected.value) {
      return true;
    }

    return filteredEntries.value.some((entry) => draftIds.value.has(entry.id))
      ? 'indeterminate'
      : false;
  });

  const toggleAllAriaLabel = computed(() =>
    isAllSelected.value
      ? WORKSHOP_PICKER_TEXT.unselectAllAction
      : WORKSHOP_PICKER_TEXT.selectAllAction,
  );

  const isToggleAllDisabled = computed(() => !filteredEntries.value.length);

  const emptyTitle = computed(() =>
    isSelectedView.value
      ? WORKSHOP_PICKER_TEXT.empty
      : WORKSHOP_PICKER_TEXT.emptyTitle,
  );

  const emptySubtitle = computed(() => {
    if (!isSelectedView.value) {
      return WORKSHOP_PICKER_TEXT.emptySubtitle;
    }

    return searchTerm.value.trim()
      ? WORKSHOP_PICKER_TEXT.emptySelectedSearchSubtitle
      : WORKSHOP_PICKER_TEXT.emptySelectedSubtitle;
  });

  const listElement = useTemplateRef<HTMLElement>('listElement');

  /**
   * Класс строки: отмеченная подсвечена.
   * @param id - идентификатор записи
   */
  function getRowClass(id: number): string | undefined {
    return draftIds.value.has(id) ? 'bg-elevated/60' : undefined;
  }

  /**
   * Отмечает или снимает запись.
   * @param id - идентификатор записи
   */
  function toggle(id: number): void {
    draft.value = draftIds.value.has(id)
      ? draft.value.filter((draftId) => draftId !== id)
      : [...draft.value, id];
  }

  /** Отмечает всю отобранную выдачу или снимает её же, как галочка таблицы. */
  function toggleAll(): void {
    const filteredIds = filteredEntries.value.map((entry) => entry.id);

    if (isAllSelected.value) {
      const removed = new Set(filteredIds);

      draft.value = draft.value.filter((id) => !removed.has(id));

      return;
    }

    draft.value = [
      ...draft.value,
      ...filteredIds.filter((id) => !draftIds.value.has(id)),
    ];
  }

  /**
   * Переключает вкладку. `UTabs` отдаёт значение строкой — оно сверяется
   * со своими.
   * @param value - значение вкладки
   */
  function handleViewChange(value: string | number): void {
    activeView.value =
      value === WORKSHOP_PICKER_VIEW.selected
        ? WORKSHOP_PICKER_VIEW.selected
        : WORKSHOP_PICKER_VIEW.all;

    // Прокрутка у вкладок общая: без сброса «Выбранные» открывались бы с
    // середины списка
    if (listElement.value) {
      listElement.value.scrollTop = 0;
    }
  }

  function resetFilters(): void {
    sourceFilter.value = [];
    groupFilter.value = [];
  }

  function clearDraft(): void {
    draft.value = [];
  }

  function handleSave(): void {
    emit('close', draft.value);
  }

  function handleCancel(): void {
    emit('close');
  }
</script>

<template>
  <UModal
    :title="title"
    :ui="{ content: 'max-w-4xl' }"
  >
    <template #body>
      <div class="flex h-[65dvh] min-h-96 flex-col gap-3 sm:flex-row sm:gap-4">
        <div class="flex shrink-0 flex-col gap-2 sm:w-52">
          <span
            class="flex items-center gap-1.5 text-sm font-semibold text-highlighted"
          >
            <UIcon
              :name="WORKSHOP_PICKER_ICON.filter"
              class="size-4"
            />

            {{ WORKSHOP_PICKER_TEXT.filters }}
          </span>

          <UFormField
            v-if="isGroupFilterShown"
            :label="groupLabel"
          >
            <USelectMenu
              v-model="groupFilter"
              :items="groupItems"
              :placeholder="WORKSHOP_PICKER_TEXT.allTab"
              class="w-full"
              multiple
            />
          </UFormField>

          <UFormField
            v-if="sourceItems.length"
            :label="WORKSHOP_PICKER_TEXT.source"
          >
            <USelectMenu
              v-model="sourceFilter"
              :items="sourceItems"
              :placeholder="WORKSHOP_PICKER_TEXT.allTab"
              class="w-full"
              multiple
            />
          </UFormField>

          <UButton
            v-if="hasActiveFilters"
            :icon="WORKSHOP_PICKER_ICON.filterOff"
            :label="WORKSHOP_PICKER_TEXT.resetFilters"
            color="neutral"
            variant="ghost"
            size="xs"
            block
            @click.left.exact.prevent="resetFilters"
          />

          <p class="hidden text-xs text-dimmed sm:block">
            {{ WORKSHOP_PICKER_TEXT.filtersHint }}
          </p>
        </div>

        <div class="flex min-w-0 grow flex-col gap-3">
          <UInput
            v-model="searchTerm"
            :icon="WORKSHOP_PICKER_ICON.search"
            :placeholder="WORKSHOP_PICKER_TEXT.searchPlaceholder"
            autofocus
          />

          <div class="flex items-center gap-2">
            <UButton
              v-if="!isSelectedView"
              :disabled="isToggleAllDisabled"
              :aria-label="toggleAllAriaLabel"
              :label="WORKSHOP_PICKER_TEXT.selectAll"
              color="neutral"
              variant="subtle"
              size="sm"
              class="shrink-0"
              @click.left.exact.prevent="toggleAll"
            >
              <template #leading>
                <UCheckbox
                  :model-value="allCheckboxValue"
                  tabindex="-1"
                  class="pointer-events-none"
                />
              </template>
            </UButton>

            <UTabs
              :items="viewTabItems"
              :model-value="activeView"
              :content="false"
              :ui="{ list: 'w-full' }"
              size="sm"
              class="min-w-0 grow"
              @update:model-value="handleViewChange"
            />
          </div>

          <div
            ref="listElement"
            class="min-h-0 grow overflow-y-auto rounded-md border border-default"
          >
            <div
              v-if="!displayedEntries.length"
              class="flex flex-col items-center gap-1 p-6 text-center"
            >
              <UIcon
                :name="WORKSHOP_PICKER_ICON.empty"
                class="size-6 text-dimmed"
              />

              <span class="text-sm text-highlighted">{{ emptyTitle }}</span>

              <span class="text-xs text-muted">{{ emptySubtitle }}</span>
            </div>

            <ul
              v-else
              class="divide-y divide-default"
            >
              <li
                v-for="entry in displayedEntries"
                :key="entry.id"
                :class="getRowClass(entry.id)"
                class="transition-colors hover:bg-elevated/50"
              >
                <button
                  type="button"
                  class="flex w-full min-w-0 items-center gap-3 px-3 py-2 text-left"
                  @click.left.exact.prevent="toggle(entry.id)"
                >
                  <UCheckbox
                    :model-value="draftIds.has(entry.id)"
                    tabindex="-1"
                    class="pointer-events-none"
                  />

                  <span class="flex min-w-0 grow flex-col">
                    <span class="truncate text-sm text-highlighted">
                      {{ entry.name }}
                    </span>

                    <span
                      v-if="entry.englishName"
                      class="truncate text-xs text-dimmed"
                    >
                      {{ entry.englishName }}
                    </span>
                  </span>

                  <UBadge
                    v-if="entry.source"
                    variant="subtle"
                    color="neutral"
                    class="shrink-0"
                  >
                    {{ entry.source }}
                  </UBadge>
                </button>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full items-center justify-between gap-2">
        <UButton
          v-if="draft.length"
          :icon="WORKSHOP_PICKER_ICON.clear"
          :label="WORKSHOP_PICKER_TEXT.clear"
          color="neutral"
          variant="ghost"
          @click.left.exact.prevent="clearDraft"
        />

        <span v-else />

        <div class="flex gap-2">
          <UButton
            :label="WORKSHOP_PICKER_TEXT.cancel"
            color="neutral"
            variant="ghost"
            @click.left.exact.prevent="handleCancel"
          />

          <UButton
            :label="WORKSHOP_PICKER_TEXT.save"
            color="primary"
            @click.left.exact.prevent="handleSave"
          />
        </div>
      </div>
    </template>
  </UModal>
</template>
