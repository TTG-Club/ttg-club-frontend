<script setup lang="ts">
  import type { SpellLinkOptions, SpellLinks } from '../model';

  import { WorkshopPickerField } from '../form';
  import {
    getSpellPickerEntries,
    mergeSubclassLinks,
    SPELL_LINKS_TEXT,
    SPELL_SUBCLASS_MAX_LEVEL,
    SPELL_SUBCLASS_SPELL_LEVEL_TYPE,
    WORKSHOP_ICON,
  } from '../model';

  /**
   * Кому доступно заклинание: списки заклинаний классов, таблицы заклинаний
   * подклассов (с уровнем) и расы. Выбор — окном с поиском и фильтрами, как
   * в каталоге нового сайта. Пока списки не загружены, поля закрыты.
   */
  const { options, spellLevel, isLoading, isDisabled } = defineProps<{
    options: SpellLinkOptions;
    /** Круг заклинания: от него уровень нового подкласса. */
    spellLevel: number;
    isLoading: boolean;
    isDisabled: boolean;
  }>();

  const links = defineModel<SpellLinks>({ required: true });

  /** Строка подкласса в списке: подпись и единица уровня. */
  interface SubclassRowView {
    key: string;
    label: string;
    levelUnit: string;
  }

  const pickerEntries = computed(() => getSpellPickerEntries(options));

  const subclassesById = computed(
    () =>
      new Map(options.subclasses.map((subclass) => [subclass.id, subclass])),
  );

  const subclassRows = computed<Array<SubclassRowView>>(() =>
    links.value.subclasses.map((link, index) => {
      const subclass = subclassesById.value.get(link.archetypeId);

      return {
        key: `${link.archetypeId}-${index}`,
        label: subclass
          ? `${subclass.className}: ${subclass.name}`
          : `#${link.archetypeId}`,
        levelUnit:
          subclass?.spellLevelType === SPELL_SUBCLASS_SPELL_LEVEL_TYPE
            ? SPELL_LINKS_TEXT.spellLevel
            : SPELL_LINKS_TEXT.classLevel,
      };
    }),
  );

  /** Подклассы в окне выбора — по одному на архетип. */
  const subclassIds = computed({
    get: () => [
      ...new Set(links.value.subclasses.map((link) => link.archetypeId)),
    ],
    set: (archetypeIds: Array<number>) => {
      links.value.subclasses = mergeSubclassLinks(
        links.value.subclasses,
        archetypeIds,
        spellLevel,
        options.subclasses,
      );
    },
  });

  /**
   * Меняет уровень подкласса.
   * @param index - номер строки
   * @param level - новый уровень; пустое поле его не меняет
   */
  function updateSubclassLevel(index: number, level: number | null): void {
    const link = links.value.subclasses[index];

    if (link && level !== null) {
      link.level = level;
    }
  }

  /**
   * Убирает подкласс.
   * @param index - номер строки
   */
  function removeSubclass(index: number): void {
    links.value.subclasses.splice(index, 1);
  }
</script>

<template>
  <div class="flex flex-col gap-3 rounded-lg border border-default p-3">
    <span class="text-sm font-semibold text-highlighted">
      {{ SPELL_LINKS_TEXT.title }}
    </span>

    <UFormField :label="SPELL_LINKS_TEXT.classes">
      <WorkshopPickerField
        v-model="links.classIds"
        :title="SPELL_LINKS_TEXT.classes"
        :entries="pickerEntries.classes"
        :is-loading="isLoading"
        :is-disabled="isDisabled"
      />
    </UFormField>

    <UFormField
      :label="SPELL_LINKS_TEXT.subclasses"
      :help="SPELL_LINKS_TEXT.subclassesHelp"
    >
      <div class="flex flex-col gap-2">
        <WorkshopPickerField
          v-model="subclassIds"
          :title="SPELL_LINKS_TEXT.subclasses"
          :entries="pickerEntries.subclasses"
          :group-label="SPELL_LINKS_TEXT.subclassGroup"
          :is-loading="isLoading"
          :is-disabled="isDisabled"
          is-chips-hidden
        />

        <div
          v-for="(row, index) in subclassRows"
          :key="row.key"
          class="flex items-center gap-2"
        >
          <span class="min-w-0 grow truncate text-sm">{{ row.label }}</span>

          <UInputNumber
            :model-value="links.subclasses[index]?.level"
            :min="1"
            :max="SPELL_SUBCLASS_MAX_LEVEL"
            :disabled="isDisabled"
            class="w-24 shrink-0"
            @update:model-value="updateSubclassLevel(index, $event)"
          />

          <span class="w-28 shrink-0 text-xs text-muted">
            {{ row.levelUnit }}
          </span>

          <UButton
            :icon="WORKSHOP_ICON.remove"
            :aria-label="SPELL_LINKS_TEXT.removeSubclass"
            :disabled="isDisabled"
            color="error"
            variant="ghost"
            @click.left.exact.prevent="removeSubclass(index)"
          />
        </div>
      </div>
    </UFormField>

    <UFormField :label="SPELL_LINKS_TEXT.races">
      <WorkshopPickerField
        v-model="links.raceIds"
        :title="SPELL_LINKS_TEXT.races"
        :entries="pickerEntries.races"
        :group-label="SPELL_LINKS_TEXT.raceGroup"
        :is-loading="isLoading"
        :is-disabled="isDisabled"
      />
    </UFormField>
  </div>
</template>
