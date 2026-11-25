<script setup lang="ts">
import { ref } from 'vue'

/** How to add the copied signature in each email app, as numbered steps in tabs. */
const apps = [
  {
    key: 'gmail',
    label: 'Gmail',
    steps: [
      'Click “Copy signature” above.',
      'In Gmail, open Settings (gear icon) → See all settings.',
      'On the General tab, scroll to Signature and click “Create new”.',
      'Name it, then paste (Ctrl+V or ⌘V) into the signature box.',
      'Choose it as the default for new emails and replies.',
      'Scroll down and click “Save changes”.',
    ],
  },
  {
    key: 'outlook-web',
    label: 'Outlook (web)',
    steps: [
      'Click “Copy signature” above.',
      'In Outlook on the web, open Settings (gear icon) → Accounts → Signatures.',
      'Click “New signature” and give it a name.',
      'Paste (Ctrl+V or ⌘V) into the editor.',
      'Pick it as the default for new messages and replies, then click Save.',
    ],
  },
  {
    key: 'outlook-desktop',
    label: 'Outlook (desktop)',
    steps: [
      'Click “Copy signature” above.',
      'Windows: File → Options → Mail → Signatures. Mac: Outlook → Settings → Signatures.',
      'Click New, name the signature and paste into the edit box.',
      'Set it as the default for new messages and replies.',
      'Click OK (Windows) or close the window (Mac) to save.',
    ],
  },
  {
    key: 'apple-mail',
    label: 'Apple Mail',
    steps: [
      'Click “Copy signature” above.',
      'In Mail, open Mail → Settings → Signatures.',
      'Select your account and click + to add a signature.',
      'Untick “Always match my default message font”.',
      'Paste (⌘V) into the preview area on the right.',
      'Choose the signature in the menu at the bottom, then close Settings.',
    ],
  },
]
const active = ref(apps[0]!.key)
</script>

<template>
  <div>
    <div class="ops-tabs sharing-tabs" role="tablist" aria-label="Email app">
      <button
        v-for="app in apps"
        :id="`install-tab-${app.key}`"
        :key="app.key"
        type="button"
        role="tab"
        class="ops-tab"
        :class="{ 'is-active': active === app.key }"
        :aria-selected="active === app.key"
        :aria-controls="`install-panel-${app.key}`"
        @click="active = app.key"
      >
        {{ app.label }}
      </button>
    </div>
    <template v-for="app in apps" :key="app.key">
      <ol
        v-if="active === app.key"
        :id="`install-panel-${app.key}`"
        class="signature-steps"
        role="tabpanel"
        :aria-labelledby="`install-tab-${app.key}`"
      >
        <li v-for="step in app.steps" :key="step">{{ step }}</li>
      </ol>
    </template>
  </div>
</template>
