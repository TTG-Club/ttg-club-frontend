<script setup lang="ts">
  import type { FormSubmitEvent } from '@nuxt/ui';

  import type { FeatForm, WorkshopFeat } from '../model';

  import { ActiveEffects } from '~active-effects/editor';
  import { EFFECT_FORM_CONTEXT, EFFECT_ORIGIN } from '~active-effects/model';
  import { FeatBody } from '~character/feats';
  import { featDetailSchema } from '~character/model';

  import { useWorkshopPreview, useWorkshopSave } from '../composables';
  import {
    WorkshopBaseInfo,
    WorkshopFormActions,
    WorkshopFormCard,
    WorkshopSourceSelect,
  } from '../form';
  import { MarkupEditor } from '../markup-editor';
  import { WorkshopMechanicsEditor } from '../mechanics';
  import {
    createFeatForm,
    FEAT_EDITOR_TEXT,
    featFormSchema,
    FEATS_WORKSHOP_KEY,
    getFeatPayload,
    getWorkshopSectionRoute,
    MECHANICS_KIND,
    MECHANICS_TEXT,
    WORKSHOP_ABILITY_OPTIONS,
    WORKSHOP_CARD_TEXT,
    WORKSHOP_FIELD_TEXT,
    WORKSHOP_ICON,
    WORKSHOP_SKILL_OPTIONS,
    WORKSHOP_TEXT,
  } from '../model';
  import { WorkshopPreviewDrawer } from '../preview';

  /** Форма черты: без записи — создание новой. */
  const { feat = undefined } = defineProps<{
    feat?: WorkshopFeat;
  }>();

  const emit = defineEmits<{
    saved: [englishName: string];
  }>();

  const state = reactive<FeatForm>(createFeatForm(feat));
  const source = ref(feat?.source);

  const abilityItems = [...WORKSHOP_ABILITY_OPTIONS];
  const skillItems = [...WORKSHOP_SKILL_OPTIONS];

  const cancelTo = getWorkshopSectionRoute(FEATS_WORKSHOP_KEY);

  const { isSaving, save } = useWorkshopSave(
    FEATS_WORKSHOP_KEY,
    () => feat?.id,
    {
      created: FEAT_EDITOR_TEXT.created,
      saved: FEAT_EDITOR_TEXT.saved,
      error: FEAT_EDITOR_TEXT.saveError,
    },
  );

  const editorForm = useTemplateRef('form');

  const {
    isPreviewOpen,
    previewEntry,
    isPreviewLoading,
    isPreviewError,
    showPreview,
  } = useWorkshopPreview(FEATS_WORKSHOP_KEY, () => feat?.id, featDetailSchema);

  /**
   * Предпросмотр по текущим данным формы. С ошибками в форме он не
   * открывается: ошибки подсвечиваются у полей, как при сохранении.
   */
  async function openPreview(): Promise<void> {
    const data = await editorForm.value?.validate({
      transform: true,
      silent: true,
    });

    if (data) {
      await showPreview(getFeatPayload(data, source.value));
    }
  }

  async function submit(event: FormSubmitEvent<FeatForm>): Promise<void> {
    const saved = await save(getFeatPayload(event.data, source.value));

    if (saved) {
      emit('saved', saved.englishName);
    }
  }
</script>

<template>
  <UForm
    ref="form"
    :schema="featFormSchema"
    :state="state"
    class="flex flex-col gap-8"
    @submit="submit"
  >
    <WorkshopBaseInfo
      v-model:name="state.name"
      v-model:english-name="state.englishName"
      v-model:alt-name="state.altName"
    >
      <WorkshopSourceSelect v-model="source" />
    </WorkshopBaseInfo>

    <WorkshopFormCard :title="WORKSHOP_CARD_TEXT.details">
      <div class="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-4">
        <UFormField
          :label="FEAT_EDITOR_TEXT.requirement"
          name="requirement"
          class="col-span-2 md:col-span-3"
        >
          <UInput
            v-model="state.requirement"
            class="w-full"
          />
        </UFormField>

        <UFormField
          :label="WORKSHOP_FIELD_TEXT.level"
          name="level"
        >
          <UInputNumber
            v-model="state.level"
            :min="1"
            class="w-full"
          />
        </UFormField>

        <UFormField
          :label="WORKSHOP_FIELD_TEXT.abilities"
          name="abilities"
          class="col-span-2"
        >
          <USelectMenu
            v-model="state.abilities"
            :items="abilityItems"
            :placeholder="WORKSHOP_FIELD_TEXT.selectPlaceholder"
            value-key="value"
            class="w-full"
            multiple
          />
        </UFormField>

        <UFormField
          :label="WORKSHOP_FIELD_TEXT.skills"
          name="skills"
          class="col-span-2"
        >
          <USelectMenu
            v-model="state.skills"
            :items="skillItems"
            :placeholder="WORKSHOP_FIELD_TEXT.selectPlaceholder"
            value-key="value"
            class="w-full"
            multiple
          />
        </UFormField>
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

    <WorkshopMechanicsEditor
      v-model="state.mechanics"
      :kind="MECHANICS_KIND.feat"
    />

    <ActiveEffects
      v-model="state.activeEffects"
      :context="EFFECT_FORM_CONTEXT.feature"
      :origin="EFFECT_ORIGIN.feature"
      :title="MECHANICS_TEXT.effectsTitle"
    />

    <WorkshopFormActions
      :is-editing="!!feat"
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
        <FeatBody :feat="entry" />
      </template>
    </WorkshopPreviewDrawer>
  </UForm>
</template>
