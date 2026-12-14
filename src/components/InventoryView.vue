<script setup>
import { ref, computed, onMounted } from "vue";
import api from "../services/api";
import PropertyStickerDialog from "./PropertyStickerDialog.vue";

const items = ref([]);
const categories = ref([]);
const itemTypes = ref([]);

const loading = ref(false);
const errorMessage = ref("");

const search = ref("");
const categoryId = ref(null);
const itemTypeId = ref(null);
const status = ref(null);
const acquisitionType = ref(null);

const detailsDialog = ref(false);
const selectedItem = ref(null);

const formDialog = ref(false);
const editDialog = ref(false);
const editing = ref(false);
const editError = ref("");
const stickerDialog = ref(false);
const stickerItem = ref(null);

function openSticker(item) {
  stickerItem.value = { ...item };
  stickerDialog.value = true;
}

const editItem = ref({
  id: null,
  propertyNumber: "",
  itemName: "",
  description: "",
  categoryId: null,
  itemTypeId: null,
  supplierId: null,
  serialNumber: "",
  amount: 0,
  datePurchased: null,
  dateDelivered: null,
  purchaseReference: "",
  unitMeasurement: "Unit",
  status: "ACTIVE",
  remarks: "",
  accountableEmployeeId: null,
});
const saving = ref(false);
const generatingNumber = ref(false);
const formError = ref("");
const successMessage = ref("");

const suppliers = ref([]);
const plantillaEmployees = ref([]);

const newItem = ref({
  propertyNumber: "",
  itemName: "",
  description: "",
  categoryId: null,
  itemTypeId: null,
  supplierId: null,
  serialNumber: "",
  amount: 0,
  datePurchased: null,
  dateDelivered: null,
  purchaseReference: "",
  unitMeasurement: "Unit",
  status: "ACTIVE",
  remarks: "",
  accountableEmployeeId: null,
});

const statusOptions = ["ACTIVE", "UNDER_REPAIR", "RETIRED", "LOST", "DISPOSED"];

const acquisitionOptions = [
  { title: "New Acquisition", value: "NEW" },
  { title: "Existing Equipment", value: "EXISTING" },
];

const headers = [
  { title: "Property Number", key: "propertyNumber" },
  { title: "Item Name", key: "itemName" },
  { title: "Category", key: "categoryName" },
  { title: "Item Type", key: "itemTypeName" },
  { title: "Amount", key: "amount", align: "end" },
  { title: "Date Added", key: "createdAt" },
  { title: "Status", key: "status" },
  { title: "Actions", key: "actions", sortable: false },
];

const filteredItemTypes = computed(() => {
  if (!categoryId.value) return itemTypes.value;

  return itemTypes.value.filter((type) => type.categoryId === categoryId.value);
});

const formItemTypes = computed(() => {
  if (!newItem.value.categoryId) return [];

  return itemTypes.value.filter(
    (type) => type.categoryId === newItem.value.categoryId,
  );
});

const editItemTypes = computed(() => {
  if (!editItem.value.categoryId) return [];

  return itemTypes.value.filter(
    (type) => type.categoryId === editItem.value.categoryId,
  );
});

async function loadItems() {
  loading.value = true;
  errorMessage.value = "";

  try {
    const params = {};

    const keyword = (search.value ?? "").trim();

    if (keyword) {
      params.search = keyword;
    }

    if (categoryId.value) {
      params.categoryId = categoryId.value;
    }

    if (itemTypeId.value) {
      params.itemTypeId = itemTypeId.value;
    }

    if (status.value) {
      params.status = status.value;
    }

    if (acquisitionType.value) {
      params.acquisitionType = acquisitionType.value;
    }

    const response = await api.get("/items/filter", { params });

    items.value = response.data;
  } catch (error) {
    console.error("Unable to load inventory:", error);

    errorMessage.value = "Unable to load inventory records. Please try again.";
  } finally {
    loading.value = false;
  }
}

async function loadOptions() {
  try {
    const [
      categoryResponse,
      itemTypeResponse,
      supplierResponse,
      employeeResponse,
    ] = await Promise.all([
      api.get("/categories"),
      api.get("/item-types"),
      api.get("/suppliers"),
      api.get("/employees?employmentType=PLANTILLA"),
    ]);

    categories.value = categoryResponse.data;
    itemTypes.value = itemTypeResponse.data;
    suppliers.value = supplierResponse.data;
    plantillaEmployees.value = employeeResponse.data.filter(
      (employee) => employee.isActive === true,
    );
  } catch (error) {
    console.error("Unable to load form options:", error);
    errorMessage.value =
      "Unable to load category, item type, supplier, or employee options.";
  }
}

function resetFilters() {
  search.value = "";
  categoryId.value = null;
  itemTypeId.value = null;
  status.value = null;
  acquisitionType.value = null;
  loadItems();
}

function viewItem(item) {
  selectedItem.value = item;
  detailsDialog.value = true;
}

async function openEditDialog(item) {
  editError.value = "";
  editing.value = true;

  try {
    const response = await api.get(`/items/${item.id}`);
    const data = response.data;

    editItem.value = {
      id: data.id,
      propertyNumber: data.propertyNumber,
      itemName: data.itemName ?? "",
      description: data.description ?? "",
      categoryId: data.categoryId,
      itemTypeId: data.itemTypeId,
      supplierId: data.supplierId ?? null,
      serialNumber: data.serialNumber ?? "",
      amount: Number(data.amount ?? 0),
      datePurchased: data.datePurchased ?? null,
      dateDelivered: data.dateDelivered ?? null,
      purchaseReference: data.purchaseReference ?? "",
      unitMeasurement: data.unitMeasurement ?? "Unit",
      status: data.status ?? "ACTIVE",
      remarks: data.remarks ?? "",
      accountableEmployeeId: data.accountableEmployeeId ?? null,
    };

    editDialog.value = true;
  } catch (error) {
    console.error("Unable to load equipment for editing:", error);

    errorMessage.value =
      error.response?.data?.message || "Unable to load equipment details.";
  } finally {
    editing.value = false;
  }
}

async function saveEditedItem() {
  editError.value = "";

  const form = editItem.value;

  if (!form.itemName.trim()) {
    editError.value = "Item name is required.";
    return;
  }

  if (!form.categoryId || !form.itemTypeId) {
    editError.value = "Please select a category and item type.";
    return;
  }

  if (form.amount === null || Number(form.amount) < 0) {
    editError.value = "Please enter a valid amount.";
    return;
  }

  editing.value = true;

  try {
    const payload = {
      itemName: form.itemName.trim(),
      description: form.description,
      categoryId: form.categoryId,
      itemTypeId: form.itemTypeId,
      supplierId: form.supplierId,
      serialNumber: form.serialNumber,
      amount: Number(form.amount),
      datePurchased: form.datePurchased || null,
      dateDelivered: form.dateDelivered || null,
      purchaseReference: form.purchaseReference,
      unitMeasurement: form.unitMeasurement,
      status: form.status,
      remarks: form.remarks,
      accountableEmployeeId: form.accountableEmployeeId,
    };

    await api.put(`/items/${form.id}`, payload);

    editDialog.value = false;

    await loadItems();

    successMessage.value = "Equipment updated successfully.";
  } catch (error) {
    console.error("Equipment update failed:", error);

    editError.value =
      error.response?.data?.message ||
      "Unable to update equipment. Please check the information.";
  } finally {
    editing.value = false;
  }
}

function formatAmount(amount) {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }).format(amount ?? 0);
}

function formatDateTime(date) {
  if (!date) return "—";

  return new Date(date).toLocaleString("en-PH", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function statusColor(value) {
  const colors = {
    ACTIVE: "success",
    UNDER_REPAIR: "warning",
    RETIRED: "secondary",
    LOST: "error",
    DISPOSED: "grey",
  };

  return colors[value] || "secondary";
}

function resetNewItem() {
  newItem.value = {
    propertyNumber: "",
    itemName: "",
    description: "",
    categoryId: null,
    itemTypeId: null,
    supplierId: null,
    serialNumber: "",
    amount: 0,
    datePurchased: null,
    dateDelivered: null,
    purchaseReference: "",
    unitMeasurement: "Unit",
    status: "ACTIVE",
    remarks: "",
    accountableEmployeeId: null,
  };

  formError.value = "";
}

function openAddExistingDialog() {
  resetNewItem();
  formDialog.value = true;
}

async function generateOldPropertyNumber() {
  formError.value = "";

  if (!newItem.value.itemTypeId) {
    formError.value = "Please select an item type first.";
    return;
  }

  if (!newItem.value.datePurchased) {
    formError.value = "Please enter the purchase date first.";
    return;
  }

  generatingNumber.value = true;

  try {
    const response = await api.post("/items/generate-old-property-number", {
      itemTypeId: newItem.value.itemTypeId,
      purchaseDate: newItem.value.datePurchased,
    });

    newItem.value.propertyNumber = response.data.propertyNumber;
  } catch (error) {
    console.error("OLD property number generation failed:", error);

    formError.value =
      error.response?.data?.message ||
      "Unable to generate OLD property number.";
  } finally {
    generatingNumber.value = false;
  }
}

async function saveExistingItem() {
  formError.value = "";
  successMessage.value = "";

  const form = newItem.value;

  if (!form.propertyNumber.trim()) {
    formError.value =
      "Enter an existing property number or generate an OLD property number.";
    return;
  }

  if (!form.itemName.trim()) {
    formError.value = "Item name is required.";
    return;
  }

  if (!form.categoryId || !form.itemTypeId) {
    formError.value = "Please select a category and item type.";
    return;
  }

  if (form.amount === null || form.amount === "" || Number(form.amount) < 0) {
    formError.value = "Please enter a valid amount.";
    return;
  }

  saving.value = true;

  try {
    const payload = {
      ...form,
      propertyNumber: form.propertyNumber.trim(),
      itemName: form.itemName.trim(),
      amount: Number(form.amount),
    };

    await api.post("/items/existing", payload);

    // Preserve the saved details for printing.
    const savedStickerItem = {
      propertyNumber: form.propertyNumber,
      itemName: form.itemName,
      serialNumber: form.serialNumber,
      amount: form.amount,
      datePurchased: form.datePurchased,
    };

    formDialog.value = false;
    resetNewItem();

    await loadItems();

    successMessage.value = "Existing equipment registered successfully.";

    // Offer the property sticker immediately after registration.
    openSticker(savedStickerItem);
  } catch (error) {
    console.error("Existing equipment registration failed:", error);

    formError.value =
      error.response?.data?.message ||
      "Unable to register existing equipment. Please check the information.";
  } finally {
    saving.value = false;
  }
}

onMounted(async () => {
  await loadOptions();
  await loadItems();
});
</script>

<template>
  <div>
    <div class="d-flex flex-wrap align-center justify-space-between mb-6">
      <div>
        <div class="text-h5 font-weight-bold">Inventory Management</div>
        <div class="text-body-2 text-grey-darken-1">
          Manage and monitor all CHEDRO10 equipment and properties.
        </div>
      </div>

      <div class="d-flex ga-2">
        <v-btn
          color="primary"
          prepend-icon="mdi-plus"
          @click="openAddExistingDialog"
        >
          Add Existing Equipment
        </v-btn>

        <v-btn
          color="primary"
          prepend-icon="mdi-refresh"
          variant="outlined"
          :loading="loading"
          @click="loadItems"
        >
          Refresh
        </v-btn>
      </div>
    </div>

    <v-card rounded="lg" elevation="1" class="mb-5">
      <v-card-title class="text-h6 pa-4">
        Search and Filter Equipment
      </v-card-title>

      <v-divider />

      <v-card-text>
        <v-row>
          <v-col cols="12" md="4">
            <v-text-field
              v-model="search"
              label="Search property number or item name"
              prepend-inner-icon="mdi-magnify"
              variant="outlined"
              density="comfortable"
              clearable
              hide-details
              @keyup.enter="loadItems"
            />
          </v-col>

          <v-col cols="12" md="4">
            <v-select
              v-model="categoryId"
              :items="categories"
              item-title="categoryName"
              item-value="id"
              label="Category"
              variant="outlined"
              density="comfortable"
              clearable
              hide-details
              @update:model-value="itemTypeId = null"
            />
          </v-col>

          <v-col cols="12" md="4">
            <v-select
              v-model="itemTypeId"
              :items="filteredItemTypes"
              item-title="typeName"
              item-value="id"
              label="Item Type"
              variant="outlined"
              density="comfortable"
              clearable
              hide-details
            />
          </v-col>

          <v-col cols="12" md="4">
            <v-select
              v-model="status"
              :items="statusOptions"
              label="Equipment Status"
              variant="outlined"
              density="comfortable"
              clearable
              hide-details
            />
          </v-col>

          <v-col cols="12" md="4">
            <v-select
              v-model="acquisitionType"
              :items="acquisitionOptions"
              label="Acquisition Type"
              variant="outlined"
              density="comfortable"
              clearable
              hide-details
            />
          </v-col>

          <v-col cols="12" sm="6" md="2">
            <v-btn
              color="primary"
              prepend-icon="mdi-magnify"
              block
              @click="loadItems"
            >
              Apply
            </v-btn>
          </v-col>

          <v-col cols="12" sm="6" md="2">
            <v-btn
              color="secondary"
              prepend-icon="mdi-filter-remove"
              variant="outlined"
              block
              @click="resetFilters"
            >
              Clear
            </v-btn>
          </v-col>
        </v-row>
      </v-card-text>
    </v-card>

    <v-alert v-if="errorMessage" type="error" variant="tonal" class="mb-4">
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

    <v-card rounded="lg" elevation="1">
      <div class="d-flex align-center justify-space-between pa-4">
        <div>
          <div class="text-h6 font-weight-bold">Equipment Records</div>
          <div class="text-caption text-grey">
            {{ items.length }} record(s) found
          </div>
        </div>
      </div>

      <v-divider />

      <v-data-table
        :headers="headers"
        :items="items"
        :loading="loading"
        item-value="id"
        hover
        items-per-page="10"
      >
        <template #item.createdAt="{ item }">
          {{ formatDateTime(item.createdAt) }}
        </template>
        <template #item.amount="{ item }">
          {{ formatAmount(item.amount) }}
        </template>

        <template #item.status="{ item }">
          <v-chip
            :color="statusColor(item.status)"
            size="small"
            variant="tonal"
          >
            {{ item.status }}
          </v-chip>
        </template>

        <template #item.actions="{ item }">
          <v-btn
            icon="mdi-eye"
            variant="text"
            color="primary"
            size="small"
            title="View equipment details"
            @click="viewItem(item)"
          />
          <v-btn
            icon="mdi-printer"
            variant="text"
            color="success"
            size="small"
            title="Print property sticker"
            @click="openSticker(item)"
          />
          <v-btn
            icon="mdi-pencil"
            variant="text"
            color="warning"
            size="small"
            title="Edit equipment"
            :loading="editing"
            @click="openEditDialog(item)"
          />
        </template>

        <template #no-data>
          <div class="pa-8 text-center text-grey">
            No equipment records found.
          </div>
        </template>
      </v-data-table>
    </v-card>

    <v-dialog v-model="detailsDialog" max-width="750">
      <v-card v-if="selectedItem" rounded="lg">
        <v-card-title class="d-flex align-center justify-space-between pa-5">
          <div>
            <div class="text-h6 font-weight-bold">Equipment Details</div>
            <div class="text-caption text-grey">
              {{ selectedItem.propertyNumber }}
            </div>
          </div>

          <v-btn
            icon="mdi-close"
            variant="text"
            @click="detailsDialog = false"
          />
        </v-card-title>

        <v-divider />

        <v-card-text class="pa-5">
          <div class="text-subtitle-1 font-weight-bold mb-3">
            General Information
          </div>

          <v-row>
            <v-col cols="12" sm="6">
              <div class="text-caption text-grey">Item Name</div>
              <div class="font-weight-medium">{{ selectedItem.itemName }}</div>
            </v-col>

            <v-col cols="12" sm="6">
              <div class="text-caption text-grey">Property Number</div>
              <div class="font-weight-medium">
                {{ selectedItem.propertyNumber }}
              </div>
            </v-col>

            <v-col cols="12" sm="6">
              <div class="text-caption text-grey">Category</div>
              <div>{{ selectedItem.categoryName }}</div>
            </v-col>

            <v-col cols="12" sm="6">
              <div class="text-caption text-grey">Item Type</div>
              <div>{{ selectedItem.itemTypeName }}</div>
            </v-col>

            <v-col cols="12" sm="6">
              <div class="text-caption text-grey">Serial Number</div>
              <div>{{ selectedItem.serialNumber || "—" }}</div>
            </v-col>

            <v-col cols="12" sm="6">
              <div class="text-caption text-grey">Amount</div>
              <div>{{ formatAmount(selectedItem.amount) }}</div>
            </v-col>

            <v-col cols="12" sm="6">
              <div class="text-caption text-grey">Acquisition Type</div>
              <div>{{ selectedItem.acquisitionType }}</div>
            </v-col>

            <v-col cols="12" sm="6">
              <div class="text-caption text-grey">Status</div>
              <v-chip
                :color="statusColor(selectedItem.status)"
                size="small"
                variant="tonal"
              >
                {{ selectedItem.status }}
              </v-chip>
            </v-col>

            <v-col cols="12">
              <div class="text-caption text-grey">Description</div>
              <div>{{ selectedItem.description || "—" }}</div>
            </v-col>

            <v-col cols="12" sm="6">
              <div class="text-caption text-grey">Supplier</div>
              <div>{{ selectedItem.supplierName || "—" }}</div>
            </v-col>

            <v-col cols="12" sm="6">
              <div class="text-caption text-grey">Purchase Reference</div>
              <div>{{ selectedItem.purchaseReference || "—" }}</div>
            </v-col>

            <v-col cols="12" sm="6">
              <div class="text-caption text-grey">Date Purchased</div>
              <div>{{ formatDate(selectedItem.datePurchased) }}</div>
            </v-col>

            <v-col cols="12" sm="6">
              <div class="text-caption text-grey">Date Delivered</div>
              <div>{{ formatDate(selectedItem.dateDelivered) }}</div>
            </v-col>
          </v-row>

          <v-divider class="my-4" />

          <div class="text-subtitle-1 font-weight-bold mb-3">
            Accountability
          </div>

          <v-row>
            <v-col cols="12" sm="6">
              <div class="text-caption text-grey">Accountable Employee</div>
              <div class="font-weight-medium">
                {{ selectedItem.accountableEmployeeName || "Not assigned" }}
              </div>
            </v-col>

            <v-col cols="12" sm="6">
              <div class="text-caption text-grey">Accountable Employee ID</div>
              <div>
                {{ selectedItem.accountableEmployeeId ?? "—" }}
              </div>
            </v-col>
          </v-row>

          <v-alert
            type="info"
            variant="tonal"
            density="comfortable"
            class="mt-4"
          >
            The actual user is recorded separately in the Assignments module.
          </v-alert>

          <v-divider class="my-4" />

          <div class="text-caption text-grey">Remarks</div>
          <div>{{ selectedItem.remarks || "—" }}</div>
        </v-card-text>

        <v-card-actions class="pa-4">
          <v-spacer />
          <v-btn color="primary" @click="detailsDialog = false"> Close </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- ADD EXISTING EQUIPMENT DIALOG -->
    <v-dialog v-model="formDialog" max-width="950" persistent scrollable>
      <v-card rounded="lg">
        <v-card-title class="pa-5">
          <div class="text-h6 font-weight-bold">Add Existing Equipment</div>
          <div class="text-caption text-grey">
            Register previously acquired CHEDRO10 equipment.
          </div>
        </v-card-title>

        <v-divider />

        <v-card-text class="pa-5">
          <v-alert v-if="formError" type="error" variant="tonal" class="mb-4">
            {{ formError }}
          </v-alert>

          <!-- PROPERTY INFORMATION -->
          <div class="text-subtitle-1 font-weight-bold mb-3">
            Equipment Information
          </div>

          <v-row>
            <v-col cols="12">
              <v-text-field
                v-model="newItem.propertyNumber"
                label="Property Number"
                placeholder="Enter existing number or generate OLD number"
                variant="outlined"
                density="comfortable"
                hint="Use the existing property number if available."
                persistent-hint
              >
                <template #append>
                  <v-btn
                    color="primary"
                    variant="tonal"
                    prepend-icon="mdi-barcode"
                    :loading="generatingNumber"
                    @click="generateOldPropertyNumber"
                  >
                    Generate OLD Number
                  </v-btn>
                </template>
              </v-text-field>
            </v-col>

            <v-col cols="12" md="6">
              <v-text-field
                v-model="newItem.itemName"
                label="Item Name"
                variant="outlined"
                density="comfortable"
                required
              />
            </v-col>

            <v-col cols="12" md="6">
              <v-text-field
                v-model="newItem.serialNumber"
                label="Serial Number"
                variant="outlined"
                density="comfortable"
              />
            </v-col>

            <v-col cols="12">
              <v-textarea
                v-model="newItem.description"
                label="Description"
                variant="outlined"
                rows="2"
                density="comfortable"
              />
            </v-col>
          </v-row>

          <v-divider class="my-4" />

          <!-- CLASSIFICATION -->
          <div class="text-subtitle-1 font-weight-bold mb-3">
            Equipment Classification
          </div>

          <v-row>
            <v-col cols="12" md="6">
              <v-select
                v-model="newItem.categoryId"
                :items="categories"
                item-title="categoryName"
                item-value="id"
                label="Category"
                variant="outlined"
                density="comfortable"
                clearable
                @update:model-value="newItem.itemTypeId = null"
              />
            </v-col>

            <v-col cols="12" md="6">
              <v-select
                v-model="newItem.itemTypeId"
                :items="formItemTypes"
                item-title="typeName"
                item-value="id"
                label="Item Type"
                variant="outlined"
                density="comfortable"
                :disabled="!newItem.categoryId"
                clearable
              />
            </v-col>
          </v-row>

          <v-divider class="my-4" />

          <!-- PURCHASE INFORMATION -->
          <div class="text-subtitle-1 font-weight-bold mb-3">
            Purchase Information
          </div>

          <v-row>
            <v-col cols="12" md="6">
              <v-text-field
                v-model.number="newItem.amount"
                label="Acquisition Cost (₱)"
                type="number"
                min="0"
                step="0.01"
                variant="outlined"
                density="comfortable"
              />
            </v-col>

            <v-col cols="12" md="6">
              <v-text-field
                v-model="newItem.datePurchased"
                label="Date Purchased"
                type="date"
                variant="outlined"
                density="comfortable"
              />
            </v-col>

            <v-col cols="12" md="6">
              <v-text-field
                v-model="newItem.dateDelivered"
                label="Date Delivered"
                type="date"
                variant="outlined"
                density="comfortable"
              />
            </v-col>

            <v-col cols="12" md="6">
              <v-select
                v-model="newItem.supplierId"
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
                v-model="newItem.purchaseReference"
                label="Purchase Reference"
                variant="outlined"
                density="comfortable"
              />
            </v-col>

            <v-col cols="12" md="6">
              <v-text-field
                v-model="newItem.unitMeasurement"
                label="Unit of Measurement"
                variant="outlined"
                density="comfortable"
              />
            </v-col>
          </v-row>

          <v-divider class="my-4" />

          <!-- ACCOUNTABILITY -->
          <div class="text-subtitle-1 font-weight-bold mb-3">
            Accountability
          </div>

          <v-row>
            <v-col cols="12">
              <v-select
                v-model="newItem.accountableEmployeeId"
                :items="plantillaEmployees"
                item-title="fullName"
                item-value="id"
                label="Accountable Employee (PLANTILLA)"
                variant="outlined"
                density="comfortable"
                clearable
                hint="Only active PLANTILLA employees are listed."
                persistent-hint
              />
            </v-col>

            <v-col cols="12">
              <v-textarea
                v-model="newItem.remarks"
                label="Remarks"
                variant="outlined"
                rows="2"
                density="comfortable"
              />
            </v-col>
          </v-row>

          <v-alert type="info" variant="tonal" density="comfortable">
            This form registers the equipment record. Actual equipment users are
            managed separately through the Assignments module.
          </v-alert>
        </v-card-text>

        <v-divider />

        <v-card-actions class="pa-4">
          <v-spacer />

          <v-btn
            variant="outlined"
            :disabled="saving || generatingNumber"
            @click="formDialog = false"
          >
            Cancel
          </v-btn>

          <v-btn
            color="primary"
            prepend-icon="mdi-content-save"
            :loading="saving"
            :disabled="generatingNumber"
            @click="saveExistingItem"
          >
            Save Equipment
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- EDIT EQUIPMENT DIALOG -->
    <v-dialog v-model="editDialog" max-width="950" persistent scrollable>
      <v-card rounded="lg">
        <v-card-title class="pa-5">
          <div class="text-h6 font-weight-bold">Edit Equipment</div>
          <div class="text-caption text-grey">
            Update the information of an existing equipment record.
          </div>
        </v-card-title>

        <v-divider />

        <v-card-text class="pa-5">
          <v-alert v-if="editError" type="error" variant="tonal" class="mb-4">
            {{ editError }}
          </v-alert>

          <div class="text-subtitle-1 font-weight-bold mb-3">
            Equipment Information
          </div>

          <v-row>
            <v-col cols="12">
              <v-text-field
                v-model="editItem.propertyNumber"
                label="Property Number"
                variant="outlined"
                density="comfortable"
                readonly
                hint="Property numbers cannot be changed after registration."
                persistent-hint
              />
            </v-col>

            <v-col cols="12" md="6">
              <v-text-field
                v-model="editItem.itemName"
                label="Item Name"
                variant="outlined"
                density="comfortable"
              />
            </v-col>

            <v-col cols="12" md="6">
              <v-text-field
                v-model="editItem.serialNumber"
                label="Serial Number"
                variant="outlined"
                density="comfortable"
              />
            </v-col>

            <v-col cols="12">
              <v-textarea
                v-model="editItem.description"
                label="Description"
                variant="outlined"
                rows="2"
              />
            </v-col>
          </v-row>

          <v-divider class="my-4" />

          <div class="text-subtitle-1 font-weight-bold mb-3">
            Equipment Classification
          </div>

          <v-row>
            <v-col cols="12" md="6">
              <v-select
                v-model="editItem.categoryId"
                :items="categories"
                item-title="categoryName"
                item-value="id"
                label="Category"
                variant="outlined"
                density="comfortable"
                @update:model-value="editItem.itemTypeId = null"
              />
            </v-col>

            <v-col cols="12" md="6">
              <v-select
                v-model="editItem.itemTypeId"
                :items="editItemTypes"
                item-title="typeName"
                item-value="id"
                label="Item Type"
                variant="outlined"
                density="comfortable"
                :disabled="!editItem.categoryId"
              />
            </v-col>
          </v-row>

          <v-divider class="my-4" />

          <div class="text-subtitle-1 font-weight-bold mb-3">
            Purchase Information
          </div>

          <v-row>
            <v-col cols="12" md="6">
              <v-text-field
                v-model.number="editItem.amount"
                label="Acquisition Cost (₱)"
                type="number"
                min="0"
                step="0.01"
                variant="outlined"
              />
            </v-col>

            <v-col cols="12" md="6">
              <v-text-field
                v-model="editItem.datePurchased"
                label="Date Purchased"
                type="date"
                variant="outlined"
              />
            </v-col>

            <v-col cols="12" md="6">
              <v-text-field
                v-model="editItem.dateDelivered"
                label="Date Delivered"
                type="date"
                variant="outlined"
              />
            </v-col>

            <v-col cols="12" md="6">
              <v-select
                v-model="editItem.supplierId"
                :items="suppliers"
                item-title="supplierName"
                item-value="id"
                label="Supplier"
                variant="outlined"
                clearable
              />
            </v-col>

            <v-col cols="12" md="6">
              <v-text-field
                v-model="editItem.purchaseReference"
                label="Purchase Reference"
                variant="outlined"
              />
            </v-col>

            <v-col cols="12" md="6">
              <v-text-field
                v-model="editItem.unitMeasurement"
                label="Unit of Measurement"
                variant="outlined"
              />
            </v-col>
          </v-row>

          <v-divider class="my-4" />

          <div class="text-subtitle-1 font-weight-bold mb-3">
            Equipment Status
          </div>

          <v-select
            v-model="editItem.status"
            :items="statusOptions"
            label="Equipment Status"
            variant="outlined"
            density="comfortable"
          />

          <v-divider class="my-4" />

          <div class="text-subtitle-1 font-weight-bold mb-3">
            Accountability
          </div>

          <v-select
            v-model="editItem.accountableEmployeeId"
            :items="plantillaEmployees"
            item-title="fullName"
            item-value="id"
            label="Accountable Employee (PLANTILLA)"
            variant="outlined"
            density="comfortable"
            clearable
            hint="Only active PLANTILLA employees are listed."
            persistent-hint
          />

          <v-textarea
            v-model="editItem.remarks"
            label="Remarks"
            variant="outlined"
            rows="2"
            class="mt-4"
          />

          <v-alert type="info" variant="tonal" density="comfortable">
            Changing the Accountable Employee does not change the Selected User
            recorded in the Assignments module.
          </v-alert>
        </v-card-text>

        <v-divider />

        <v-card-actions class="pa-4">
          <v-spacer />

          <v-btn
            variant="outlined"
            :disabled="editing"
            @click="editDialog = false"
          >
            Cancel
          </v-btn>

          <v-btn
            color="primary"
            prepend-icon="mdi-content-save"
            :loading="editing"
            @click="saveEditedItem"
          >
            Save Changes
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    <PropertyStickerDialog v-model="stickerDialog" :item="stickerItem" />
  </div>
</template>
