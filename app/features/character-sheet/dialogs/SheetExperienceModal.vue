<script setup lang="ts">
  import type { LevelUpTarget } from '../composables';
  import type { SheetDocument } from '../model';

  import { uniq } from 'es-toolkit';

  import { useCharacterSheet, useLevelUpWizard } from '../composables';
  import {
    CHARACTER_LEVEL,
    EXPERIENCE_TEXT,
    getCharacterLevel,
    getLevelByExperience,
    getLevelUpRailItems,
    getLevelUpViews,
    LEVEL_UP_TEXT,
    lowerClassLevels,
    WIZARD_SECTION_CLASS,
    WIZARD_SECTION_TITLE_CLASS,
  } from '../model';
  import SheetLevelUpRail from './SheetLevelUpRail.vue';
  import SheetLevelUpStepBody from './SheetLevelUpStepBody.vue';

  /**
   * «Опыт и уровень», как в core-app: слева рельса шагов, справа — уровни
   * классов и опыт, а за ними по шагу на каждый взятый уровень. Лист
   * меняется только кнопкой «Применить». Опыт правится и на запертом листе,
   * уровни — на отпертом.
   */
  const isOpen = defineModel<boolean>('open', { default: false });

  const emit = defineEmits<{
    /** У персонажа нет класса — открыть выбор класса. */
    'pick-class': [];
  }>();

  const { document, update, ensureEditable } = useCharacterSheet();
  const wizard = useLevelUpWizard();
  const { isLoading, steps } = wizard;

  /** Черновик уровней по идентификатору класса. */
  const levels = ref<Record<string, number>>({});
  const experience = ref(0);
  const additional = ref(0);
  const isSkipped = ref(false);
  const hasError = ref(false);
  /** Открытый экран: 0 — «Уровень и опыт», дальше экраны мастера. */
  const viewIndex = ref(0);

  const rows = computed(() => {
    const total = document.value.classes.reduce(
      (sum, sheetClass) => sum + getDraftLevel(sheetClass.id, sheetClass.level),
      0,
    );

    return document.value.classes.map((sheetClass) => {
      const level = getDraftLevel(sheetClass.id, sheetClass.level);

      const name = sheetClass.archetypeName
        ? `${sheetClass.name} (${sheetClass.archetypeName})`
        : sheetClass.name;

      return {
        id: sheetClass.id,
        className: sheetClass.name,
        name,
        from: sheetClass.level,
        level,
        max: CHARACTER_LEVEL.max - total + level,
        summary:
          level === sheetClass.level
            ? `${name} ${level}`
            : `${name} ${sheetClass.level} → ${level}`,
      };
    });
  });

  /**
   * Уровень класса в черновике.
   * @param id - класс листа
   * @param fallback - уровень класса на листе
   */
  function getDraftLevel(id: string, fallback: number): number {
    return levels.value[id] ?? fallback;
  }

  const totalLevel = computed(() =>
    rows.value.reduce((sum, row) => sum + row.level, 0),
  );

  const totalExperience = computed(() =>
    Math.max(0, experience.value + additional.value),
  );

  const raised = computed(() =>
    rows.value.filter((row) => row.level > row.from),
  );

  const isRaising = computed(() => raised.value.length > 0);

  const isLowering = computed(() =>
    rows.value.some((row) => row.level < row.from),
  );

  /** Лист без снятых уровней: повышение считается от него. */
  const lowered = computed(() =>
    lowerClassLevels(document.value, levels.value),
  );

  const removedFeatures = computed(() => {
    const kept = new Set(lowered.value.sources.map((source) => source.id));

    const names = document.value.sources
      .filter((source) => !source.parentId && !kept.has(source.id))
      .map((source) => source.name);

    // Умение и само увеличение характеристик на листе — два источника с
    // одним названием
    return uniq(names).join(', ');
  });

  const hitPointsLabel = computed(
    () => `${document.value.health.max} → ${lowered.value.health.max}`,
  );

  const readyLevel = computed(() =>
    getLevelByExperience(totalExperience.value),
  );

  const isReady = computed(
    () => rows.value.length > 0 && readyLevel.value > totalLevel.value,
  );

  const readyDescription = computed(
    () => `${EXPERIENCE_TEXT.readyDescription} ${readyLevel.value}.`,
  );

  const skipHint = computed(() =>
    isRaising.value ? EXPERIENCE_TEXT.skipHint : EXPERIENCE_TEXT.skipIdleHint,
  );

  const title = computed(() =>
    isRaising.value ? LEVEL_UP_TEXT.title : EXPERIENCE_TEXT.title,
  );

  const description = computed(
    () =>
      rows.value.map((row) => row.summary).join(', ')
      || `${EXPERIENCE_TEXT.level} ${getCharacterLevel(document.value.classes)}`,
  );

  const views = computed(() => getLevelUpViews(steps.value));

  const currentView = computed(() => views.value[viewIndex.value - 1] ?? null);

  const viewKey = computed(
    () => `${currentView.value?.stepIndex}:${currentView.value?.kind}`,
  );

  /** Подписи взятых уровней, пока шаги ещё не собраны. */
  const upcoming = computed(() =>
    raised.value.flatMap((row) =>
      Array.from(
        { length: row.level - row.from },
        (_, index) =>
          `${row.className} · ${row.from + index + 1} ${LEVEL_UP_TEXT.levelWord}`,
      ),
    ),
  );

  const railItems = computed(() =>
    getLevelUpRailItems(views.value, upcoming.value, viewIndex.value),
  );

  const hasPending = computed(() =>
    views.value.slice(0, viewIndex.value).some((view) => view.pending > 0),
  );

  const isNextVisible = computed(
    () =>
      isRaising.value
      && !isSkipped.value
      && (!viewIndex.value || viewIndex.value < views.value.length),
  );

  const nextLabel = computed(() =>
    hasError.value ? EXPERIENCE_TEXT.retry : LEVEL_UP_TEXT.next,
  );

  const content = useTemplateRef<HTMLElement>('content');

  /** Собранные шаги к новым уровням не относятся. */
  function resetSteps(): void {
    wizard.close();
    viewIndex.value = 0;
    hasError.value = false;
  }

  /**
   * Уровень класса в черновике.
   * @param id - класс листа
   * @param level - новый уровень
   */
  function setLevel(id: string, level: number | null): void {
    levels.value = {
      ...levels.value,
      [id]: level ?? CHARACTER_LEVEL.min,
    };

    resetSteps();
  }

  /**
   * Опыт на листе.
   * @param value - очки опыта
   */
  function setExperience(value: number | null): void {
    experience.value = Math.trunc(value ?? 0);
  }

  /**
   * Добавляемый опыт; отрицательный — отнимается.
   * @param value - очки опыта
   */
  function setAdditional(value: number | null): void {
    additional.value = Math.trunc(value ?? 0);
  }

  /** Собирает шаги взятых уровней. */
  async function prepare(): Promise<boolean> {
    const targets: Array<LevelUpTarget> = raised.value.map((row) => ({
      classId: row.id,
      level: row.level,
    }));

    const isPrepared = await wizard.prepareLevels(lowered.value, targets);

    hasError.value = !isPrepared;

    return isPrepared;
  }

  /**
   * Открывает экран мастера.
   * @param index - номер экрана
   */
  async function showView(index: number): Promise<void> {
    const view = views.value[index - 1];

    if (index && (!view || !(await wizard.goToStep(view.stepIndex)))) {
      return;
    }

    viewIndex.value = index;
    content.value?.scrollTo({ top: 0 });
  }

  async function goNext(): Promise<void> {
    if (!viewIndex.value && !steps.value.length) {
      if (!ensureEditable() || !(await prepare())) {
        return;
      }
    }

    await showView(viewIndex.value + 1);
  }

  function goBack(): void {
    void showView(viewIndex.value - 1);
  }

  /**
   * Лист с опытом из окна.
   * @param result - лист с новыми уровнями
   */
  function withExperience(result: SheetDocument): SheetDocument {
    return { ...result, experience: totalExperience.value };
  }

  async function apply(): Promise<void> {
    if ((isRaising.value || isLowering.value) && !ensureEditable()) {
      return;
    }

    if (isRaising.value) {
      if (isSkipped.value && !(await prepare())) {
        return;
      }

      wizard.apply(withExperience);
    } else {
      update((current) =>
        withExperience(lowerClassLevels(current, levels.value)),
      );
    }

    close();
  }

  function pickClass(): void {
    if (ensureEditable()) {
      close();
      emit('pick-class');
    }
  }

  function close(): void {
    isOpen.value = false;
  }

  watch(isOpen, (open) => {
    resetSteps();

    if (open) {
      levels.value = {};
      experience.value = document.value.experience;
      additional.value = 0;
      isSkipped.value = false;
    }
  });

  watch(isSkipped, resetSteps);
</script>

<template>
  <UModal
    v-model:open="isOpen"
    :title="title"
    :description="description"
    :ui="{ content: 'sm:max-w-5xl' }"
  >
    <template #body>
      <div class="flex flex-col gap-4 md:max-h-[70dvh] md:flex-row md:gap-6">
        <SheetLevelUpRail
          v-if="rows.length"
          :items="railItems"
          :model-value="viewIndex"
          class="shrink-0 md:w-60 md:overflow-y-auto md:pr-1"
          @update:model-value="showView"
        />

        <div
          ref="content"
          class="flex min-w-0 grow flex-col gap-3 md:min-h-96 md:overflow-y-auto md:pr-1"
        >
          <template v-if="!currentView">
            <section :class="WIZARD_SECTION_CLASS">
              <h4 :class="WIZARD_SECTION_TITLE_CLASS">
                {{ EXPERIENCE_TEXT.classes }}
              </h4>

              <template v-if="rows.length">
                <div
                  v-for="row in rows"
                  :key="row.id"
                  class="flex items-center justify-between gap-4"
                >
                  <span class="min-w-0 truncate text-sm text-toned">
                    {{ row.name }}
                  </span>

                  <UInputNumber
                    :model-value="row.level"
                    :min="CHARACTER_LEVEL.min"
                    :max="row.max"
                    :disabled="isLoading"
                    :aria-label="row.name"
                    class="w-40 shrink-0"
                    @update:model-value="setLevel(row.id, $event)"
                  />
                </div>

                <div class="flex items-center justify-between text-sm">
                  <span class="text-muted">
                    {{ EXPERIENCE_TEXT.totalLevel }}
                  </span>

                  <span class="font-bold text-highlighted">
                    {{ totalLevel }}
                  </span>
                </div>

                <span class="text-xs text-dimmed">
                  {{ EXPERIENCE_TEXT.classesHint }}
                </span>
              </template>

              <template v-else>
                <span class="text-sm text-muted">
                  {{ EXPERIENCE_TEXT.noClasses }}
                </span>

                <UButton
                  :label="EXPERIENCE_TEXT.pickClass"
                  icon="tabler:plus"
                  color="primary"
                  variant="subtle"
                  class="self-start"
                  @click.left.exact.prevent="pickClass"
                />
              </template>
            </section>

            <section :class="WIZARD_SECTION_CLASS">
              <h4 :class="WIZARD_SECTION_TITLE_CLASS">
                {{ EXPERIENCE_TEXT.experience }}
              </h4>

              <div class="flex items-center justify-between gap-4">
                <span class="text-sm text-toned">
                  {{ EXPERIENCE_TEXT.current }}
                </span>

                <UInputNumber
                  :model-value="experience"
                  :min="0"
                  :aria-label="EXPERIENCE_TEXT.current"
                  class="w-40 shrink-0"
                  @update:model-value="setExperience"
                />
              </div>

              <div class="flex items-center justify-between gap-4">
                <span class="text-sm text-toned">
                  {{ EXPERIENCE_TEXT.additional }}
                </span>

                <UInputNumber
                  :model-value="additional"
                  :aria-label="EXPERIENCE_TEXT.additional"
                  class="w-40 shrink-0"
                  @update:model-value="setAdditional"
                />
              </div>

              <div class="flex items-center justify-between text-sm">
                <span class="text-muted">{{ EXPERIENCE_TEXT.total }}</span>

                <span class="font-bold text-highlighted">
                  {{ totalExperience }}
                </span>
              </div>
            </section>

            <UAlert
              v-if="isReady"
              icon="tabler:arrow-big-up-lines"
              color="primary"
              variant="subtle"
              class="shrink-0"
              :title="EXPERIENCE_TEXT.readyTitle"
              :description="readyDescription"
            />

            <section
              v-if="rows.length"
              :class="WIZARD_SECTION_CLASS"
            >
              <UCheckbox
                v-model="isSkipped"
                :disabled="!isRaising"
                :label="EXPERIENCE_TEXT.skip"
              />

              <span class="text-xs text-dimmed">{{ skipHint }}</span>
            </section>

            <span
              v-if="hasError"
              class="text-xs text-error"
            >
              {{ LEVEL_UP_TEXT.loadFailed }}
            </span>

            <section
              v-if="isLowering"
              :class="WIZARD_SECTION_CLASS"
            >
              <h4 :class="WIZARD_SECTION_TITLE_CLASS">
                {{ EXPERIENCE_TEXT.levelDownTitle }}
              </h4>

              <div class="flex items-center justify-between text-sm">
                <span class="text-muted">
                  {{ LEVEL_UP_TEXT.hitPointsMax }}
                </span>

                <span class="font-bold text-highlighted">
                  {{ hitPointsLabel }}
                </span>
              </div>

              <span class="text-xs text-dimmed">
                {{ EXPERIENCE_TEXT.levelDownHint }}
              </span>

              <template v-if="removedFeatures">
                <span :class="WIZARD_SECTION_TITLE_CLASS">
                  {{ EXPERIENCE_TEXT.levelDownFeatures }}
                </span>

                <span class="text-sm text-toned">{{ removedFeatures }}</span>
              </template>
            </section>
          </template>

          <SheetLevelUpStepBody
            v-else-if="currentView.kind === 'improvement'"
            :key="viewKey"
            :parts="['improvement']"
          />

          <SheetLevelUpStepBody
            v-else
            :key="viewKey"
            :parts="['hitPoints', 'subclass', 'features', 'spells']"
          />
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full flex-wrap items-center justify-between gap-2">
        <UButton
          v-if="viewIndex"
          :label="LEVEL_UP_TEXT.back"
          icon="tabler:arrow-left"
          color="neutral"
          variant="ghost"
          :disabled="isLoading"
          @click.left.exact.prevent="goBack"
        />

        <span
          v-if="hasPending"
          class="text-xs text-dimmed"
        >
          {{ LEVEL_UP_TEXT.pendingChoices }}
        </span>

        <div class="ml-auto flex gap-2">
          <UButton
            :label="LEVEL_UP_TEXT.cancel"
            color="neutral"
            variant="ghost"
            @click.left.exact.prevent="close"
          />

          <UButton
            v-if="isNextVisible"
            :label="nextLabel"
            icon="tabler:arrow-right"
            :loading="isLoading"
            @click.left.exact.prevent="goNext"
          />

          <UButton
            v-else
            :label="LEVEL_UP_TEXT.apply"
            :loading="isLoading"
            @click.left.exact.prevent="apply"
          />
        </div>
      </div>
    </template>
  </UModal>
</template>
