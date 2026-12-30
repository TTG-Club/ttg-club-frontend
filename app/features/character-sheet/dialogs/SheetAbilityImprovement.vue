<script setup lang="ts">
  import type {
    AbilityImprovementMode,
    AbilityKey,
    CatalogOption,
    SheetDocument,
  } from '../model';

  import {
    ABILITY_IMPROVEMENT_KEY,
    ABILITY_IMPROVEMENT_LABELS,
    ABILITY_IMPROVEMENT_LIMIT,
    ABILITY_IMPROVEMENT_MODES,
    ABILITY_KEYS,
    ABILITY_LABELS,
    FEAT_SEARCH,
    findSource,
    getImprovementBase,
    LEVEL_UP_TEXT,
    setSourceAnswers,
    WIZARD_SECTION_CLASS,
  } from '../model';
  import SheetCatalogPicker from './SheetCatalogPicker.vue';
  import SheetSourceChoices from './SheetSourceChoices.vue';

  /**
   * «Увеличение характеристик», как в core-app: два очка по плиткам
   * характеристик или черта вместо них. Работает на черновике мастера.
   */
  const {
    document,
    sourceId,
    isLoading = false,
  } = defineProps<{
    document: SheetDocument;
    /** Источник увеличения или взятой вместо него черты. */
    sourceId: string;
    /** Загружается выбранная черта. */
    isLoading?: boolean;
  }>();

  const emit = defineEmits<{
    change: [document: SheetDocument];
    feat: [url: string];
    /** Черта не нужна — вернуть увеличение характеристик. */
    reset: [];
  }>();

  const isFeatRequested = ref(false);
  const isPickerOpen = ref(false);

  const source = computed(() => findSource(document, sourceId));

  const hasFeat = computed(() => source.value?.kind === 'feat');

  const isFeatMode = computed(() => hasFeat.value || isFeatRequested.value);

  const badge = computed(
    () => `${source.value?.level ?? ''} ${LEVEL_UP_TEXT.levelWord}`,
  );

  const modes = computed(() =>
    ABILITY_IMPROVEMENT_MODES.map((mode) => {
      const isActive = (mode === 'feat') === isFeatMode.value;

      return {
        mode,
        label: ABILITY_IMPROVEMENT_LABELS[mode],
        color: isActive ? ('primary' as const) : ('neutral' as const),
        variant: isActive ? ('solid' as const) : ('outline' as const),
      };
    }),
  );

  const answers = computed(
    () => source.value?.choiceAnswers[ABILITY_IMPROVEMENT_KEY] ?? [],
  );

  const base = computed(() => getImprovementBase(document, sourceId));

  const remaining = computed(() =>
    Math.max(0, base.value.points - answers.value.length),
  );

  const remainingClass = computed(() =>
    remaining.value ? 'text-warning' : 'text-success',
  );

  const tiles = computed(() =>
    ABILITY_KEYS.map((key) => {
      const score = base.value.scores[key];
      const bonus = answers.value.filter((answer) => answer === key).length;
      const { name } = ABILITY_LABELS[key];

      return {
        key,
        name,
        score,
        bonus,
        next: score + bonus,
        canIncrease:
          remaining.value > 0 && score + bonus < ABILITY_IMPROVEMENT_LIMIT,
        increaseLabel: `${ABILITY_IMPROVEMENT_LABELS.increase}: ${name}`,
        decreaseLabel: `${ABILITY_IMPROVEMENT_LABELS.decrease}: ${name}`,
      };
    }),
  );

  const pickLabel = computed(() =>
    hasFeat.value
      ? ABILITY_IMPROVEMENT_LABELS.featChange
      : ABILITY_IMPROVEMENT_LABELS.featChoose,
  );

  /**
   * Записывает прибавки.
   * @param values - характеристики, по одной на очко
   */
  function setAnswers(values: ReadonlyArray<string>): void {
    emit(
      'change',
      setSourceAnswers(document, sourceId, ABILITY_IMPROVEMENT_KEY, values),
    );
  }

  /**
   * Добавляет очко характеристике.
   * @param key - характеристика
   */
  function increase(key: AbilityKey): void {
    setAnswers([...answers.value, key]);
  }

  /**
   * Убирает очко у характеристики.
   * @param key - характеристика
   */
  function decrease(key: AbilityKey): void {
    const index = answers.value.lastIndexOf(key);

    setAnswers(answers.value.filter((_, position) => position !== index));
  }

  function clear(): void {
    setAnswers([]);
  }

  /**
   * Переключает между прибавками и чертой.
   * @param mode - режим
   */
  function setMode(mode: AbilityImprovementMode): void {
    isFeatRequested.value = mode === 'feat';

    if (mode === 'abilities' && hasFeat.value) {
      emit('reset');
    }
  }

  function openPicker(): void {
    isPickerOpen.value = true;
  }

  /**
   * Берёт черту вместо прибавок.
   * @param option - черта справочника
   */
  function pickFeat(option: CatalogOption): void {
    emit('feat', option.url);
  }

  /**
   * Черновик после ответа на выбор черты.
   * @param next - новый черновик
   */
  function forward(next: SheetDocument): void {
    emit('change', next);
  }
</script>

<template>
  <section :class="WIZARD_SECTION_CLASS">
    <div class="flex items-center justify-between gap-2">
      <h4 class="text-sm font-bold text-highlighted">
        {{ LEVEL_UP_TEXT.abilityImprovement }}
      </h4>

      <UBadge
        :label="badge"
        color="neutral"
        variant="subtle"
        class="shrink-0"
      />
    </div>

    <div class="flex flex-wrap gap-2">
      <UButton
        v-for="entry in modes"
        :key="entry.mode"
        :label="entry.label"
        :color="entry.color"
        :variant="entry.variant"
        size="sm"
        @click.left.exact.prevent="setMode(entry.mode)"
      />
    </div>

    <template v-if="!isFeatMode">
      <div class="flex flex-wrap items-center justify-between gap-x-2">
        <span class="text-xs text-muted">
          {{ ABILITY_IMPROVEMENT_LABELS.hint }}
        </span>

        <div class="flex items-center gap-2">
          <span
            class="text-sm font-bold"
            :class="remainingClass"
          >
            {{ ABILITY_IMPROVEMENT_LABELS.pointsLeft }}: {{ remaining }}
          </span>

          <UTooltip
            v-if="answers.length"
            :text="ABILITY_IMPROVEMENT_LABELS.reset"
          >
            <UButton
              icon="tabler:refresh"
              :aria-label="ABILITY_IMPROVEMENT_LABELS.reset"
              color="neutral"
              variant="ghost"
              size="xs"
              square
              @click.left.exact.prevent="clear"
            />
          </UTooltip>
        </div>
      </div>

      <span
        v-if="!base.points"
        class="text-xs text-warning"
      >
        {{ ABILITY_IMPROVEMENT_LABELS.maxed }}
      </span>

      <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div
          v-for="tile in tiles"
          :key="tile.key"
          class="flex items-center justify-between gap-2 rounded-md border border-default/50 bg-default px-2.5 py-1.5"
        >
          <div class="flex min-w-0 items-baseline gap-1.5">
            <span class="truncate text-sm font-medium text-toned">
              {{ tile.name }}
            </span>

            <span class="text-base font-bold text-highlighted">
              {{ tile.score }}
            </span>

            <template v-if="tile.bonus">
              <span class="text-sm text-dimmed">→</span>

              <span class="text-base font-bold text-success">
                {{ tile.next }}
              </span>
            </template>
          </div>

          <div class="flex shrink-0 items-center gap-1">
            <UButton
              icon="tabler:minus"
              :aria-label="tile.decreaseLabel"
              color="neutral"
              variant="soft"
              size="xs"
              square
              :disabled="!tile.bonus"
              @click.left.exact.prevent="decrease(tile.key)"
            />

            <span class="w-4 text-center text-xs font-bold text-highlighted">
              {{ tile.bonus }}
            </span>

            <UButton
              icon="tabler:plus"
              :aria-label="tile.increaseLabel"
              color="neutral"
              variant="soft"
              size="xs"
              square
              :disabled="!tile.canIncrease"
              @click.left.exact.prevent="increase(tile.key)"
            />
          </div>
        </div>
      </div>
    </template>

    <template v-else>
      <span class="text-xs text-dimmed">
        {{ ABILITY_IMPROVEMENT_LABELS.featHint }}
      </span>

      <div class="flex flex-wrap items-center gap-2">
        <span
          v-if="hasFeat && source"
          class="text-sm font-semibold text-highlighted"
        >
          {{ source.name }}
        </span>

        <UButton
          :label="pickLabel"
          icon="tabler:list-check"
          color="neutral"
          variant="subtle"
          size="sm"
          :loading="isLoading"
          @click.left.exact.prevent="openPicker"
        />
      </div>

      <SheetSourceChoices
        v-if="hasFeat"
        :document="document"
        :source-id="sourceId"
        @change="forward"
      />
    </template>

    <SheetCatalogPicker
      v-model:open="isPickerOpen"
      :title="ABILITY_IMPROVEMENT_LABELS.featPick"
      :source="FEAT_SEARCH"
      @pick="pickFeat"
    />
  </section>
</template>
