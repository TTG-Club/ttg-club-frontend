import type { ClassLink } from '~character/model';

import type {
  ClassDetails,
  HitPointsGainMode,
  LevelUpFeature,
  LevelUpStep,
  SheetClass,
  SheetDocument,
  SheetSource,
} from '../model';

import { z } from 'zod';

import { CLASSES_SECTION, classLinkSchema } from '~character/model';
import { buildListRequest, SECTION_PAGE_SIZE_ALL } from '~section/model';
import { getApiErrorMessage } from '~user/model';

import {
  applyLevelUpStep,
  changeStepHitPoints,
  CHARACTER_LEVEL,
  createClassFeatureSource,
  createSheetElementId,
  createSource,
  findSource,
  getAbilityModifier,
  getClassFeatureEntries,
  getClassLevelFeatures,
  getClassSpellGrowth,
  getFirstClassMechanics,
  getGrownSourceIds,
  getHitPointGain,
  getMulticlassMechanics,
  getSheetStats,
  isAbilityImprovementFeature,
  LEVEL_UP_TEXT,
  loadClassDetails,
  loadFeatSource,
  moveClassFirst,
  parseHitDie,
  parseSavingThrows,
  removeClass,
  replaceStepImprovement,
  replayStep,
  toSkillKey,
} from '../model';
import { useCharacterSheet } from './useCharacterSheet';
import { useSheetRoll } from './useSheetRoll';

/** Повышение класса: до какого уровня его поднимают. */
export interface LevelUpTarget {
  classId: string;
  level: number;
}

/** Что известно о шаге до его сборки. */
type StepSetup = Pick<
  LevelUpStep,
  'classId' | 'classLevel' | 'isPrimary' | 'hitPointsMode' | 'roll' | 'subclass'
>;

/**
 * Сумма уровней классов без нижней границы: у листа без классов — ноль.
 * @param document - лист или черновик
 */
function getRawLevel(document: SheetDocument): number {
  return document.classes.reduce(
    (sum, sheetClass) => sum + sheetClass.level,
    0,
  );
}

/**
 * Источник класса: у первого класса — спасброски и навыки класса, у
 * следующих — владения по таблице мультиклассирования.
 * @param details - карточка класса
 * @param sheetClass - класс листа
 * @param isFirst - класс взят первым
 */
function createClassSource(
  details: ClassDetails,
  sheetClass: SheetClass,
  isFirst: boolean,
): SheetSource {
  const traits = details.detail.traits;

  const fallback = {
    savingThrows: parseSavingThrows(traits?.savingThrows),
    skills: (details.detail.availableSkillsRaw ?? []).flatMap((value) => {
      const skill = toSkillKey(value);

      return skill ? [skill] : [];
    }),
    skillCount: traits?.skillAvailableCount ?? 0,
  };

  return createSource({
    kind: 'class',
    name: sheetClass.name,
    url: sheetClass.url,
    classId: sheetClass.id,
    level: 1,
    mechanics: isFirst
      ? getFirstClassMechanics(details.mechanics.mechanics, fallback)
      : getMulticlassMechanics(
          sheetClass.url,
          details.mechanics.mechanics,
          fallback,
        ),
    activeEffects: details.mechanics.activeEffects,
  });
}

/**
 * Мастер уровней — порт `useLevelUpWizard` core-app. Каждый шаг — один
 * уровень одного класса: прирост хитов (среднее, бросок, максимум), подкласс
 * на его уровне, умения уровня с выборами, «Увеличение характеристик»
 * (характеристики или черта) и новые заклинания. Шаги собираются сразу все,
 * каждый — от черновика предыдущего; правка прежнего шага пересобирает
 * следующий, сделанные на нём выборы переносятся. «Применить» переносит
 * последний черновик в лист. Новый класс — тот же мастер из одного шага: окно
 * классов показывает его у себя.
 */
export const useLevelUpWizard = createSharedComposable(() => {
  const api = useApi();
  const toast = useToast();
  const { document, update } = useCharacterSheet();
  const { rollFormula } = useSheetRoll();

  const isLoading = ref(false);
  const classList = shallowRef<Array<ClassLink>>([]);
  const details = shallowRef<ReadonlyMap<string, ClassDetails>>(new Map());
  const newClass = shallowRef<SheetClass | null>(null);
  const steps = shallowRef<Array<LevelUpStep>>([]);

  /** Номер открытого шага. */
  const activeIndex = ref(0);

  const currentStep = computed(() => steps.value[activeIndex.value] ?? null);

  const draft = computed(() => currentStep.value?.after ?? document.value);

  const sheetClass = computed(
    () =>
      draft.value.classes.find(
        (candidate) => candidate.id === currentStep.value?.classId,
      ) ?? null,
  );

  /**
   * Карточка класса из загруженных.
   * @param url - адрес класса или архетипа
   */
  function getDetails(url: string | null | undefined): ClassDetails | null {
    return url ? (details.value.get(url) ?? null) : null;
  }

  const subclassLevel = computed(
    () =>
      getDetails(sheetClass.value?.url)?.detail.enabledArhitypeLevel ?? null,
  );

  /**
   * Подклассы класса для выбора.
   * @param url - адрес класса
   */
  function getArchetypeOptions(
    url: string | null | undefined,
  ): Array<{ label: string; value: string }> {
    return (
      classList.value.find((link) => link.url === url)?.archetypes ?? []
    ).map((link) => ({ label: link.name.rus, value: link.url }));
  }

  const archetypeOptions = computed(() =>
    getArchetypeOptions(sheetClass.value?.url),
  );

  /** Загружает список классов один раз. */
  async function loadClassList(): Promise<void> {
    if (classList.value.length) {
      return;
    }

    try {
      classList.value = z.array(classLinkSchema).parse(
        await api(CLASSES_SECTION.listUrl, {
          method: 'POST',
          body: buildListRequest({ page: 0, size: SECTION_PAGE_SIZE_ALL }),
        }),
      );
    } catch {
      classList.value = [];
    }
  }

  /**
   * Догружает карточки классов и архетипов, которых ещё нет.
   * @param urls - адреса записей
   */
  async function ensureDetails(
    urls: ReadonlyArray<string | null | undefined>,
  ): Promise<void> {
    const missing = [
      ...new Set(
        urls.filter(
          (url): url is string => Boolean(url) && !details.value.has(url ?? ''),
        ),
      ),
    ];

    if (!missing.length) {
      return;
    }

    const loaded = await Promise.all(missing.map(loadClassDetails));
    const next = new Map(details.value);

    missing.forEach((url, index) => {
      const entry = loaded[index];

      if (entry) {
        next.set(url, entry);
      }
    });

    details.value = next;
  }

  /**
   * Собирает шаг: уровень класса, хиты, подкласс, умения уровня,
   * «Увеличение характеристик» и рост заклинаний. Новый класс, занявший место
   * прежнего, получает за один шаг все его уровни.
   * @param before - документ до шага
   * @param setup - класс, уровень и выбранное на шаге
   */
  function buildStep(
    before: SheetDocument,
    setup: StepSetup,
  ): LevelUpStep | null {
    const existing = before.classes.find(
      (candidate) => candidate.id === setup.classId,
    );

    const owner =
      existing
      ?? (newClass.value?.id === setup.classId ? newClass.value : null);

    const base = getDetails(owner?.url);

    // У своего класса карточки нет: растут только уровень и хиты
    if (!owner || (owner.url && !base)) {
      return null;
    }

    const { subclass, isPrimary } = setup;
    const archetype = getDetails(subclass?.url ?? owner.archetypeUrl);
    const fromLevel = existing?.level ?? 0;
    const subclassFrom = base?.detail.enabledArhitypeLevel ?? null;

    const isSubclassStep =
      !owner.archetypeUrl
      && subclassFrom !== null
      && setup.classLevel >= subclassFrom
      && getArchetypeOptions(owner.url).length > 0;

    const sources: Array<SheetSource> = [];
    const improvements: Array<SheetSource> = [];
    const spellGrowth = { cantrips: 0, spells: 0, maxLevel: 0 };

    let after = before;
    let hitPointGain = 0;

    for (let level = fromLevel + 1; level <= setup.classLevel; level += 1) {
      const rawLevel = getRawLevel(after);
      const characterLevel = rawLevel + 1;
      const isNew = level === 1;
      const ownerAtLevel = { ...owner, level };

      const gain = getHitPointGain(
        setup.hitPointsMode,
        owner.hitDie,
        getAbilityModifier(getSheetStats(after).abilities.CONSTITUTION),
        setup.roll,
        isNew && isPrimary,
      );

      const features: Array<LevelUpFeature> = getClassLevelFeatures(
        (archetype ?? base)?.mechanics,
        level,
      );

      // Подкласс, отложенный прежним повышением, приносит и умения
      // пропущенных уровней; снимается он вместе со своим уровнем
      const isLateSubclass =
        level === fromLevel + 1
        && subclass !== null
        && subclassFrom !== null
        && subclassFrom < level;

      const missed =
        isLateSubclass && archetype
          ? Array.from({ length: level - 1 }, (_, index) =>
              getClassLevelFeatures(archetype.mechanics, index + 1),
            )
              .flat()
              .filter((feature) => feature.isArchetype)
          : [];

      const isSubclassTaken =
        isLateSubclass || (subclass !== null && level === subclassFrom);

      const levelSources = [
        ...(isNew && base
          ? [createClassSource(base, ownerAtLevel, isPrimary)]
          : []),
        ...(isSubclassTaken && subclass && archetype
          ? [
              createSource({
                kind: 'subclass',
                name: subclass.name,
                url: subclass.url,
                classId: owner.id,
                level: Math.min(level, subclassFrom ?? level),
                characterLevel,
                mechanics: archetype.mechanics.mechanics,
                activeEffects: archetype.mechanics.activeEffects,
              }),
            ]
          : []),
        ...[...missed, ...features].map((feature) =>
          createClassFeatureSource(ownerAtLevel, feature, characterLevel),
        ),
      ];

      const improvement = features.some(
        (feature) => feature.isAbilityImprovement,
      )
        ? createImprovement(owner.id, level, characterLevel)
        : null;

      after = applyLevelUpStep(after, {
        classId: owner.id,
        newClass: isNew ? owner : null,
        classLevel: level,
        hitPointGain: gain,
        subclass: isSubclassTaken ? subclass : null,
        sources: improvement ? [...levelSources, improvement] : levelSources,
      });

      sources.push(...levelSources);
      hitPointGain += gain;

      if (improvement) {
        improvements.push(improvement);
      }

      if (base) {
        const growth = getClassSpellGrowth(
          base.detail,
          archetype?.detail ?? null,
          level,
        );

        spellGrowth.cantrips += growth.cantrips;
        spellGrowth.spells += growth.spells;
        spellGrowth.maxLevel = growth.maxLevel;
      }
    }

    return {
      classId: owner.id,
      className: owner.name,
      fromLevel,
      classLevel: setup.classLevel,
      hitDie: owner.hitDie,
      isPrimary,
      hitPointsMode: setup.hitPointsMode,
      roll: setup.roll,
      subclass,
      isSubclassStep,
      before,
      after: isPrimary ? moveClassFirst(after, owner.id) : after,
      features: getStepFeatures(owner, base, archetype, fromLevel, setup),
      sourceIds: sources.map((source) => source.id),
      grownSourceIds: getGrownSourceIds(before, after),
      improvementSourceIds: improvements.map((source) => source.id),
      hitPointGain,
      spellGrowth,
    };
  }

  /**
   * Источник «Увеличения характеристик».
   * @param classId - класс листа
   * @param level - уровень класса
   * @param characterLevel - уровень персонажа
   */
  function createImprovement(
    classId: string,
    level: number | null,
    characterLevel: number | null,
  ): SheetSource {
    return createSource({
      kind: 'asi',
      name: LEVEL_UP_TEXT.abilityImprovement,
      classId,
      level,
      characterLevel,
    });
  }

  /**
   * Умения шага с описаниями: новые и повторы, растущие с уровнем. Сам
   * подкласс и «Увеличение характеристик» сюда не входят.
   * @param owner - класс листа
   * @param base - карточка класса
   * @param archetype - карточка подкласса
   * @param fromLevel - уровень класса до шага
   * @param setup - уровень после шага
   */
  function getStepFeatures(
    owner: SheetClass,
    base: ClassDetails | null,
    archetype: ClassDetails | null,
    fromLevel: number,
    setup: StepSetup,
  ): LevelUpStep['features'] {
    const rootIds = new Set(
      (archetype?.mechanics.traits?.features ?? [])
        .filter((feature) => feature.archetypeRoot)
        .map((feature) => `${owner.id}:${feature.id}`),
    );

    return getClassFeatureEntries(
      { ...owner, level: setup.classLevel },
      base?.detail,
      archetype?.detail,
    ).filter(
      (entry) =>
        entry.level > fromLevel
        && !rootIds.has(entry.id)
        && !isAbilityImprovementFeature(entry.name),
    );
  }

  /**
   * Заменяет открытый шаг.
   * @param step - новый шаг
   */
  function setCurrentStep(step: LevelUpStep): void {
    steps.value = steps.value.with(activeIndex.value, step);
  }

  /**
   * Собирает шаг заново от нового документа и возвращает сделанные выборы.
   * @param step - прежний шаг
   * @param before - документ до шага
   * @param subclass - подкласс шага
   */
  function rebuildStep(
    step: LevelUpStep,
    before: SheetDocument,
    subclass = step.subclass,
  ): Promise<LevelUpStep> {
    const fresh = buildStep(before, { ...step, subclass });

    return fresh ? replayStep(step, fresh) : Promise.resolve(step);
  }

  /**
   * Показывает ошибку загрузки.
   * @param error - ошибка запроса
   */
  function notifyFailure(error: unknown): void {
    toast.add({
      title: getApiErrorMessage(error, LEVEL_UP_TEXT.loadFailed),
      color: 'error',
    });
  }

  /**
   * Собирает шаги повышения: по шагу на каждый взятый уровень.
   * @param base - лист, от которого повышают
   * @param targets - классы и их новые уровни
   * @returns удалось ли загрузить карточки классов
   */
  async function prepareLevels(
    base: SheetDocument,
    targets: ReadonlyArray<LevelUpTarget>,
  ): Promise<boolean> {
    close();
    isLoading.value = true;

    try {
      await Promise.all([
        loadClassList(),
        ensureDetails(
          base.classes
            .filter((candidate) =>
              targets.some((target) => target.classId === candidate.id),
            )
            .flatMap((candidate) => [candidate.url, candidate.archetypeUrl]),
        ),
      ]);

      const built: Array<LevelUpStep> = [];

      for (const target of targets) {
        const from =
          base.classes.find((candidate) => candidate.id === target.classId)
            ?.level ?? target.level;

        for (let level = from + 1; level <= target.level; level += 1) {
          const step = buildStep(built.at(-1)?.after ?? base, {
            classId: target.classId,
            classLevel: level,
            isPrimary: false,
            hitPointsMode: 'average',
            roll: null,
            subclass: null,
          });

          if (!step) {
            return false;
          }

          built.push(step);
        }
      }

      steps.value = built;

      return built.length > 0;
    } catch (error) {
      notifyFailure(error);

      return false;
    } finally {
      isLoading.value = false;
    }
  }

  /**
   * Открывает шаг. Шаг, собранный до правки предыдущего, собирается заново.
   * @param index - номер шага
   * @returns открыт ли шаг
   */
  async function goToStep(index: number): Promise<boolean> {
    const step = steps.value[index];

    if (!step) {
      return false;
    }

    const previous = steps.value[index - 1];

    if (index > activeIndex.value && previous?.after !== step.before) {
      isLoading.value = true;

      try {
        const rebuilt = await rebuildStep(step, previous?.after ?? step.before);

        steps.value = steps.value.with(index, rebuilt);
      } catch (error) {
        notifyFailure(error);

        return false;
      } finally {
        isLoading.value = false;
      }
    }

    activeIndex.value = index;

    return true;
  }

  /**
   * Готовит шаг нового класса: первый уровень или, если он занимает место
   * основного, все уровни прежнего класса. Подкласс, выбранный в списке,
   * ставится сразу, если класс уже может его взять.
   * @param url - адрес класса
   * @param subclassUrl - адрес подкласса из списка
   * @param replacedId - класс листа, чьё место занимает новый
   * @returns удалось ли подготовить шаг
   */
  async function prepareNewClass(
    url: string,
    subclassUrl: string | null = null,
    replacedId: string | null = null,
  ): Promise<boolean> {
    close();
    isLoading.value = true;

    try {
      await Promise.all([ensureDetails([url, subclassUrl]), loadClassList()]);

      const base = getDetails(url);

      if (!base) {
        return false;
      }

      const replaced = document.value.classes.find(
        (candidate) => candidate.id === replacedId,
      );

      const before = replaced
        ? removeClass(document.value, replaced.id)
        : document.value;

      const classLevel = replaced?.level ?? CHARACTER_LEVEL.min;

      const added: SheetClass = {
        id: createSheetElementId(),
        name: base.detail.name.rus,
        url,
        archetypeName: null,
        archetypeUrl: null,
        level: CHARACTER_LEVEL.min,
        hitDie:
          base.detail.traits?.diceHp ?? parseHitDie(base.detail.dice) ?? 8,
        hitPointGains: [],
        spellcastingAbility: null,
      };

      newClass.value = added;

      const archetype = getDetails(subclassUrl);

      const canTakeSubclass =
        (base.detail.enabledArhitypeLevel ?? CHARACTER_LEVEL.max) <= classLevel;

      const step = buildStep(before, {
        classId: added.id,
        classLevel,
        isPrimary: Boolean(replaced) || !document.value.classes.length,
        hitPointsMode: 'average',
        roll: null,
        subclass:
          subclassUrl && archetype && canTakeSubclass
            ? { name: archetype.detail.name.rus, url: subclassUrl }
            : null,
      });

      steps.value = step ? [step] : [];

      return Boolean(step);
    } catch (error) {
      notifyFailure(error);

      return false;
    } finally {
      isLoading.value = false;
    }
  }

  /**
   * Способ прироста хитов текущего шага.
   * @param mode - способ прироста
   */
  function setHitPointsMode(mode: HitPointsGainMode): void {
    if (currentStep.value) {
      setCurrentStep(
        changeStepHitPoints(currentStep.value, mode, currentStep.value.roll),
      );
    }
  }

  /** Бросает кость хитов текущего шага. */
  function rollHitDie(): void {
    if (currentStep.value) {
      setCurrentStep(
        changeStepHitPoints(
          currentStep.value,
          'roll',
          rollFormula(
            LEVEL_UP_TEXT.hitPoints,
            `1к${currentStep.value.hitDie}`,
            true,
          ),
        ),
      );
    }
  }

  /**
   * Выбирает подкласс на текущем шаге: карточка архетипа догружается, и
   * этот и следующие шаги собираются заново с умениями архетипа.
   * @param url - адрес архетипа
   */
  async function setSubclass(url: string): Promise<void> {
    const option = archetypeOptions.value.find((item) => item.value === url);

    if (!option || !currentStep.value) {
      return;
    }

    isLoading.value = true;

    try {
      await ensureDetails([url]);

      const index = activeIndex.value;
      const next = [...steps.value];

      for (const [position, step] of steps.value.entries()) {
        if (position === index) {
          next[position] = await rebuildStep(step, step.before, {
            name: option.label,
            url,
          });
        } else if (position > index) {
          next[position] = await rebuildStep(
            step,
            next[position - 1]?.after ?? step.before,
          );
        }
      }

      steps.value = next;
    } catch (error) {
      notifyFailure(error);
    } finally {
      isLoading.value = false;
    }
  }

  /**
   * Подменяет черновик текущего шага — после ответа на выбор.
   * @param next - новый черновик
   */
  function setDraft(next: SheetDocument): void {
    if (currentStep.value) {
      setCurrentStep({ ...currentStep.value, after: next });
    }
  }

  /**
   * Черта вместо «Увеличения характеристик»: источник увеличения снимается,
   * черта становится источником уровня класса.
   * @param sourceId - источник увеличения или прежней черты
   * @param url - адрес черты
   */
  async function setImprovementFeat(
    sourceId: string,
    url: string,
  ): Promise<void> {
    const source = getDraftSource(sourceId);

    if (!source) {
      return;
    }

    isLoading.value = true;

    try {
      const feat = await loadFeatSource('feat', url, {
        classId: source.classId,
        level: source.level ?? CHARACTER_LEVEL.min,
        characterLevel: source.characterLevel ?? CHARACTER_LEVEL.min,
      });

      if (currentStep.value) {
        setCurrentStep(
          replaceStepImprovement(currentStep.value, sourceId, feat),
        );
      }
    } catch (error) {
      notifyFailure(error);
    } finally {
      isLoading.value = false;
    }
  }

  /**
   * Возвращает «Увеличение характеристик» вместо взятой черты.
   * @param sourceId - источник черты
   */
  function resetImprovement(sourceId: string): void {
    const source = getDraftSource(sourceId);

    if (currentStep.value && source?.classId) {
      setCurrentStep(
        replaceStepImprovement(
          currentStep.value,
          sourceId,
          createImprovement(
            source.classId,
            source.level,
            source.characterLevel,
          ),
        ),
      );
    }
  }

  /**
   * Переносит последний черновик в лист и закрывает мастер.
   * @param finalize - последняя правка черновика: опыт из окна уровня
   */
  function apply(
    finalize: (result: SheetDocument) => SheetDocument = (result) => result,
  ): void {
    const result = steps.value.at(-1)?.after;

    if (result) {
      update(() => finalize(result));
    }

    close();
  }

  function close(): void {
    steps.value = [];
    activeIndex.value = 0;
    newClass.value = null;
  }

  /**
   * Источник шага по идентификатору в черновике.
   * @param id - идентификатор источника
   */
  function getDraftSource(id: string): SheetSource | undefined {
    return findSource(draft.value, id);
  }

  return {
    isLoading,
    steps,
    currentStep,
    draft,
    sheetClass,
    subclassLevel,
    archetypeOptions,
    prepareLevels,
    goToStep,
    prepareNewClass,
    setHitPointsMode,
    rollHitDie,
    setSubclass,
    setDraft,
    setImprovementFeat,
    resetImprovement,
    apply,
    close,
    getDetails,
  };
});
