<script setup>
import { ref, computed } from "vue";

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false,
  },
  item: {
    type: Object,
    default: null,
  },
});

const emit = defineEmits(["update:modelValue"]);

const selectedSize = ref("standard");

const sizes = [
  { title: "Large", subtitle: "3 × 2 inches", value: "large" },
  { title: "Standard", subtitle: "2 × 1.5 inches", value: "standard" },
  { title: "Compact", subtitle: "1.5 × 1 inches", value: "compact" },
];

const sizeDetails = computed(() => {
  return {
    large: { width: 3, height: 2 },
    standard: { width: 2, height: 1.5 },
    compact: { width: 1.5, height: 1 },
  }[selectedSize.value];
});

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

function printSticker() {
  if (!props.item?.propertyNumber) {
    alert("This equipment has no property number.");
    return;
  }

  const item = props.item;
  const size = selectedSize.value;
  const dimensions = sizeDetails.value;

  const propertyNumber = escapeHtml(item.propertyNumber);
  const itemName = escapeHtml(item.itemName || "—");
  const serialNumber = escapeHtml(item.serialNumber || "");
  const amount = escapeHtml(formatAmount(item.amount));
  const dateAcquired = escapeHtml(formatDate(item.datePurchased));

  let details = "";

  if (size === "large") {
    details = `
      <div class="details">
        <div><strong>Item Name:</strong> ${itemName}</div>
        <div><strong>Serial Number:</strong> ${serialNumber || "—"}</div>
        <div><strong>Date Acquired:</strong> ${dateAcquired}</div>
        <div><strong>Purchase Price:</strong> ${amount}</div>
      </div>
    `;
  } else if (size === "standard") {
    details = `
      <div class="details">
        <div><strong>Item:</strong> ${itemName}</div>
        <div><strong>Serial No.:</strong> ${serialNumber || "—"}</div>
      </div>
    `;
  } else {
    details = `
      <div class="compact-item">${itemName}</div>
    `;
  }

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>CHEDRO10 Property Sticker</title>

      <style>
        @page {
          size: ${dimensions.width}in ${dimensions.height}in;
          margin: 0;
        }

        * {
          box-sizing: border-box;
        }

        html, body {
          margin: 0;
          padding: 0;
          width: ${dimensions.width}in;
          height: ${dimensions.height}in;
          font-family: Arial, Helvetica, sans-serif;
          color: #171717;
        }

        .sticker {
          width: ${dimensions.width}in;
          height: ${dimensions.height}in;
          border: 1px solid #333;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          background: white;
        }

        .header {
          background: #e8a900;
          color: white;
          font-weight: bold;
          text-align: center;
          padding: 0.05in 0.08in;
          letter-spacing: 0.3px;
          font-size: ${size === "large" ? "11pt" : size === "standard" ? "8pt" : "6pt"};

          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.08in;
          min-height: ${size === "large" ? "0.40in" : size === "standard" ? "0.32in" : "0.25in"};
        }

        .header img {
          width: ${size === "large" ? "0.32in" : size === "standard" ? "0.25in" : "0.19in"};
          height: ${size === "large" ? "0.32in" : size === "standard" ? "0.25in" : "0.19in"};
          object-fit: contain;
          flex-shrink: 0;
        }

        .header span {
          line-height: 1.1;
        }

        .body {
          flex: 1;
          padding: ${size === "large" ? "0.10in" : "0.07in"};
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: ${size === "compact" ? "0.03in" : "0.06in"};
        }

        .property-label {
          font-size: ${
            size === "large" ? "7pt" : size === "standard" ? "6pt" : "5pt"
          };
          font-weight: bold;
          text-transform: uppercase;
        }

        .property-number {
          font-size: ${
            size === "large" ? "14pt" : size === "standard" ? "10pt" : "9pt"
          };
          font-weight: bold;
          overflow-wrap: anywhere;
          line-height: 1.15;
        }

        .details {
          border-top: 1px solid #999;
          padding-top: 0.05in;
          font-size: ${size === "large" ? "7pt" : "5.5pt"};
          line-height: 1.4;
          overflow-wrap: anywhere;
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
        }

        @media print {
          html, body {
            width: ${dimensions.width}in;
            height: ${dimensions.height}in;
            margin: 0;
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }
        }
      </style>
    </head>

    <body>
      <div class="sticker">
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

        <div class="footer">
          Property of CHEDRO10
        </div>
      </div>

      <script>
        window.onload = function() {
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
    width="calc(100vw - 32px)"
    max-width="480"
    persistent
    scrollable
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card rounded="lg">
      <v-card-title class="pa-5">
        <div class="text-h6 font-weight-bold">Print Property Sticker</div>

        <div
          class="text-caption text-grey"
          style="white-space: normal; overflow-wrap: anywhere; line-height: 1.4"
        >
          Choose the sticker size appropriate for the equipment.
        </div>
      </v-card-title>

      <v-divider />

      <v-card-text class="pa-5">
        <v-alert
          v-if="item"
          type="info"
          variant="tonal"
          density="comfortable"
          class="mb-4"
        >
          <div class="font-weight-bold">{{ item.itemName }}</div>
          <div class="text-caption">
            {{ item.propertyNumber }}
          </div>
        </v-alert>

        <v-radio-group v-model="selectedSize">
          <v-radio
            v-for="size in sizes"
            :key="size.value"
            :value="size.value"
            color="primary"
          >
            <template #label>
              <div>
                <div class="font-weight-medium">{{ size.title }}</div>
                <div class="text-caption text-grey">
                  {{ size.subtitle }}
                </div>
              </div>
            </template>
          </v-radio>
        </v-radio-group>

        <v-divider class="my-3" />

        <div class="text-caption text-grey">
          The sticker will be printed at its selected physical dimensions. Check
          your printer's paper settings before printing.
        </div>
      </v-card-text>

      <v-divider />

      <v-card-actions class="pa-4">
        <v-spacer />

        <v-btn variant="outlined" @click="closeDialog"> Cancel </v-btn>

        <v-btn color="primary" prepend-icon="mdi-printer" @click="printSticker">
          Print Sticker
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
