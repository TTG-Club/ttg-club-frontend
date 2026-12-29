<script setup lang="ts">
  import type { TabsItem } from '@nuxt/ui';

  import type {
    CatalogOption,
    CustomClassPayload,
    SheetClass,
    WIZARD_STEPS,
  } from '../model';

  import {
    useCharacterSheet,
    useLevelUpWizard,
    useSheetClassData,
    useStartingEquipment,
  } from '../composables';
  import {
    addSources,
    applyCustomClass,
    CATALOG_TREE_TEXT,
    CHARACTER_LEVEL,
    CLASS_TREE,
    CLASSES_MODAL_TEXT,
    findSource,
    getCharacterLevel,
    getClassStartingEquipment,
    getMissingClassFeatureSources,
    getMulticlassWarning,
    LEVEL_UP_TEXT,
    removeClass,
    replaceWithCustomClass,
    SHEET_ICON,
    STARTING_EQUIPMENT_TEXT,
    WIZARD_TEXT,
  } from '../model';
  import SheetCustomClassModal from './SheetCustomClassModal.vue';
  import SheetLevelUpStepBody from './SheetLevelUpStepBody.vue';
  import SheetSourcesReview from './SheetSourcesReview.vue';
  import SheetSourceWizardModal from './SheetSourceWizardModal.vue';
  import SheetStartingEquipment from './SheetStartingEquipment.vue';

  type ReviewTab = 'overview' | 'features' | 'improvement' | 'equipment';

  /**
   * «Классы персонажа», как в core-app: класс, его уровень, замена основного
   * и удаление с подтверждением в строке. Уровни поднимают в окне «Опыт и
   * уровень». Класс выбирают мастером: класс или подкласс с описанием, затем
   * итог по вкладкам — хиты, владения и выборы, умения, снаряжение. Замена
   * ставит новый класс на место основного на том же уровне. Листам до
   * механики можно подтянуть умения класса из справочника.
   */
  const isOpen = defineModel<boolean>('open', { default: false });

  const { document, update } = useCharacterSheet();
  const { getMechanics } = useSheetClassData();
  const wizard = useLevelUpWizard();

  const isPickerOpen = ref(false);
  const isCustomOpen = ref(false);
  const wizardStep = ref<(typeof WIZARD_STEPS)[number]>('pick');
  const reviewTab = ref<ReviewTab>('overview');
  /** Основной класс, на место которого выбирают другой. */
  const replacedId = ref<string | null>(null);
  /** Класс, удаление которого просят подтвердить. */
  const removingId = ref<string | null>(null);

  // Стартовое снаряжение дают только первому классу персонажа
  const equipment = useStartingEquipment();
  const isPreparing = ref(false);
  /** Подкласс выбран в списке, но класс выбирает его позже первого уровня. */
  const isSubclassDeferred = ref(false);

  const newStep = computed(() =>
    wizardStep.value === 'review' ? wizard.currentStep.value : null,
  );

  const reviewTabs = computed<Array<TabsItem & { value: ReviewTab }>>(() => [
    { value: 'overview', label: WIZARD_TEXT.classTabs.overview },
    { value: 'features', label: WIZARD_TEXT.classTabs.features },
    ...(newStep.value?.improvementSourceIds.length
      ? [
          {
            value: 'improvement' as const,
            label: WIZARD_TEXT.classTabs.improvement,
          },
        ]
      : []),
    ...(equipment.hasEquipment.value
      ? [
          {
            value: 'equipment' as const,
            label: STARTING_EQUIPMENT_TEXT.tab,
          },
        ]
      : []),
  ]);

  const reviewTitle = computed(() => {
    const step = newStep.value;

    if (!step) {
      return '';
    }

    return step.subclass
      ? `${step.className} (${step.subclass.name})`
      : step.className;
  });

  /** Источник самого класса: его владения и выборы — во вкладке «Основное». */
  const classSourceIds = computed(() => {
    const step = newStep.value;

    if (!step) {
      return [];
    }

    return step.sourceIds.filter(
      (id) => findSource(step.after, id)?.kind === 'class',
    );
  });

  const subclassDeferredText = computed(() =>
    WIZARD_TEXT.subclassLater.replace(
      '{level}',
      String(wizard.subclassLevel.value ?? ''),
    ),
  );

  const nextTab = computed(() => {
    const index = reviewTabs.value.findIndex(
      (tab) => tab.value === reviewTab.value,
    );

    return reviewTabs.value[index + 1]?.value ?? null;
  });

  const totalLevel = computed(() => getCharacterLevel(document.value.classes));

  const isLevelLimit = computed(
    () =>
      document.value.classes.length > 0
      && totalLevel.value >= CHARACTER_LEVEL.max,
  );

  const hint = computed(() =>
    isLevelLimit.value
      ? CLASSES_MODAL_TEXT.levelLimit
      : CLASSES_MODAL_TEXT.hint,
  );

  const addLabel = computed(() =>
    document.value.classes.length
      ? CLASSES_MODAL_TEXT.add
      : CLASSES_MODAL_TEXT.choose,
  );

  const pickerTitle = computed(() =>
    replacedId.value
      ? CLASSES_MODAL_TEXT.editTitle
      : CATALOG_TREE_TEXT.classTitle,
  );

  const pickerHint = computed(() => {
    if (replacedId.value) {
      return CLASSES_MODAL_TEXT.editHint;
    }

    return document.value.classes.length
      ? CATALOG_TREE_TEXT.multiclassHint
      : CATALOG_TREE_TEXT.classHint;
  });

  const takenClassUrls = computed(() =>
    document.value.classes.flatMap((sheetClass) =>
      sheetClass.url && sheetClass.id !== replacedId.value
        ? [sheetClass.url]
        : [],
    ),
  );

  const rows = computed(() =>
    document.value.classes.map((sheetClass, index) => {
      const detail =
        getMechanics(sheetClass.archetypeUrl) ?? getMechanics(sheetClass.url);

      return {
        sheetClass,
        title: sheetClass.archetypeName
          ? `${sheetClass.name} (${sheetClass.archetypeName})`
          : sheetClass.name,
        isPrimary: index === 0,
        isRemoving: removingId.value === sheetClass.id,
        missing: getMissingClassFeatureSources(
          document.value,
          sheetClass,
          detail,
        ),
        syncActions: [
          {
            label: LEVEL_UP_TEXT.syncFeatures,
            onClick: () => syncFeatures(sheetClass),
          },
        ],
        levelLabel: `${sheetClass.level} ${CLASSES_MODAL_TEXT.level}`,
        needsSync:
          Boolean(detail)
          && !document.value.sources.some(
            (source) => source.classId === sheetClass.id,
          ),
      };
    }),
  );

  /** Выбор ещё одного класса — или первого, если классов нет. */
  function openPicker(): void {
    replacedId.value = null;
    isPickerOpen.value = true;
  }

  /**
   * Выбор другого класса на место основного.
   * @param classId - класс листа
   */
  function openReplacement(classId: string): void {
    replacedId.value = classId;
    isPickerOpen.value = true;
  }

  function openCustom(): void {
    isCustomOpen.value = true;
  }

  /**
   * Адрес класса выбранной записи: у подкласса — его класс.
   * @param option - класс или подкласс из списка
   */
  function getClassUrl(option: CatalogOption): string {
    return option.parentUrl ?? option.url;
  }

  /**
   * Предупреждение о мультиклассировании для выбранной записи.
   * @param option - класс или подкласс из списка
   */
  function getWarning(option: CatalogOption | null): string | null {
    // Замена основного класса — не мультиклассирование, если он единственный
    return option && !(replacedId.value && document.value.classes.length === 1)
      ? getMulticlassWarning(document.value, getClassUrl(option))
      : null;
  }

  /**
   * Готовит итог мастера: первый уровень класса в черновике.
   * @param option - класс или подкласс из списка
   */
  async function prepareClass(option: CatalogOption): Promise<void> {
    isPreparing.value = true;

    try {
      const subclassUrl = option.parentUrl ? option.url : null;

      const isFirstClass =
        !document.value.classes.length || Boolean(replacedId.value);

      const isPrepared = await wizard.prepareNewClass(
        getClassUrl(option),
        subclassUrl,
        replacedId.value,
      );

      if (isPrepared) {
        const traits = wizard.getDetails(getClassUrl(option))?.detail.traits;

        equipment.reset(
          isFirstClass
            ? getClassStartingEquipment(
                traits?.startingEquipment,
                traits?.equipment,
              )
            : [],
        );

        // При замене снаряжение уже на листе: повторно — только по желанию
        equipment.isEnabled.value = !replacedId.value;

        isSubclassDeferred.value =
          Boolean(subclassUrl) && !wizard.currentStep.value?.subclass;

        reviewTab.value = 'overview';
        wizardStep.value = 'review';
      }
    } finally {
      isPreparing.value = false;
    }
  }

  /**
   * Переключает вкладку итога.
   * @param value - вкладка
   */
  function changeReviewTab(value: string | number): void {
    const tab = reviewTabs.value.find((candidate) => candidate.value === value);

    if (tab) {
      reviewTab.value = tab.value;
    }
  }

  function openNextTab(): void {
    if (nextTab.value) {
      reviewTab.value = nextTab.value;
    }
  }

  /** Переносит новый класс в лист, затем стартовое снаряжение. */
  function applyClass(): void {
    wizard.apply();
    void equipment.apply();
    isPickerOpen.value = false;
  }

  /**
   * Добавляет свой класс первым уровнем или ставит его вместо основного.
   * @param payload - класс: название, кость хитов и владения
   */
  function addCustomClass(payload: CustomClassPayload): void {
    const classId = replacedId.value;

    update((current) =>
      classId
        ? replaceWithCustomClass(current, classId, payload)
        : applyCustomClass(current, payload),
    );
  }

  /**
   * Просит подтвердить удаление класса.
   * @param classId - класс листа
   */
  function askRemove(classId: string): void {
    removingId.value = classId;
  }

  function cancelRemove(): void {
    removingId.value = null;
  }

  function confirmRemove(): void {
    const classId = removingId.value;

    if (classId) {
      update((current) => removeClass(current, classId));
    }

    removingId.value = null;
  }

  function close(): void {
    isOpen.value = false;
  }

  /**
   * Подтягивает умения класса из справочника листу до механики.
   * @param sheetClass - класс листа
   */
  function syncFeatures(sheetClass: SheetClass): void {
    const detail =
      getMechanics(sheetClass.archetypeUrl) ?? getMechanics(sheetClass.url);

    update((current) =>
      addSources(
        current,
        getMissingClassFeatureSources(current, sheetClass, detail),
      ),
    );
  }

  watch(isOpen, cancelRemove);

  // Закрытый без «Применить» мастер не оставляет черновика
  watch(isPickerOpen, (open) => {
    if (!open) {
      wizard.close();
    }
  });
</script>

<template>
  <UModal
    v-model:open="isOpen"
    :title="CLASSES_MODAL_TEXT.title"
    :ui="{ content: 'sm:max-w-lg', body: 'flex flex-col gap-4' }"
  >
    <template #body>
      <ul
        v-if="rows.length"
        class="flex flex-col gap-2"
      >
        <li
          v-for="row in rows"
          :key="row.sheetClass.id"
          class="flex flex-col gap-2 rounded-md bg-elevated/40 px-3 py-2"
        >
          <div class="flex items-center gap-3">
            <div class="flex min-w-0 grow flex-col">
              <span class="truncate text-sm font-bold text-highlighted">
                {{ row.title }}
              </span>

              <span class="text-xs text-muted">{{ row.levelLabel }}</span>
            </div>

            <UButton
              v-if="row.isPrimary"
              :label="CLASSES_MODAL_TEXT.edit"
              icon="tabler:pencil"
              color="neutral"
              variant="ghost"
              size="xs"
              @click.left.exact.prevent="openReplacement(row.sheetClass.id)"
            />

            <UTooltip :text="CLASSES_MODAL_TEXT.remove">
              <UButton
                :icon="SHEET_ICON.remove"
                :aria-label="CLASSES_MODAL_TEXT.remove"
                color="error"
                variant="ghost"
                size="xs"
                square
                :disabled="row.isRemoving"
                @click.left.exact.prevent="askRemove(row.sheetClass.id)"
              />
            </UTooltip>
          </div>

          <div
            v-if="row.isRemoving"
            class="flex flex-col gap-2 border-t border-default/50 pt-2"
          >
            <span class="text-xs text-toned">
              {{ CLASSES_MODAL_TEXT.removeDescription }}
            </span>

            <div class="flex justify-end gap-2">
              <UButton
                :label="CLASSES_MODAL_TEXT.removeCancel"
                color="neutral"
                variant="ghost"
                size="xs"
                @click.left.exact.prevent="cancelRemove"
              />

              <UButton
                :label="CLASSES_MODAL_TEXT.remove"
                :icon="SHEET_ICON.remove"
                color="error"
                size="xs"
                @click.left.exact.prevent="confirmRemove"
              />
            </div>
          </div>

          <UAlert
            v-if="row.needsSync && row.missing.length"
            color="warning"
            variant="subtle"
            :description="LEVEL_UP_TEXT.syncHint"
            :actions="row.syncActions"
          />
        </li>
      </ul>

      <span
        v-else
        class="text-sm text-dimmed"
      >
        {{ CLASSES_MODAL_TEXT.empty }}
      </span>

      <div
        v-if="rows.length"
        class="flex items-center justify-between gap-2 text-sm"
      >
        <span class="text-muted">{{ CLASSES_MODAL_TEXT.totalLevel }}</span>

        <span class="font-bold text-highlighted">{{ totalLevel }}</span>
      </div>

      <span class="text-xs text-dimmed">{{ hint }}</span>
    </template>

    <template #footer>
      <div class="flex w-full items-center justify-between gap-2">
        <UButton
          :label="addLabel"
          :icon="SHEET_ICON.add"
          color="primary"
          variant="subtle"
          :disabled="isLevelLimit"
          @click.left.exact.prevent="openPicker"
        />

        <UButton
          :label="CLASSES_MODAL_TEXT.close"
          color="neutral"
          variant="ghost"
          @click.left.exact.prevent="close"
        />
      </div>
    </template>
  </UModal>

  <SheetSourceWizardModal
    v-model:open="isPickerOpen"
    v-model:step="wizardStep"
    :title="pickerTitle"
    :source="CLASS_TREE"
    pane-type="class"
    :hint="pickerHint"
    :has-next-section="nextTab !== null"
    :custom-label="CATALOG_TREE_TEXT.customClass"
    :expand-label="CATALOG_TREE_TEXT.expandClass"
    :excluded-urls="takenClassUrls"
    :is-preparing="isPreparing"
    :review-title="reviewTitle"
    children-selectable
    @next="prepareClass"
    @custom="openCustom"
    @apply="applyClass"
    @next-section="openNextTab"
  >
    <template #note="{ selected }">
      <UAlert
        v-if="getWarning(selected)"
        color="warning"
        variant="subtle"
        icon="tabler:alert-triangle"
        class="shrink-0"
        :description="getWarning(selected) ?? ''"
      />
    </template>

    <template #review>
      <template v-if="newStep">
        <UAlert
          v-if="isSubclassDeferred"
          color="neutral"
          variant="subtle"
          icon="tabler:info-circle"
          class="shrink-0"
          :description="subclassDeferredText"
        />

        <UTabs
          :items="reviewTabs"
          :model-value="reviewTab"
          :content="false"
          variant="pill"
          :ui="{ list: 'w-full' }"
          @update:model-value="changeReviewTab"
        />

        <div
          v-if="reviewTab === 'overview'"
          class="flex flex-col gap-3"
        >
          <SheetLevelUpStepBody :parts="['hitPoints', 'subclass']" />

          <SheetSourcesReview
            :document="newStep.after"
            :source-ids="classSourceIds"
            @change="wizard.setDraft"
          />
        </div>

        <SheetStartingEquipment
          v-else-if="reviewTab === 'equipment'"
          v-model:choices="equipment.choices.value"
          v-model:picks="equipment.picks.value"
          v-model:enabled="equipment.isEnabled.value"
          :lines="equipment.lines.value"
        />

        <SheetLevelUpStepBody
          v-else-if="reviewTab === 'improvement'"
          :parts="['improvement']"
        />

        <SheetLevelUpStepBody
          v-else
          :parts="['features', 'spells']"
          is-collapsed
        />
      </template>
    </template>
  </SheetSourceWizardModal>

  <SheetCustomClassModal
    v-model:open="isCustomOpen"
    :is-primary="replacedId !== null"
    @save="addCustomClass"
  />
</template>
