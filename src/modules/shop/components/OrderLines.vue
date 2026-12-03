<script setup lang="ts">
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { giftPlanLabel } from '../../../marketing/gift/gift'
import type { LinePersonalisation, OrderLine } from '../types'
import { formatMoney } from '../utils'

/**
 * An order's lines (house `.order-items`): name, personalisation and price. Staff (`staff`)
 * also get the logo download link. `loading` = one placeholder line.
 */
const props = withDefaults(
  defineProps<{ lines?: OrderLine[]; loading?: boolean; staff?: boolean; titleId?: string }>(),
  { lines: () => [], loading: false, staff: false, titleId: 'shop-order-items' },
)

function lineName(line: OrderLine): string {
  if (!line.productName && line.giftSubscription)
    return giftPlanLabel(
      line.giftSubscription.plan,
      line.giftSubscription.months,
      line.giftSubscription.seats,
    )
  return line.productName || line.product || (line.finish ? `${line.finish} card` : 'Item')
}

/** The personalisation as text, read according to the line's `personalisationType`. */
function details(line: OrderLine): string[] {
  const value: LinePersonalisation | null | undefined = line.personalisation
  if (!value || line.personalisationType === 'none') return []
  if (line.personalisationType === 'profile') {
    return [value.fullName, value.jobTitle, value.company, value.profileUrl].filter(
      (part): part is string => Boolean(part),
    )
  }
  const out: string[] = []
  if (value.name) out.push(`Name: ${value.name}`)
  if (value.logoUploadId || value.logo)
    out.push(value.logo?.name ? `Logo: ${value.logo.name}` : 'Logo')
  return out
}
</script>

<template>
  <section class="info-card order-items shop-order-items" :aria-labelledby="props.titleId">
    <h2 :id="props.titleId">Items</h2>
    <ul>
      <SkeletonRows v-if="props.loading" :rows="1" label="Loading items">
        <li aria-hidden="true">
          <span class="icon-tile icon-tile--small"><i class="pi pi-box"></i></span>
          <span class="order-item-copy">
            <strong><SkeletonText width="9rem" /></strong>
            <small><SkeletonText width="12rem" /></small>
          </span>
          <span class="order-item-price">
            <small><SkeletonText width="4rem" /></small>
            <strong><SkeletonText width="3rem" /></strong>
          </span>
        </li>
      </SkeletonRows>
      <li v-for="(line, index) in props.lines" v-else :key="index">
        <span class="icon-tile icon-tile--small" aria-hidden="true"
          ><i :class="line.giftSubscription ? 'pi pi-gift' : 'pi pi-box'"></i
        ></span>
        <span class="order-item-copy">
          <strong>{{ lineName(line) }}</strong>
          <small v-if="line.giftSubscription">Gift subscription · emailed</small>
          <small v-if="details(line).length">{{ details(line).join(' · ') }}</small>
          <small v-else-if="line.designName">{{ line.designName }}</small>
          <a
            v-if="props.staff && line.personalisation?.logo?.url"
            :href="line.personalisation.logo.url"
            target="_blank"
            rel="noopener"
            class="shop-logo-download"
            download
          >
            <i class="pi pi-download" aria-hidden="true"></i> Download logo
          </a>
        </span>
        <span class="order-item-price">
          <small>{{ line.quantity }} × {{ formatMoney(line.unitPrice) }}</small>
          <strong>{{
            formatMoney({
              amount: line.unitPrice.amount * line.quantity,
              currency: line.unitPrice.currency,
            })
          }}</strong>
        </span>
      </li>
    </ul>
  </section>
</template>
