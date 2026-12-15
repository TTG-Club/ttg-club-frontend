<script setup lang="ts">
  import { useWorkshopCreatePage } from '~workshop/composables';
  import { WorkshopAccessGate } from '~workshop/gate';
  import { WorkshopEditorLayout } from '~workshop/layout';
  import { RACE_EDITOR_TEXT, RACES_WORKSHOP_KEY } from '~workshop/model';
  import { RaceEditor } from '~workshop/races';

  definePageMeta({ layout: 'section' });

  // Служебная страница, поисковикам она не нужна
  useSeoMeta({
    title: RACE_EDITOR_TEXT.createTitle,
    robots: 'noindex, nofollow',
  });

  const handleSaved = useWorkshopCreatePage(RACES_WORKSHOP_KEY, true);
</script>

<template>
  <WorkshopEditorLayout
    :title="RACE_EDITOR_TEXT.createTitle"
    :section-key="RACES_WORKSHOP_KEY"
  >
    <WorkshopAccessGate>
      <!-- Редактор разбирает разметку средствами браузера -->
      <ClientOnly>
        <RaceEditor @saved="handleSaved" />
      </ClientOnly>
    </WorkshopAccessGate>
  </WorkshopEditorLayout>
</template>
