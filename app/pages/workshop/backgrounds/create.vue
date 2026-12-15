<script setup lang="ts">
  import { BackgroundEditor } from '~workshop/backgrounds';
  import { useWorkshopCreatePage } from '~workshop/composables';
  import { WorkshopAccessGate } from '~workshop/gate';
  import { WorkshopEditorLayout } from '~workshop/layout';
  import {
    BACKGROUND_EDITOR_TEXT,
    BACKGROUNDS_WORKSHOP_KEY,
  } from '~workshop/model';

  definePageMeta({ layout: 'section' });

  // Служебная страница, поисковикам она не нужна
  useSeoMeta({
    title: BACKGROUND_EDITOR_TEXT.createTitle,
    robots: 'noindex, nofollow',
  });

  const handleSaved = useWorkshopCreatePage(BACKGROUNDS_WORKSHOP_KEY);
</script>

<template>
  <WorkshopEditorLayout
    :title="BACKGROUND_EDITOR_TEXT.createTitle"
    :section-key="BACKGROUNDS_WORKSHOP_KEY"
  >
    <WorkshopAccessGate>
      <!-- Редактор разбирает разметку средствами браузера -->
      <ClientOnly>
        <BackgroundEditor @saved="handleSaved" />
      </ClientOnly>
    </WorkshopAccessGate>
  </WorkshopEditorLayout>
</template>
