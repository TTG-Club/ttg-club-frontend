<script setup lang="ts">
  import { useWorkshopCreatePage } from '~workshop/composables';
  import { FeatEditor } from '~workshop/feats';
  import { WorkshopAccessGate } from '~workshop/gate';
  import { WorkshopEditorLayout } from '~workshop/layout';
  import { FEAT_EDITOR_TEXT, FEATS_WORKSHOP_KEY } from '~workshop/model';

  definePageMeta({ layout: 'section' });

  // Служебная страница, поисковикам она не нужна
  useSeoMeta({
    title: FEAT_EDITOR_TEXT.createTitle,
    robots: 'noindex, nofollow',
  });

  const handleSaved = useWorkshopCreatePage(FEATS_WORKSHOP_KEY);
</script>

<template>
  <WorkshopEditorLayout
    :title="FEAT_EDITOR_TEXT.createTitle"
    :section-key="FEATS_WORKSHOP_KEY"
  >
    <WorkshopAccessGate>
      <!-- Редактор разбирает разметку средствами браузера -->
      <ClientOnly>
        <FeatEditor @saved="handleSaved" />
      </ClientOnly>
    </WorkshopAccessGate>
  </WorkshopEditorLayout>
</template>
