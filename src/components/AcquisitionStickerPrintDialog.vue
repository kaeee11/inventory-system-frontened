<script setup>
import { ref, watch, computed } from "vue";

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false,
  },
  items: {
    type: Array,
    default: () => [],
  },
});

const emit = defineEmits(["update:modelValue"]);

const sizes = [
  {
    title: "Large",
    subtitle: "3 × 2 inches",
    value: "large",
  },
  {
    title: "Standard",
    subtitle: "2 × 1.5 inches",
    value: "standard",
  },
  {
    title: "Compact",
    subtitle: "1.5 × 1 inch",
    value: "compact",
  },
];

const selectedSizes = ref({});

function suggestedSize(item) {
  const name = String(item.itemName || "").toLowerCase();

  if (
    name.includes("printer") ||
    name.includes("projector") ||
    name.includes("desktop") ||
    name.includes("monitor")
  ) {
    return "large";
  }

  if (
    name.includes("mouse") ||
    name.includes("flash drive") ||
    name.includes("usb")
  ) {
    return "compact";
  }

  return "standard";
}

watch(
  () => [props.modelValue, props.items],
  () => {
    if (!props.modelValue) return;

    const next = {};

    props.items.forEach((item) => {
      next[item.propertyNumber] =
        selectedSizes.value[item.propertyNumber] || suggestedSize(item);
    });

    selectedSizes.value = next;
  },
  { immediate: true, deep: true },
);

const stickerCount = computed(() => props.items.length);

function closeDialog() {
  emit("update:modelValue", false);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatAmount(value) {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }).format(Number(value ?? 0));
}

function formatDate(value) {
  if (!value) return "—";

  return new Date(`${value}T00:00:00`).toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

function stickerHtml(item) {
  const size = selectedSizes.value[item.propertyNumber] || "standard";

  const dimensions = {
    large: { width: 3, height: 2 },
    standard: { width: 2, height: 1.5 },
    compact: { width: 1.5, height: 1 },
  }[size];

  const propertyNumber = escapeHtml(item.propertyNumber);
  const itemName = escapeHtml(item.itemName || "—");
  const serialNumber = escapeHtml(item.serialNumber || "");
  const amount = escapeHtml(formatAmount(item.amount));
  const dateAcquired = escapeHtml(formatDate(item.datePurchased));

  let details = "";

  if (size === "large") {
    details = `
      <div class="details large-details">
        <div><strong>Item Name:</strong> ${itemName}</div>
        <div><strong>Serial Number:</strong> ${serialNumber || "—"}</div>
        <div><strong>Date Acquired:</strong> ${dateAcquired}</div>
        <div><strong>Purchase Price:</strong> ${amount}</div>
      </div>
    `;
  } else if (size === "standard") {
    details = `
      <div class="details standard-details">
        <div><strong>Item:</strong> ${itemName}</div>
        <div><strong>Serial No.:</strong> ${serialNumber || "—"}</div>
      </div>
    `;
  } else {
    details = `
      <div class="compact-item">${itemName}</div>
    `;
  }

  return `
    <div
      class="sticker ${size}"
      style="
        width: ${dimensions.width}in;
        height: ${dimensions.height}in;
      "
    >
      <div class="header">
        <img src="/public/logo.webp" alt="CHED Seal">
        <span>CHEDRO 10 PROPERTY</span>
      </div>

      <div class="body">
        <div>
          <div class="property-label">Property Number</div>
          <div class="property-number">${propertyNumber}</div>
        </div>

        ${details}
      </div>

      <div class="footer">Property of CHEDRO10</div>
    </div>
  `;
}

function printAllStickers() {
  if (!props.items.length) {
    alert("There are no generated property numbers to print.");
    return;
  }

  const stickers = props.items.map(stickerHtml).join("");

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>CHEDRO10 Property Stickers</title>

      <style>
        @page {
          size: A4 portrait;
          margin: 0.25in;
        }

        * {
          box-sizing: border-box;
        }

        html, body {
          margin: 0;
          padding: 0;
          font-family: Arial, Helvetica, sans-serif;
          color: #171717;
          background: white;
          print-color-adjust: exact;
          -webkit-print-color-adjust: exact;
        }

        .sheet {
          width: 7.77in;
          margin: 0 auto;
          font-size: 0;
        }

        .sticker {
          display: inline-flex;
          flex-direction: column;
          vertical-align: top;
          margin: 0.04in;
          border: 1px solid #333;
          overflow: hidden;
          background: white;
          font-size: 10pt;
          break-inside: avoid;
          page-break-inside: avoid;
        }

        .header {
          background: #e8a900;
          color: white;
          font-weight: bold;
          text-align: center;
          padding: 0.05in 0.08in;
          letter-spacing: 0.3px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.08in;
          flex-shrink: 0;
        }

        .large .header {
          min-height: 0.40in;
          font-size: 11pt;
        }

        .standard .header {
          min-height: 0.32in;
          font-size: 8pt;
        }

        .compact .header {
          min-height: 0.25in;
          font-size: 6pt;
        }

        .header img {
          object-fit: contain;
          flex-shrink: 0;
        }

        .large .header img {
          width: 0.32in;
          height: 0.32in;
        }

        .standard .header img {
          width: 0.25in;
          height: 0.25in;
        }

        .compact .header img {
          width: 0.19in;
          height: 0.19in;
        }

        .header span {
          line-height: 1.1;
        }

        .body {
          flex: 1;
          padding: 0.07in;
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 0.06in;
          min-height: 0;
        }

        .compact .body {
          gap: 0.03in;
        }

        .property-label {
          font-weight: bold;
          text-transform: uppercase;
        }

        .large .property-label {
          font-size: 7pt;
        }

        .standard .property-label {
          font-size: 6pt;
        }

        .compact .property-label {
          font-size: 5pt;
        }

        .property-number {
          font-weight: bold;
          overflow-wrap: anywhere;
          line-height: 1.15;
        }

        .large .property-number {
          font-size: 14pt;
        }

        .standard .property-number {
          font-size: 10pt;
        }

        .compact .property-number {
          font-size: 9pt;
        }

        .details {
          border-top: 1px solid #999;
          padding-top: 0.05in;
          overflow-wrap: anywhere;
        }

        .large-details {
          font-size: 7pt;
          line-height: 1.4;
        }

        .standard-details {
          font-size: 5.5pt;
          line-height: 1.4;
        }

        .compact-item {
          font-size: 5.5pt;
          font-weight: bold;
          overflow-wrap: anywhere;
          line-height: 1.1;
        }

        .footer {
          text-align: center;
          font-size: 4.5pt;
          padding: 0.03in;
          border-top: 1px solid #ccc;
          flex-shrink: 0;
        }

        @media print {
          .sheet {
            width: 100%;
          }

          .sticker {
            break-inside: avoid;
            page-break-inside: avoid;
          }
        }
      </style>
    </head>

    <body>
      <div class="sheet">
        ${stickers}
      </div>

      <script>
        window.onload = async function () {
          const images = Array.from(document.images);

          await Promise.all(
            images.map((img) => {
              if (img.complete) return Promise.resolve();

              return new Promise((resolve) => {
                img.onload = resolve;
                img.onerror = resolve;
              });
            })
          );

          window.focus();
          window.print();
        };
      <\/script>
    </body>
    </html>
  `;

  const printWindow = window.open("", "_blank");

  if (!printWindow) {
    alert("Please allow pop-ups for this application to print stickers.");
    return;
  }

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    max-width="850"
    width="calc(100vw - 32px)"
    scrollable
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card rounded="lg">
      <v-card-title class="pa-5">
        <div class="text-h6 font-weight-bold">Prepare Property Stickers</div>

        <div class="text-caption text-grey">
          Select the sticker size for each equipment item before printing.
        </div>
      </v-card-title>

      <v-divider />

      <v-card-text class="pa-5">
        <v-alert type="info" variant="tonal" density="comfortable" class="mb-4">
          {{ stickerCount }} sticker(s) will be arranged on A4 bond paper.
          Suggested sizes are automatically selected based on the equipment
          name. You can change each one below.
        </v-alert>

        <v-alert v-if="!items.length" type="warning" variant="tonal">
          No generated property numbers are available for this acquisition.
        </v-alert>

        <v-table v-else density="comfortable">
          <thead>
            <tr>
              <th>Equipment</th>
              <th>Property Number</th>
              <th style="min-width: 190px">Sticker Size</th>
            </tr>
          </thead>

          <tbody>
            <tr v-for="item in items" :key="item.propertyNumber">
              <td class="font-weight-medium">
                {{ item.itemName }}
              </td>

              <td class="text-caption">
                {{ item.propertyNumber }}
              </td>

              <td>
                <v-select
                  v-model="selectedSizes[item.propertyNumber]"
                  :items="sizes"
                  item-title="title"
                  item-value="value"
                  density="compact"
                  variant="outlined"
                  hide-details
                >
                  <template #item="{ props: itemProps, item }">
                    <v-list-item v-bind="itemProps" :subtitle="item.subtitle" />
                  </template>
                </v-select>
              </td>
            </tr>
          </tbody>
        </v-table>

        <div class="text-caption text-grey mt-4">
          Paper: A4 portrait · Actual sticker dimensions are preserved. Check
          the browser print preview before printing.
        </div>
      </v-card-text>

      <v-divider />

      <v-card-actions class="pa-4">
        <v-spacer />

        <v-btn variant="outlined" @click="closeDialog"> Cancel </v-btn>

        <v-btn
          color="primary"
          prepend-icon="mdi-printer"
          :disabled="!items.length"
          @click="printAllStickers"
        >
          Print All Stickers
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
