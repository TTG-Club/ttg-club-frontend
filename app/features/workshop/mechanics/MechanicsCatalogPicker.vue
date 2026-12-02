<script setup lang="ts">
  import type {
    CatalogOption,
    CatalogSearchSource,
  } from '~character-sheet/model';

  import { useCatalogSearch } from '~character-sheet/composables';

  import { MECHANICS_TEXT } from '../model';

  /**
   * Поиск записи раздела справочника тем же запросом, что в листе: выбранная
   * запись отдаётся событием, url и название набирать не нужно. Без `url` —
   * поле добавления: после выбора оно снова пустое.
   */
  const {
    source,
    url = null,
    name = '',
    placeholder = MECHANICS_TEXT.searchPlaceholder,
    excludeUrls = [],
  } = defineProps<{
    /** Раздел, в котором ищем. */
    source: CatalogSearchSource;
    /** Адрес выбранной записи; null — поле добавления. */
    url?: string | null;
    /** Название выбранной записи. */
    name?: string;
    placeholder?: string;
    /** Записи, которые уже выбраны рядом: их в списке нет. */
    excludeUrls?: ReadonlyArray<string>;
  }>();

  const emit = defineEmits<{
    pick: [option: CatalogOption];
  }>();

  const { searchTerm, options, isLoading, reset } = useCatalogSearch(
    () => source,
  );

  /** Выбранная запись: её нет среди найденного, пока поиск не набран. */
  const selected = computed<CatalogOption | undefined>(() =>
    url ? { name: name || url, url, caption: url } : undefined,
  );

  const items = computed<Array<CatalogOption>>(() => {
    const found = options.value.filter(
      (option) => !excludeUrls.includes(option.url),
    );

    const current = selected.value;

    if (!current || found.some((option) => option.url === current.url)) {
      return found;
    }

    return [current, ...found];
  });

  /**
   * Отдаёт выбранную запись и сбрасывает поиск.
   * @param option - запись справочника
   */
  function pick(option: CatalogOption | undefined): void {
    if (option) {
      emit('pick', option);
      reset();
    }
  }
</script>

<template>
  <USelectMenu
    v-model:search-term="searchTerm"
    :model-value="selected"
    :items="items"
    :loading="isLoading"
    :placeholder="placeholder"
    :search-input="{ placeholder: MECHANICS_TEXT.searchPlaceholder }"
    label-key="name"
    description-key="caption"
    by="url"
    class="w-full"
    ignore-filter
    @update:model-value="pick"
  >
    <template #empty>
      {{ MECHANICS_TEXT.nothingFound }}
    </template>
  </USelectMenu>
</template>
