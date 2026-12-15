<script setup lang="ts">
  import { useWorkshopCreatePage } from '~workshop/composables';
  import { WorkshopAccessGate } from '~workshop/gate';
  import { WorkshopEditorLayout } from '~workshop/layout';
  import { SPELL_EDITOR_TEXT, SPELLS_WORKSHOP_KEY } from '~workshop/model';
  import { SpellEditor } from '~workshop/spells';

  definePageMeta({ layout: 'section' });

  // Служебная страница, поисковикам она не нужна
  useSeoMeta({
    title: SPELL_EDITOR_TEXT.createTitle,
    robots: 'noindex, nofollow',
  });

  const handleSaved = useWorkshopCreatePage(SPELLS_WORKSHOP_KEY);
</script>

<template>
  <WorkshopEditorLayout
    :title="SPELL_EDITOR_TEXT.createTitle"
    :section-key="SPELLS_WORKSHOP_KEY"
  >
    <WorkshopAccessGate>
      <!-- Редактор разбирает разметку средствами браузера -->
      <ClientOnly>
        <SpellEditor @saved="handleSaved" />
      </ClientOnly>
    </WorkshopAccessGate>
  </WorkshopEditorLayout>
</template>
