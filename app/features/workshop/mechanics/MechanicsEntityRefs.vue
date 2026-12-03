<script setup lang="ts">
  import type {
    CatalogOption,
    CatalogSearchSource,
  } from '~character-sheet/model';

  import type { EntityRefForm } from '../model';

  import { MECHANICS_ICON, MECHANICS_TEXT } from '../model';
  import MechanicsCatalogPicker from './MechanicsCatalogPicker.vue';

  /**
   * Ссылки на записи справочника: url и название на момент сохранения.
   * Сверка на листе идёт по url, название — снимок для подписи. Записи
   * добавляются поиском по разделу; ручного ввода адреса нет — опечатка в нём
   * молча теряла запись на листе.
   */
  const {
    label = undefined,
    source,
    addLabel,
  } = defineProps<{
    /** Подпись поля; без неё — только поиск и список. */
    label?: string;
    /** Раздел справочника, из которого выбирают. */
    source: CatalogSearchSource;
    /** Подпись поля добавления: «Добавить оружие». */
    addLabel: string;
  }>();

  const references = defineModel<Array<EntityRefForm>>({ required: true });

  const usedUrls = computed(() =>
    references.value.map((reference) => reference.url),
  );

  /**
   * Добавляет выбранную запись.
   * @param option - запись справочника
   */
  function add(option: CatalogOption): void {
    if (!usedUrls.value.includes(option.url)) {
      references.value = [
        ...references.value,
        { url: option.url, name: option.name },
      ];
    }
  }

  /**
   * Убирает ссылку.
   * @param index - номер ссылки
   */
  function remove(index: number): void {
    references.value = references.value.filter(
      (_, position) => position !== index,
    );
  }
</script>

<template>
  <div class="col-span-full flex flex-col gap-2">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <span
        v-if="label"
        class="text-sm text-default"
      >
        {{ label }}
      </span>

      <MechanicsCatalogPicker
        :source="source"
        :placeholder="addLabel"
        :exclude-urls="usedUrls"
        class="w-full sm:w-72"
        @pick="add"
      />
    </div>

    <ul
      v-if="references.length"
      class="flex flex-col gap-1"
    >
      <li
        v-for="(reference, index) in references"
        :key="`${reference.url}-${index}`"
        class="flex items-center justify-between gap-2 rounded-md border border-default px-3 py-1.5"
      >
        <div class="flex min-w-0 flex-col">
          <span class="truncate text-sm text-highlighted">
            {{ reference.name || reference.url }}
          </span>

          <span class="truncate text-xs text-muted">{{ reference.url }}</span>
        </div>

        <UButton
          :icon="MECHANICS_ICON.remove"
          :aria-label="MECHANICS_TEXT.remove"
          color="error"
          variant="ghost"
          size="xs"
          @click.left.exact.prevent="remove(index)"
        />
      </li>
    </ul>
  </div>
</template>
