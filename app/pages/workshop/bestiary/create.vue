<script setup lang="ts">
  import { CreatureEditor } from '~workshop/bestiary';
  import { useWorkshopCreatePage } from '~workshop/composables';
  import { WorkshopAccessGate } from '~workshop/gate';
  import { WorkshopEditorLayout } from '~workshop/layout';
  import { BESTIARY_WORKSHOP_KEY, CREATURE_EDITOR_TEXT } from '~workshop/model';

  definePageMeta({ layout: 'section' });

  // Служебная страница, поисковикам она не нужна
  useSeoMeta({
    title: CREATURE_EDITOR_TEXT.createTitle,
    robots: 'noindex, nofollow',
  });

  const handleSaved = useWorkshopCreatePage(BESTIARY_WORKSHOP_KEY, true);
</script>

<template>
  <WorkshopEditorLayout
    :title="CREATURE_EDITOR_TEXT.createTitle"
    :section-key="BESTIARY_WORKSHOP_KEY"
  >
    <WorkshopAccessGate>
      <!-- Редактор разбирает разметку средствами браузера -->
      <ClientOnly>
        <CreatureEditor @saved="handleSaved" />
      </ClientOnly>
    </WorkshopAccessGate>
  </WorkshopEditorLayout>
</template>
