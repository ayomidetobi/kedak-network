<script setup lang="ts">
import { computed } from 'vue'
import type { HelpBlock } from '../types'
import HelpInline from './HelpInline.vue'
import { slugify } from '../utils/text'

/**
 * Renders structured article blocks. No raw HTML is ever injected. `goContext` is the small
 * label above each app link ("In Ops" for the staff guide).
 */
const props = withDefaults(defineProps<{ blocks: HelpBlock[]; goContext?: string }>(), {
  goContext: 'In your workspace',
})

type GoBlock = Extract<HelpBlock, { type: 'go' }>
type Piece =
  { kind: 'block'; block: Exclude<HelpBlock, GoBlock> } | { kind: 'go'; links: GoBlock[] }

/** Consecutive "go" blocks are shown together as one group of app links. */
const pieces = computed<Piece[]>(() => {
  const out: Piece[] = []
  for (const block of props.blocks) {
    if (block.type === 'go') {
      const last = out[out.length - 1]
      if (last?.kind === 'go') last.links.push(block)
      else out.push({ kind: 'go', links: [block] })
    } else {
      out.push({ kind: 'block', block })
    }
  }
  return out
})

const CALLOUTS = {
  tip: { icon: 'pi pi-lightbulb', label: 'Tip' },
  note: { icon: 'pi pi-info-circle', label: 'Good to know' },
  warning: { icon: 'pi pi-exclamation-triangle', label: 'Take care' },
} as const
</script>

<template>
  <div class="help-body">
    <template v-for="(piece, index) in pieces" :key="index">
      <div v-if="piece.kind === 'go'" class="help-go-group">
        <RouterLink
          v-for="link in piece.links"
          :key="link.to"
          class="help-go"
          :to="{ name: link.to }"
        >
          <span class="help-go-icon" aria-hidden="true"><i class="pi pi-arrow-up-right"></i></span>
          <span class="help-go-copy">
            <small>{{ goContext }}</small>
            <strong>{{ link.label }}</strong>
          </span>
          <svg
            class="help-go-arrow"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M3 8h10M9 4l4 4-4 4" />
          </svg>
        </RouterLink>
      </div>
      <template v-else>
        <h2
          v-if="piece.block.type === 'h'"
          :id="slugify(piece.block.text)"
          class="help-h"
          tabindex="-1"
        >
          {{ piece.block.text }}
        </h2>
        <p v-else-if="piece.block.type === 'p'"><HelpInline :text="piece.block.text" /></p>
        <ol v-else-if="piece.block.type === 'steps'" class="help-procedure">
          <li v-for="(item, i) in piece.block.items" :key="i">
            <span class="help-procedure-number" aria-hidden="true">{{ i + 1 }}</span>
            <span class="help-procedure-text"><HelpInline :text="item" /></span>
          </li>
        </ol>
        <ul v-else-if="piece.block.type === 'list'" class="help-list">
          <li v-for="(item, i) in piece.block.items" :key="i"><HelpInline :text="item" /></li>
        </ul>
        <aside v-else class="help-callout" :class="`is-${piece.block.type}`">
          <span class="help-callout-icon" aria-hidden="true">
            <i :class="CALLOUTS[piece.block.type].icon"></i>
          </span>
          <p>
            <strong class="help-callout-label">{{ CALLOUTS[piece.block.type].label }}</strong>
            <HelpInline :text="piece.block.text" />
          </p>
        </aside>
      </template>
    </template>
  </div>
</template>
