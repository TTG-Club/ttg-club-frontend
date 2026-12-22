<script setup lang="ts">
  import type {
    FormError,
    FormErrorEvent,
    FormSubmitEvent,
    TabsItem,
  } from '@nuxt/ui';

  import type { ClassForm, WorkshopClass } from '../model';

  import { ActiveEffects } from '~active-effects/editor';
  import { EFFECT_FORM_CONTEXT, EFFECT_ORIGIN } from '~active-effects/model';
  import { ClassBody } from '~character/classes';
  import { classDetailSchema } from '~character/model';

  import {
    useFilterGroups,
    useWorkshopFormTabs,
    useWorkshopPreview,
    useWorkshopSave,
  } from '../composables';
  import {
    WorkshopBaseInfo,
    WorkshopFormActions,
    WorkshopFormCard,
    WorkshopSourceSelect,
  } from '../form';
  import { WorkshopImages } from '../images';
  import { MarkupEditor } from '../markup-editor';
  import { WorkshopMechanicsEditor } from '../mechanics';
  import {
    CLASS_DICE_OPTIONS,
    CLASS_EDITOR_CARD_TEXT,
    CLASS_EDITOR_TAB,
    CLASS_EDITOR_TAB_TEXT,
    CLASS_EDITOR_TEXT,
    CLASS_FIELD_TABS,
    CLASS_LEVELS,
    CLASS_REST_OPTIONS,
    CLASS_SPELLCASTER_OPTIONS,
    CLASSES_WORKSHOP_KEY,
    classFormSchema,
    createClassForm,
    getClassPayload,
    getMechanicsFilledCount,
    getWorkshopSectionRoute,
    MECHANICS_KIND,
    MECHANICS_TEXT,
    OPTION_TYPES_FILTER_KEY,
    OPTIONS_FILTER_PATH,
    STARTING_EQUIPMENT_SOURCE,
    WORKSHOP_ABILITY_OPTIONS,
    WORKSHOP_CARD_TEXT,
    WORKSHOP_FIELD_TEXT,
    WORKSHOP_ICON,
    WORKSHOP_IMAGE_TEXT,
    WORKSHOP_IMAGES_TAB,
    WORKSHOP_MECHANICS_TAB,
    WORKSHOP_SKILL_OPTIONS,
    WORKSHOP_TABS_UI,
    WORKSHOP_TEXT,
    WorkshopImageType,
  } from '../model';
  import { WorkshopPreviewDrawer } from '../preview';
  import { StartingEquipmentEditor } from '../starting-equipment';
  import ClassTableEditor from './ClassTableEditor.vue';
  import ClassTraitsEditor from './ClassTraitsEditor.vue';

  /** Форма класса: без записи — создание нового. */
  const { heroClass = undefined } = defineProps<{
    heroClass?: WorkshopClass;
  }>();

  const emit = defineEmits<{
    saved: [englishName: string];
  }>();

  const state = reactive<ClassForm>(createClassForm(heroClass));
  const source = ref(heroClass?.source);

  const diceItems = [...CLASS_DICE_OPTIONS];
  const abilityItems = [...WORKSHOP_ABILITY_OPTIONS];
  const skillItems = [...WORKSHOP_SKILL_OPTIONS];
  const spellcasterItems = [...CLASS_SPELLCASTER_OPTIONS];
  const restItems = [...CLASS_REST_OPTIONS];

  // Особенности классов берутся из фильтров особенностей, как в их редакторе
  const { isLoading: isOptionTypesLoading, getOptions } =
    useFilterGroups(OPTIONS_FILTER_PATH);

  const optionTypeItems = computed(() => getOptions(OPTION_TYPES_FILTER_KEY));

  const cancelTo = getWorkshopSectionRoute(CLASSES_WORKSHOP_KEY);

  const { isSaving, save } = useWorkshopSave(
    CLASSES_WORKSHOP_KEY,
    () => heroClass?.id,
    {
      created: CLASS_EDITOR_TEXT.created,
      saved: CLASS_EDITOR_TEXT.saved,
      error: CLASS_EDITOR_TEXT.saveError,
    },
  );

  const editorForm = useTemplateRef('form');
  const traitsEditor = useTemplateRef('traits');

  const { activeTab, openErrorTab } = useWorkshopFormTabs(
    CLASS_FIELD_TABS,
    CLASS_EDITOR_TAB.main,
  );

  /** Картинки есть только у сохранённой записи: им нужен её id. */
  const imagesEntryId = computed(() => {
    const id = heroClass?.id;

    return typeof id === 'number' ? id : undefined;
  });

  // Поля скрытых вкладок не размонтируются: сохранение видит их все
  const tabItems = computed<Array<TabsItem>>(() => [
    {
      label: CLASS_EDITOR_TAB_TEXT.main,
      value: CLASS_EDITOR_TAB.main,
      slot: CLASS_EDITOR_TAB.main,
    },
    {
      label: CLASS_EDITOR_TAB_TEXT.proficiencies,
      value: CLASS_EDITOR_TAB.proficiencies,
      slot: CLASS_EDITOR_TAB.proficiencies,
    },
    {
      label: CLASS_EDITOR_TAB_TEXT.spellcasting,
      value: CLASS_EDITOR_TAB.spellcasting,
      slot: CLASS_EDITOR_TAB.spellcasting,
    },
    {
      label: CLASS_EDITOR_TAB_TEXT.table,
      value: CLASS_EDITOR_TAB.table,
      slot: CLASS_EDITOR_TAB.table,
      badge: state.tableColumns.length || undefined,
    },
    {
      label: CLASS_EDITOR_TAB_TEXT.traits,
      value: CLASS_EDITOR_TAB.traits,
      slot: CLASS_EDITOR_TAB.traits,
      badge: state.classTraits.length || undefined,
    },
    {
      label: CLASS_EDITOR_TAB_TEXT.equipment,
      value: CLASS_EDITOR_TAB.equipment,
      slot: CLASS_EDITOR_TAB.equipment,
      badge: state.startingEquipment.length || undefined,
    },
    {
      label: MECHANICS_TEXT.title,
      value: WORKSHOP_MECHANICS_TAB.mechanics,
      slot: WORKSHOP_MECHANICS_TAB.mechanics,
      badge:
        getMechanicsFilledCount(state.mechanics, MECHANICS_KIND.class)
        || undefined,
    },
    {
      label: MECHANICS_TEXT.effectsTitle,
      value: WORKSHOP_MECHANICS_TAB.activeEffects,
      slot: WORKSHOP_MECHANICS_TAB.activeEffects,
      badge: state.activeEffects.length || undefined,
    },
    ...(imagesEntryId.value === undefined
      ? []
      : [
          {
            label: WORKSHOP_IMAGE_TEXT.title,
            value: WORKSHOP_IMAGES_TAB,
            slot: WORKSHOP_IMAGES_TAB,
          },
        ]),
  ]);

  /**
   * Показывает ошибки проверки: открывает их вкладку и раскрывает умения.
   * @param errors - ошибки формы
   */
  function revealErrors(errors: Array<FormError>): void {
    traitsEditor.value?.expandErrors(openErrorTab(errors));
  }

  /**
   * Ошибки при сохранении.
   * @param event - событие ошибки формы
   */
  function handleError(event: FormErrorEvent): void {
    revealErrors(event.errors);
  }

  const {
    isPreviewOpen,
    previewEntry,
    isPreviewLoading,
    isPreviewError,
    showPreview,
  } = useWorkshopPreview(
    CLASSES_WORKSHOP_KEY,
    () => heroClass?.id,
    classDetailSchema,
  );

  /**
   * Предпросмотр по текущим данным формы. С ошибками в форме он не
   * открывается: ошибки подсвечиваются у полей, как при сохранении.
   */
  async function openPreview(): Promise<void> {
    const data = await editorForm.value?.validate({
      transform: true,
      silent: true,
    });

    if (!data) {
      revealErrors(editorForm.value?.getErrors() ?? []);

      return;
    }

    await showPreview(getClassPayload(data, source.value));
  }

  async function submit(event: FormSubmitEvent<ClassForm>): Promise<void> {
    const saved = await save(getClassPayload(event.data, source.value));

    if (saved) {
      emit('saved', saved.englishName);
    }
  }
</script>

<template>
  <UForm
    ref="form"
    :schema="classFormSchema"
    :state="state"
    class="flex flex-col gap-8"
    @submit="submit"
    @error="handleError"
  >
    <WorkshopBaseInfo
      v-model:name="state.name"
      v-model:english-name="state.englishName"
    >
      <UFormField
        :label="CLASS_EDITOR_TEXT.accusativeName"
        name="accusativeName"
      >
        <UInput
          v-model="state.accusativeName"
          class="w-full"
        />
      </UFormField>

      <WorkshopSourceSelect v-model="source" />
    </WorkshopBaseInfo>

    <!-- Вкладки не размонтируются: поля скрытых вкладок остаются в форме,
      и сохранение проверяет их наравне с открытой -->
    <UTabs
      v-model="activeTab"
      :items="tabItems"
      :unmount-on-hide="false"
      :ui="WORKSHOP_TABS_UI"
      variant="pill"
    >
      <template #main>
        <div class="grid gap-8">
          <WorkshopFormCard :title="WORKSHOP_CARD_TEXT.details">
            <div class="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-4">
              <UFormField
                :label="CLASS_EDITOR_TEXT.diceHp"
                name="diceHp"
                required
                class="col-span-2"
              >
                <USelect
                  v-model="state.diceHp"
                  :items="diceItems"
                  class="w-full"
                />
              </UFormField>

              <UFormField
                :label="WORKSHOP_FIELD_TEXT.page"
                name="page"
              >
                <UInputNumber
                  v-model="state.page"
                  :min="1"
                  class="w-full"
                />
              </UFormField>

              <UFormField
                :label="CLASS_EDITOR_TEXT.icon"
                name="icon"
              >
                <UInput
                  v-model="state.icon"
                  class="w-full"
                />
              </UFormField>

              <UFormField
                :label="CLASS_EDITOR_TEXT.archetypeName"
                name="archetypeName"
                class="col-span-2"
              >
                <UInput
                  v-model="state.archetypeName"
                  class="w-full"
                />
              </UFormField>

              <UFormField
                :label="CLASS_EDITOR_TEXT.archetypeLevel"
                name="enabledArhitypeLevel"
                class="col-span-2"
              >
                <UInputNumber
                  v-model="state.enabledArhitypeLevel"
                  :min="0"
                  :max="CLASS_LEVELS.length"
                  class="w-full"
                />
              </UFormField>

              <UFormField
                :label="CLASS_EDITOR_TEXT.optionType"
                name="optionType"
                class="col-span-2"
              >
                <USelectMenu
                  v-model="state.optionType"
                  :items="optionTypeItems"
                  :loading="isOptionTypesLoading"
                  :placeholder="WORKSHOP_FIELD_TEXT.selectPlaceholder"
                  value-key="value"
                  class="w-full"
                  clear
                />
              </UFormField>

              <div class="col-span-2 flex items-center pt-6">
                <UCheckbox
                  v-model="state.sidekick"
                  :label="CLASS_EDITOR_TEXT.sidekick"
                  name="sidekick"
                />
              </div>
            </div>
          </WorkshopFormCard>

          <WorkshopFormCard :title="WORKSHOP_CARD_TEXT.description">
            <UFormField
              :label="WORKSHOP_FIELD_TEXT.description"
              name="description"
              required
            >
              <MarkupEditor v-model="state.description" />
            </UFormField>
          </WorkshopFormCard>
        </div>
      </template>

      <template #proficiencies>
        <div class="grid gap-8">
          <WorkshopFormCard :title="CLASS_EDITOR_CARD_TEXT.abilitiesAndSkills">
            <div class="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-4">
              <UFormField
                :label="CLASS_EDITOR_TEXT.primaryAbilities"
                name="primaryAbilities"
                class="col-span-2"
              >
                <USelectMenu
                  v-model="state.primaryAbilities"
                  :items="abilityItems"
                  :placeholder="WORKSHOP_FIELD_TEXT.selectPlaceholder"
                  :search-input="false"
                  value-key="value"
                  class="w-full"
                  multiple
                />
              </UFormField>

              <UFormField
                :label="CLASS_EDITOR_TEXT.savingThrows"
                name="savingThrows"
                class="col-span-2"
              >
                <UInput
                  v-model="state.savingThrows"
                  class="w-full"
                />
              </UFormField>

              <UFormField
                :label="CLASS_EDITOR_TEXT.skillAvailableCount"
                name="skillAvailableCount"
              >
                <UInputNumber
                  v-model="state.skillAvailableCount"
                  :min="0"
                  class="w-full"
                />
              </UFormField>

              <UFormField
                :label="CLASS_EDITOR_TEXT.availableSkills"
                name="availableSkills"
                class="col-span-2 md:col-span-3"
              >
                <USelectMenu
                  v-model="state.availableSkills"
                  :items="skillItems"
                  :placeholder="WORKSHOP_FIELD_TEXT.selectPlaceholder"
                  value-key="value"
                  class="w-full"
                  multiple
                />
              </UFormField>
            </div>
          </WorkshopFormCard>

          <WorkshopFormCard :title="CLASS_EDITOR_CARD_TEXT.proficiencies">
            <div class="flex flex-col gap-3">
              <UFormField
                :label="CLASS_EDITOR_TEXT.armor"
                name="armor"
              >
                <MarkupEditor v-model="state.armor" />
              </UFormField>

              <UFormField
                :label="CLASS_EDITOR_TEXT.weapon"
                name="weapon"
              >
                <MarkupEditor v-model="state.weapon" />
              </UFormField>

              <UFormField
                :label="CLASS_EDITOR_TEXT.tools"
                name="tools"
              >
                <MarkupEditor v-model="state.tools" />
              </UFormField>
            </div>
          </WorkshopFormCard>
        </div>
      </template>

      <template #spellcasting>
        <div class="grid gap-8">
          <WorkshopFormCard :title="CLASS_EDITOR_CARD_TEXT.spellcasting">
            <div class="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-6">
              <UFormField
                :label="CLASS_EDITOR_TEXT.spellcasterType"
                name="spellcasterType"
                class="col-span-2"
              >
                <USelect
                  v-model="state.spellcasterType"
                  :items="spellcasterItems"
                  class="w-full"
                />
              </UFormField>

              <UFormField
                :label="CLASS_EDITOR_TEXT.spellAbility"
                name="spellAbility"
                class="col-span-2"
              >
                <USelectMenu
                  v-model="state.spellAbility"
                  :items="abilityItems"
                  :placeholder="WORKSHOP_FIELD_TEXT.selectPlaceholder"
                  :search-input="false"
                  value-key="value"
                  class="w-full"
                  clear
                />
              </UFormField>

              <UFormField
                :label="CLASS_EDITOR_TEXT.slotsReset"
                name="slotsReset"
                class="col-span-2"
              >
                <USelectMenu
                  v-model="state.slotsReset"
                  :items="restItems"
                  :placeholder="WORKSHOP_FIELD_TEXT.selectPlaceholder"
                  :search-input="false"
                  value-key="value"
                  class="w-full"
                  clear
                />
              </UFormField>
            </div>
          </WorkshopFormCard>
        </div>
      </template>

      <template #table>
        <div class="grid gap-8">
          <ClassTableEditor
            v-model="state.tableColumns"
            field-name="tableColumns"
          />
        </div>
      </template>

      <template #traits>
        <div class="grid gap-8">
          <ClassTraitsEditor
            ref="traits"
            v-model="state.classTraits"
            field-name="classTraits"
            :option-type-items="optionTypeItems"
            has-optional
          />
        </div>
      </template>

      <template #equipment>
        <div class="grid gap-8">
          <WorkshopFormCard :title="CLASS_EDITOR_CARD_TEXT.equipment">
            <UFormField
              :label="CLASS_EDITOR_TEXT.equipment"
              name="equipment"
            >
              <MarkupEditor v-model="state.equipment" />
            </UFormField>
          </WorkshopFormCard>

          <StartingEquipmentEditor
            v-model="state.startingEquipment"
            :equipment-text="state.equipment"
            :source="STARTING_EQUIPMENT_SOURCE.class"
            field-name="startingEquipment"
          />
        </div>
      </template>

      <template #mechanics>
        <div class="grid gap-8">
          <WorkshopMechanicsEditor
            v-model="state.mechanics"
            :kind="MECHANICS_KIND.class"
          />
        </div>
      </template>

      <template #activeEffects>
        <div class="grid gap-8">
          <ActiveEffects
            v-model="state.activeEffects"
            :context="EFFECT_FORM_CONTEXT.feature"
            :origin="EFFECT_ORIGIN.feature"
            :title="MECHANICS_TEXT.effectsTitle"
          />
        </div>
      </template>

      <template #images>
        <div class="grid gap-8">
          <WorkshopFormCard :title="WORKSHOP_IMAGE_TEXT.title">
            <WorkshopImages
              v-if="imagesEntryId !== undefined"
              :type="WorkshopImageType.CLASS"
              :entry-id="imagesEntryId"
              is-title-hidden
            />
          </WorkshopFormCard>
        </div>
      </template>
    </UTabs>

    <WorkshopFormActions
      :is-editing="!!heroClass"
      :is-saving="isSaving"
      :cancel-to="cancelTo"
    >
      <UButton
        :label="WORKSHOP_TEXT.preview"
        :icon="WORKSHOP_ICON.preview"
        :loading="isPreviewLoading"
        color="neutral"
        variant="soft"
        @click.left.exact.prevent="openPreview"
      />
    </WorkshopFormActions>

    <WorkshopPreviewDrawer
      v-model:open="isPreviewOpen"
      :entry="previewEntry"
      :is-loading="isPreviewLoading"
      :is-error="isPreviewError"
    >
      <template #default="{ entry }">
        <ClassBody
          :entry="entry"
          :path="entry.url"
        />
      </template>
    </WorkshopPreviewDrawer>
  </UForm>
</template>
