<script setup lang="ts">
  import type { ClassTraitOptionList } from '../model';

  import {
    CLASS_LIST_ICON,
    CLASS_OPTIONS_TEXT,
    createClassTraitOptionList,
  } from '../model';
  import ClassTraitOptionsEditor from './ClassTraitOptionsEditor.vue';

  /**
   * Списки вариантов умения: у «Псионики» мистика — и таланты, и дисциплины.
   * Пока списков нет, показывается один пустой — он становится настоящим,
   * как только в нём что-то заполнят. Под последним заполненным списком —
   * кнопка «Добавить ещё список вариантов».
   */
  const {
    traitLevel,
    fieldName,
    typeItems,
    hasHideInSubclasses = false,
  } = defineProps<{
    traitLevel: number;
    /** Префикс полей умения для ошибок проверки. */
    fieldName: string;
    /** Типы списков из фильтра раздела «Особенности классов». */
    typeItems: ReadonlyArray<{ label: string; value: string }>;
    /** Флажок «Скрывать в подклассе»: только у умений класса. */
    hasHideInSubclasses?: boolean;
  }>();

  const lists = defineModel<Array<ClassTraitOptionList>>({ required: true });

  /** Пустой список, который показывается, пока настоящих нет. */
  const placeholder = createClassTraitOptionList();

  const shownLists = computed(() =>
    lists.value.length ? lists.value : [placeholder],
  );

  /** Тип выбран в другом списке умения: дважды один тип бэкенд не примет. */
  const usedTypes = computed(
    () => new Set(lists.value.map((list) => list.type).filter(Boolean)),
  );

  /**
   * Типы для списка: занятые другими списками умения не предлагаются.
   * @param list - список
   */
  function getTypeItems(
    list: ClassTraitOptionList,
  ): ReadonlyArray<{ label: string; value: string }> {
    return typeItems.filter(
      (item) => item.value === list.type || !usedTypes.value.has(item.value),
    );
  }

  /** Последний список заполнен — можно добавить следующий. */
  const canAddList = computed(() => {
    const last = lists.value.at(-1);

    return Boolean(last && (last.type || last.name || last.options.length));
  });

  /**
   * Меняет список; правка пустого списка-заглушки делает его настоящим.
   * @param index - номер списка
   * @param patch - изменённые поля
   */
  function patchList(
    index: number,
    patch: Partial<ClassTraitOptionList>,
  ): void {
    const current = shownLists.value;

    lists.value = current.map((list, position) =>
      position === index ? { ...list, ...patch } : list,
    );
  }

  /**
   * Убирает список.
   * @param index - номер списка
   */
  function removeList(index: number): void {
    lists.value = lists.value.filter((_, position) => position !== index);
  }

  function addList(): void {
    lists.value = [...lists.value, createClassTraitOptionList()];
  }

  /**
   * Имя поля списка для ошибок проверки.
   * @param index - номер списка
   */
  function getListFieldName(index: number): string {
    return `${fieldName}.optionLists.${index}`;
  }
</script>

<template>
  <div class="flex flex-col gap-3">
    <ClassTraitOptionsEditor
      v-for="(list, listIndex) in shownLists"
      :key="listIndex"
      :type="list.type"
      :name="list.name"
      :options="list.options"
      :choice="list.choice"
      :trait-level="traitLevel"
      :field-name="getListFieldName(listIndex)"
      :type-items="getTypeItems(list)"
      :has-hide-in-subclasses="hasHideInSubclasses"
      :is-removable="lists.length > 0"
      @update:type="patchList(listIndex, { type: $event })"
      @update:name="patchList(listIndex, { name: $event })"
      @update:options="patchList(listIndex, { options: $event })"
      @update:choice="patchList(listIndex, { choice: $event })"
      @remove="removeList(listIndex)"
    />

    <div
      v-if="canAddList"
      class="flex items-center gap-2"
    >
      <UButton
        :label="CLASS_OPTIONS_TEXT.addList"
        :icon="CLASS_LIST_ICON.add"
        color="neutral"
        variant="ghost"
        size="xs"
        @click.left.exact.prevent="addList"
      />

      <UTooltip :text="CLASS_OPTIONS_TEXT.addListHint">
        <UIcon
          name="tabler:info-circle"
          class="size-4 shrink-0 text-muted"
        />
      </UTooltip>
    </div>
  </div>
</template>
