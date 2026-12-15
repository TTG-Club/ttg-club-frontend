<script setup lang="ts">
  import { useWorkshopCreatePage } from '~workshop/composables';
  import { WorkshopAccessGate } from '~workshop/gate';
  import { WorkshopEditorLayout } from '~workshop/layout';
  import { OPTION_EDITOR_TEXT, OPTIONS_WORKSHOP_KEY } from '~workshop/model';
  import { OptionEditor } from '~workshop/options';

  definePageMeta({ layout: 'section' });

  // Служебная страница, поисковикам она не нужна
  useSeoMeta({
    title: OPTION_EDITOR_TEXT.createTitle,
    robots: 'noindex, nofollow',
  });

  const handleSaved = useWorkshopCreatePage(OPTIONS_WORKSHOP_KEY, true);
</script>

<template>
  <WorkshopEditorLayout
    :title="OPTION_EDITOR_TEXT.createTitle"
    :section-key="OPTIONS_WORKSHOP_KEY"
  >
    <WorkshopAccessGate>
      <!-- Редактор разбирает разметку средствами браузера -->
      <ClientOnly>
        <OptionEditor @saved="handleSaved" />
      </ClientOnly>
    </WorkshopAccessGate>
  </WorkshopEditorLayout>
</template>
