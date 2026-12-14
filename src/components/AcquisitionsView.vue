<script setup>
import { ref, computed, onMounted } from "vue";
import api from "../services/api";
import AcquisitionStickerPrintDialog from "./AcquisitionStickerPrintDialog.vue";

const acquisitions = ref([]);
const itemTypes = ref([]);
const suppliers = ref([]);

const loading = ref(false);
const saving = ref(false);
const errorMessage = ref("");
const successMessage = ref("");
const search = ref("");

const createDialog = ref(false);
const detailsDialog = ref(false);
const selectedAcquisition = ref(null);
const formError = ref("");
const stickerDialog = ref(false);

const acquisitionStickerItems = computed(() => {
  const acquisition = selectedAcquisition.value;

  if (!acquisition?.lines?.length) return [];

  return acquisition.lines.flatMap((line) => {
    return (line.propertyNumbers || []).map((propertyNumber, index) => ({
      propertyNumber,
      itemName: line.itemName || "—",

      // Acquisition details currently provide unit price and purchase date.
      amount: line.unitPrice,
      datePurchased: acquisition.purchaseDate,

      // These are optional because the current acquisition details
      // response may not include individual serial numbers.
      serialNumber: line.serialNumbers?.[index] || "",
    }));
  });
});

function newLine() {
  return {
    itemTypeId: null,
    supplierId: null,
    itemName: "",
    description: "",
    quantity: 1,
    unitMeasurement: "Unit",
    unitPrice: 0,
    dateDelivered: null,
    remarks: "",
    serialNumbersText: "",
  };
}

function newForm() {
  return {
    fundType: "",
    fundCluster: "",
    purchaseOrder: "",
    purchaseDate: "",
    activityName: "",
    procurementMode: "",
    lines: [newLine()],
  };
}

const form = ref(newForm());

const totalAcquisitions = computed(() => acquisitions.value.length);

const totalEquipment = computed(() =>
  acquisitions.value.reduce((total, acquisition) => {
    return (
      total +
      (acquisition.lines || []).reduce(
        (lineTotal, line) => lineTotal + Number(line.quantity || 0),
        0,
      )
    );
  }, 0),
);

const estimatedTotal = computed(() =>
  form.value.lines.reduce((total, line) => {
    return total + Number(line.quantity || 0) * Number(line.unitPrice || 0);
  }, 0),
);

const filteredAcquisitions = computed(() => {
  const keyword = search.value.trim().toLowerCase();

  if (!keyword) return acquisitions.value;

  return acquisitions.value.filter((acquisition) => {
    return [
      acquisition.purchaseOrder,
      acquisition.activityName,
      acquisition.fundType,
      acquisition.fundCluster,
    ].some((value) =>
      String(value || "")
        .toLowerCase()
        .includes(keyword),
    );
  });
});

async function loadAcquisitions() {
  loading.value = true;
  errorMessage.value = "";

  try {
    const [acquisitionResponse, itemTypeResponse, supplierResponse] =
      await Promise.all([
        api.get("/acquisitions"),
        api.get("/item-types"),
        api.get("/suppliers"),
      ]);

    acquisitions.value = acquisitionResponse.data;
    itemTypes.value = itemTypeResponse.data;
    suppliers.value = supplierResponse.data;
  } catch (error) {
    console.error("Unable to load acquisitions:", error);
    errorMessage.value =
      error.response?.data?.error ||
      error.response?.data?.message ||
      "Unable to load acquisition records. Please check the backend.";
  } finally {
    loading.value = false;
  }
}

function addLine() {
  form.value.lines.push(newLine());
}

function removeLine(index) {
  if (form.value.lines.length === 1) {
    formError.value = "An acquisition must have at least one equipment line.";
    return;
  }

  form.value.lines.splice(index, 1);
  formError.value = "";
}

function lineTotal(line) {
  return Number(line.quantity || 0) * Number(line.unitPrice || 0);
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  }).format(Number(value || 0));
}

function formatDate(value) {
  if (!value) return "—";

  return new Date(`${value}T00:00:00`).toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

function openCreateDialog() {
  form.value = newForm();
  formError.value = "";
  createDialog.value = true;
}

async function saveAcquisition() {
  formError.value = "";

  const data = form.value;

  if (!data.fundType.trim()) {
    formError.value = "Fund Type is required.";
    return;
  }

  if (!data.purchaseOrder.trim()) {
    formError.value = "Purchase Order is required.";
    return;
  }

  if (!data.purchaseDate) {
    formError.value = "Purchase Date is required.";
    return;
  }

  if (!data.lines.length) {
    formError.value = "Add at least one equipment line.";
    return;
  }

  for (let index = 0; index < data.lines.length; index++) {
    const line = data.lines[index];

    if (!line.itemTypeId) {
      formError.value = `Please select an Item Type for line ${index + 1}.`;
      return;
    }

    if (!line.itemName.trim()) {
      formError.value = `Item Name is required for line ${index + 1}.`;
      return;
    }
    if (!line.description || !line.description.trim()) {
      formError.value = `Description is required for line ${index + 1}.`;
      return;
    }

    if (
      !line.quantity ||
      Number(line.quantity) < 1 ||
      !Number.isInteger(Number(line.quantity))
    ) {
      formError.value = `Quantity for line ${index + 1} must be at least 1.`;
      return;
    }

    if (line.unitPrice === null || Number(line.unitPrice) < 0) {
      formError.value = `Enter a valid Unit Price for line ${index + 1}.`;
      return;
    }
  }

  const payload = {
    fundType: data.fundType.trim(),
    fundCluster: data.fundCluster.trim() || null,
    purchaseOrder: data.purchaseOrder.trim(),
    purchaseDate: data.purchaseDate,
    activityName: data.activityName.trim() || null,
    procurementMode: data.procurementMode.trim() || null,
    lines: data.lines.map((line) => ({
      itemTypeId: line.itemTypeId,
      supplierId: line.supplierId || null,
      itemName: line.itemName.trim(),
      description: line.description.trim(),
      quantity: Number(line.quantity),
      unitMeasurement: line.unitMeasurement.trim() || "Unit",
      unitPrice: Number(line.unitPrice),
      dateDelivered: line.dateDelivered || null,
      remarks: line.remarks.trim() || null,
      serialNumbers: line.serialNumbersText
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean),
    })),
  };

  saving.value = true;

  try {
    const response = await api.post("/acquisitions", payload);

    createDialog.value = false;
    successMessage.value = "Acquisition recorded successfully.";

    await loadAcquisitions();

    // Show the generated property numbers immediately after saving.
    selectedAcquisition.value = response.data;
    detailsDialog.value = true;
  } catch (error) {
    console.error("Acquisition creation failed:", error);

    formError.value =
      error.response?.data?.error ||
      error.response?.data?.message ||
      "Unable to save acquisition. Please check the information.";
  } finally {
    saving.value = false;
  }
}

async function viewAcquisition(acquisition) {
  try {
    const response = await api.get(`/acquisitions/${acquisition.id}`);
    selectedAcquisition.value = response.data;
  } catch (error) {
    console.error("Unable to load acquisition details:", error);
    selectedAcquisition.value = acquisition;
  }

  detailsDialog.value = true;
}

onMounted(loadAcquisitions);
</script>

<template>
  <div>
    <!-- PAGE HEADER -->
    <div class="d-flex flex-wrap align-center justify-space-between mb-6 ga-3">
      <div>
        <div class="text-h5 font-weight-bold">Acquisitions</div>
        <div class="text-body-2 text-grey-darken-1">
          Record and manage newly acquired CHEDRO10 equipment.
        </div>
      </div>

      <div class="d-flex ga-2">
        <v-btn
          prepend-icon="mdi-refresh"
          variant="outlined"
          :loading="loading"
          @click="loadAcquisitions"
        >
          Refresh
        </v-btn>

        <v-btn
          color="primary"
          prepend-icon="mdi-plus"
          @click="openCreateDialog"
        >
          New Acquisition
        </v-btn>
      </div>
    </div>

    <!-- ALERTS -->
    <v-alert
      v-if="errorMessage"
      type="error"
      variant="tonal"
      closable
      class="mb-4"
      @click:close="errorMessage = ''"
    >
      {{ errorMessage }}
    </v-alert>

    <v-alert
      v-if="successMessage"
      type="success"
      variant="tonal"
      closable
      class="mb-4"
      @click:close="successMessage = ''"
    >
      {{ successMessage }}
    </v-alert>

    <!-- SUMMARY CARDS -->
    <v-row class="mb-2">
      <v-col cols="12" md="6">
        <v-card rounded="lg" elevation="1" class="pa-4">
          <v-icon color="primary" size="30">mdi-file-document-multiple</v-icon>
          <div class="text-body-2 text-grey mt-2">Total Acquisitions</div>
          <div class="text-h4 font-weight-bold">
            {{ loading ? "..." : totalAcquisitions }}
          </div>
        </v-card>
      </v-col>

      <v-col cols="12" md="6">
        <v-card rounded="lg" elevation="1" class="pa-4">
          <v-icon color="success" size="30">mdi-package-variant</v-icon>
          <div class="text-body-2 text-grey mt-2">Equipment Acquired</div>
          <div class="text-h4 font-weight-bold">
            {{ loading ? "..." : totalEquipment }}
          </div>
        </v-card>
      </v-col>
    </v-row>

    <!-- ACQUISITION TABLE -->
    <v-card rounded="lg" elevation="1">
      <div class="pa-4">
        <div class="text-h6 font-weight-bold">Acquisition Records</div>
        <div class="text-caption text-grey">
          Purchase orders and their recorded equipment.
        </div>
      </div>

      <v-divider />

      <div class="pa-4">
        <v-text-field
          v-model="search"
          prepend-inner-icon="mdi-magnify"
          label="Search PO number, activity, or fund type"
          variant="outlined"
          density="comfortable"
          hide-details
          clearable
        />
      </div>

      <v-data-table
        :headers="[
          { title: 'PO Number', key: 'purchaseOrder' },
          { title: 'Purchase Date', key: 'purchaseDate' },
          { title: 'Fund Type', key: 'fundType' },
          { title: 'Activity', key: 'activityName' },
          { title: 'Equipment Lines', key: 'lines.length', sortable: false },
          {
            title: 'Actions',
            key: 'actions',
            sortable: false,
            align: 'center',
          },
        ]"
        :items="filteredAcquisitions"
        :loading="loading"
        item-value="id"
        no-data-text="No acquisition records found."
      >
        <template #item.purchaseDate="{ item }">
          {{ formatDate(item.purchaseDate) }}
        </template>

        <template #item.activityName="{ item }">
          {{ item.activityName || "—" }}
        </template>

        <template #item.lines.length="{ item }">
          {{ item.lines?.length || 0 }}
        </template>

        <template #item.actions="{ item }">
          <v-btn
            icon="mdi-eye"
            size="small"
            color="primary"
            variant="text"
            title="View acquisition"
            @click="viewAcquisition(item)"
          />
        </template>
      </v-data-table>
    </v-card>

    <!-- CREATE ACQUISITION DIALOG -->
    <v-dialog v-model="createDialog" max-width="1100" persistent scrollable>
      <v-card rounded="lg">
        <v-card-title class="pa-5">
          <div class="text-h6 font-weight-bold">New Acquisition</div>
          <div class="text-caption text-grey">
            Enter purchase information and add the equipment included in this
            acquisition.
          </div>
        </v-card-title>

        <v-divider />

        <v-card-text class="pa-5">
          <v-alert v-if="formError" type="error" variant="tonal" class="mb-4">
            {{ formError }}
          </v-alert>

          <div class="text-subtitle-1 font-weight-bold mb-3">
            Purchase Information
          </div>

          <v-row>
            <v-col cols="12" md="6">
              <v-text-field
                v-model="form.fundType"
                label="Fund Type *"
                placeholder="e.g. MOOE, CO"
                variant="outlined"
                density="comfortable"
              />
            </v-col>

            <v-col cols="12" md="6">
              <v-text-field
                v-model="form.fundCluster"
                label="Fund Cluster"
                variant="outlined"
                density="comfortable"
              />
            </v-col>

            <v-col cols="12" md="6">
              <v-text-field
                v-model="form.purchaseOrder"
                label="Purchase Order Number *"
                variant="outlined"
                density="comfortable"
              />
            </v-col>

            <v-col cols="12" md="6">
              <v-text-field
                v-model="form.purchaseDate"
                label="Date of Purchase *"
                type="date"
                variant="outlined"
                density="comfortable"
              />
            </v-col>

            <v-col cols="12" md="6">
              <v-text-field
                v-model="form.activityName"
                label="Name of Activity"
                variant="outlined"
                density="comfortable"
              />
            </v-col>

            <v-col cols="12" md="6">
              <v-text-field
                v-model="form.procurementMode"
                label="Mode of Procurement"
                placeholder="e.g. Small Value Procurement"
                variant="outlined"
                density="comfortable"
              />
            </v-col>
          </v-row>

          <v-divider class="my-4" />

          <!-- EQUIPMENT LINES -->
          <div class="d-flex align-center justify-space-between mb-3">
            <div>
              <div class="text-subtitle-1 font-weight-bold">
                Acquisition Items
              </div>
              <div class="text-caption text-grey">
                Add each equipment type and its quantity.
              </div>
            </div>

            <v-btn
              color="primary"
              variant="tonal"
              prepend-icon="mdi-plus"
              @click="addLine"
            >
              Add Item Line
            </v-btn>
          </div>

          <v-card
            v-for="(line, index) in form.lines"
            :key="index"
            variant="outlined"
            rounded="lg"
            class="mb-4"
          >
            <div
              class="d-flex align-center justify-space-between pa-3 bg-grey-lighten-4"
            >
              <div class="font-weight-bold">Equipment Line {{ index + 1 }}</div>

              <v-btn
                icon="mdi-delete"
                color="error"
                variant="text"
                size="small"
                title="Remove line"
                @click="removeLine(index)"
              />
            </div>

            <v-divider />

            <v-card-text>
              <v-row>
                <v-col cols="12" md="6">
                  <v-select
                    v-model="line.itemTypeId"
                    :items="itemTypes.filter((type) => type.isActive !== false)"
                    item-title="typeName"
                    item-value="id"
                    label="Item Type *"
                    variant="outlined"
                    density="comfortable"
                  />
                </v-col>

                <v-col cols="12" md="6">
                  <v-select
                    v-model="line.supplierId"
                    :items="suppliers"
                    item-title="supplierName"
                    item-value="id"
                    label="Supplier"
                    variant="outlined"
                    density="comfortable"
                    clearable
                  />
                </v-col>

                <v-col cols="12" md="6">
                  <v-text-field
                    v-model="line.itemName"
                    label="Equipment Name *"
                    placeholder="e.g. Laptop"
                    variant="outlined"
                    density="comfortable"
                  />
                </v-col>

                <v-col cols="12">
                  <v-textarea
                    v-model="line.description"
                    label="Description *"
                    placeholder="Enter equipment specifications, brand, model, and other relevant details."
                    variant="outlined"
                    density="comfortable"
                    rows="2"
                    auto-grow
                  />
                </v-col>

                <v-col cols="12" sm="6" md="3">
                  <v-text-field
                    v-model.number="line.quantity"
                    label="Quantity *"
                    type="number"
                    min="1"
                    step="1"
                    variant="outlined"
                    density="comfortable"
                  />
                </v-col>

                <v-col cols="12" sm="6" md="3">
                  <v-text-field
                    v-model="line.unitMeasurement"
                    label="Unit of Measurement"
                    variant="outlined"
                    density="comfortable"
                  />
                </v-col>

                <v-col cols="12" sm="6" md="3">
                  <v-text-field
                    v-model.number="line.unitPrice"
                    label="Unit Price (₱) *"
                    type="number"
                    min="0"
                    step="0.01"
                    variant="outlined"
                    density="comfortable"
                  />
                </v-col>

                <v-col cols="12" sm="6" md="3">
                  <v-text-field
                    :model-value="formatCurrency(lineTotal(line))"
                    label="Line Total"
                    variant="outlined"
                    density="comfortable"
                    readonly
                  />
                </v-col>

                <v-col cols="12" md="6">
                  <v-text-field
                    v-model="line.dateDelivered"
                    label="Date Delivered"
                    type="date"
                    variant="outlined"
                    density="comfortable"
                  />
                </v-col>

                <v-col cols="12" md="6">
                  <v-text-field
                    v-model="line.serialNumbersText"
                    label="Serial Numbers (optional)"
                    placeholder="Separate multiple serial numbers with commas"
                    variant="outlined"
                    density="comfortable"
                    hint="Enter one serial number per physical unit, separated by commas."
                    persistent-hint
                  />
                </v-col>

                <v-col cols="12">
                  <v-textarea
                    v-model="line.remarks"
                    label="Remarks"
                    rows="2"
                    variant="outlined"
                    density="comfortable"
                    hide-details
                  />
                </v-col>
              </v-row>
            </v-card-text>
          </v-card>

          <v-card color="blue-grey-lighten-5" rounded="lg" class="pa-4">
            <div class="d-flex align-center justify-space-between">
              <div class="text-subtitle-1 font-weight-bold">
                Estimated Acquisition Total
              </div>
              <div class="text-h5 font-weight-bold text-primary">
                {{ formatCurrency(estimatedTotal) }}
              </div>
            </div>
            <div class="text-caption text-grey-darken-1 mt-1">
              Calculated from quantity multiplied by unit price for all lines.
            </div>
          </v-card>

          <v-alert type="info" variant="tonal" class="mt-4">
            Each physical unit will be registered individually and receive its
            own automatically generated property number when this acquisition is
            saved.
          </v-alert>
        </v-card-text>

        <v-divider />

        <v-card-actions class="pa-4">
          <v-spacer />

          <v-btn
            variant="outlined"
            :disabled="saving"
            @click="createDialog = false"
          >
            Cancel
          </v-btn>

          <v-btn
            color="primary"
            prepend-icon="mdi-content-save"
            :loading="saving"
            @click="saveAcquisition"
          >
            Save Acquisition
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- ACQUISITION DETAILS DIALOG -->
    <v-dialog v-model="detailsDialog" max-width="1000" scrollable>
      <v-card v-if="selectedAcquisition" rounded="lg">
        <v-card-title class="pa-5">
          <div class="text-h6 font-weight-bold">Acquisition Details</div>
          <div class="text-caption text-grey">
            Purchase Order: {{ selectedAcquisition.purchaseOrder }}
          </div>
        </v-card-title>

        <v-divider />

        <v-card-text class="pa-5">
          <v-row>
            <v-col cols="12" md="6">
              <div class="text-caption text-grey">Fund Type</div>
              <div class="font-weight-medium">
                {{ selectedAcquisition.fundType || "—" }}
              </div>
            </v-col>

            <v-col cols="12" md="6">
              <div class="text-caption text-grey">Fund Cluster</div>
              <div class="font-weight-medium">
                {{ selectedAcquisition.fundCluster || "—" }}
              </div>
            </v-col>

            <v-col cols="12" md="6">
              <div class="text-caption text-grey">Purchase Date</div>
              <div class="font-weight-medium">
                {{ formatDate(selectedAcquisition.purchaseDate) }}
              </div>
            </v-col>

            <v-col cols="12" md="6">
              <div class="text-caption text-grey">Procurement Mode</div>
              <div class="font-weight-medium">
                {{ selectedAcquisition.procurementMode || "—" }}
              </div>
            </v-col>

            <v-col cols="12">
              <div class="text-caption text-grey">Activity Name</div>
              <div class="font-weight-medium">
                {{ selectedAcquisition.activityName || "—" }}
              </div>
            </v-col>
          </v-row>

          <v-divider class="my-4" />

          <div class="text-subtitle-1 font-weight-bold mb-3">
            Equipment Acquired
          </div>

          <v-card
            v-for="(line, index) in selectedAcquisition.lines || []"
            :key="line.id || index"
            variant="outlined"
            rounded="lg"
            class="mb-3"
          >
            <v-card-text>
              <div class="d-flex justify-space-between flex-wrap ga-2">
                <div>
                  <div class="font-weight-bold">
                    {{ line.itemName }}
                  </div>
                  <div class="text-caption text-grey">
                    {{ line.itemTypeName }} · {{ line.quantity }}
                    {{ line.unitMeasurement }}
                  </div>
                </div>

                <div class="font-weight-bold">
                  {{ formatCurrency(line.totalPrice) }}
                </div>
              </div>

              <div class="text-body-2 mt-2">
                Supplier: {{ line.supplierName || "—" }}
              </div>

              <div class="text-body-2">
                Unit Price: {{ formatCurrency(line.unitPrice) }}
              </div>

              <div class="text-body-2">
                Date Delivered: {{ formatDate(line.dateDelivered) }}
              </div>

              <div class="text-body-2 mt-2" v-if="line.remarks">
                Remarks: {{ line.remarks }}
              </div>

              <v-divider class="my-3" />

              <div class="text-subtitle-2 font-weight-bold mb-2">
                Generated Property Numbers
              </div>

              <div
                v-if="line.propertyNumbers?.length"
                class="d-flex flex-wrap ga-2"
              >
                <v-chip
                  v-for="number in line.propertyNumbers"
                  :key="number"
                  color="success"
                  variant="tonal"
                  size="small"
                >
                  {{ number }}
                </v-chip>
              </div>

              <div v-else class="text-caption text-grey">
                No property numbers returned for this line.
              </div>
            </v-card-text>
          </v-card>
        </v-card-text>

        <v-divider />

        <v-card-actions class="pa-4 flex-wrap">
          <v-btn
            color="primary"
            variant="tonal"
            prepend-icon="mdi-printer"
            :disabled="!acquisitionStickerItems.length"
            @click="stickerDialog = true"
          >
            Prepare Property Stickers
          </v-btn>

          <v-spacer />

          <v-btn color="primary" variant="text" @click="detailsDialog = false">
            Close
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    <!-- ACQUISITION PROPERTY STICKER PRINT DIALOG -->
    <AcquisitionStickerPrintDialog
      v-model="stickerDialog"
      :items="acquisitionStickerItems"
    />
  </div>
</template>
