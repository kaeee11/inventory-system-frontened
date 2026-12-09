
<script setup>
import { ref, computed, onMounted } from "vue";
import api from "../services/api";

const suppliers = ref([]);
const loading = ref(false);
const saving = ref(false);
const search = ref("");
const snackbar = ref(false);
const snackbarMessage = ref("");
const snackbarColor = ref("success");

const dialog = ref(false);
const detailsDialog = ref(false);
const deleteDialog = ref(false);

const editingSupplier = ref(null);
const selectedSupplier = ref(null);
const supplierToDelete = ref(null);

const formRef = ref(null);

const emptyForm = () => ({
  supplierName: "",
  contactPerson: "",
  contactNumber: "",
  email: "",
  address: "",
});

const form = ref(emptyForm());

const headers = [
  { title: "SUPPLIER NAME", key: "supplierName" },
  { title: "CONTACT PERSON", key: "contactPerson" },
  { title: "CONTACT NUMBER", key: "contactNumber" },
  { title: "EMAIL", key: "email" },
  { title: "ACTIONS", key: "actions", sortable: false },
];

const filteredSuppliers = computed(() => {
  const keyword = search.value.trim().toLowerCase();

  if (!keyword) return suppliers.value;

  return suppliers.value.filter((supplier) =>
    [
      supplier.supplierName,
      supplier.contactPerson,
      supplier.contactNumber,
      supplier.email,
      supplier.address,
    ]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(keyword))
  );
});

const nameRules = [
  (value) => !!value?.trim() || "Supplier name is required.",
];

const emailRules = [
  (value) =>
    !value ||
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ||
    "Enter a valid email address.",
];

function showMessage(message, color = "success") {
  snackbarMessage.value = message;
  snackbarColor.value = color;
  snackbar.value = true;
}

async function loadSuppliers() {
  loading.value = true;

  try {
    const response = await api.get("/suppliers");
    suppliers.value = response.data;
  } catch (error) {
    console.error("Error loading suppliers:", error);
    showMessage(
      error.response?.data?.message || "Failed to load suppliers.",
      "error"
    );
  } finally {
    loading.value = false;
  }
}

function openAddDialog() {
  editingSupplier.value = null;
  form.value = emptyForm();
  dialog.value = true;
}

function openEditDialog(supplier) {
  editingSupplier.value = supplier;
  form.value = {
    supplierName: supplier.supplierName || "",
    contactPerson: supplier.contactPerson || "",
    contactNumber: supplier.contactNumber || "",
    email: supplier.email || "",
    address: supplier.address || "",
  };
  dialog.value = true;
}

function openDetails(supplier) {
  selectedSupplier.value = supplier;
  detailsDialog.value = true;
}

async function saveSupplier() {
  const validation = await formRef.value?.validate();

  if (!validation?.valid) return;

  saving.value = true;

  const payload = {
    supplierName: form.value.supplierName.trim(),
    contactPerson: form.value.contactPerson.trim() || null,
    contactNumber: form.value.contactNumber.trim() || null,
    email: form.value.email.trim() || null,
    address: form.value.address.trim() || null,
  };

  try {
    if (editingSupplier.value) {
      await api.put(
        `/suppliers/${editingSupplier.value.id}`,
        payload
      );
      showMessage("Supplier updated successfully.");
    } else {
      await api.post("/suppliers", payload);
      showMessage("Supplier added successfully.");
    }

    dialog.value = false;
    await loadSuppliers();
  } catch (error) {
    console.error("Error saving supplier:", error);
    showMessage(
      error.response?.data?.message ||
        error.response?.data?.detail ||
        "Unable to save supplier. Please check the information.",
      "error"
    );
  } finally {
    saving.value = false;
  }
}

function confirmDelete(supplier) {
  supplierToDelete.value = supplier;
  deleteDialog.value = true;
}

async function deleteSupplier() {
  if (!supplierToDelete.value) return;

  saving.value = true;

  try {
    await api.delete(`/suppliers/${supplierToDelete.value.id}`);
    showMessage("Supplier deleted successfully.");
    deleteDialog.value = false;
    supplierToDelete.value = null;
    await loadSuppliers();
  } catch (error) {
    console.error("Error deleting supplier:", error);
    showMessage(
      error.response?.data?.message ||
        error.response?.data?.detail ||
        "This supplier may be linked to existing records and cannot be deleted.",
      "error"
    );
  } finally {
    saving.value = false;
  }
}

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

onMounted(loadSuppliers);
</script>

<template>
  <v-container fluid class="pa-6">
    <div class="d-flex align-center justify-space-between flex-wrap mb-6 ga-3">
      <div>
        <h2 class="text-h5 font-weight-bold">Suppliers Management</h2>
        <div class="text-body-2 text-medium-emphasis mt-1">
          Manage suppliers and their contact information.
        </div>
      </div>

      <v-btn
        color="primary"
        prepend-icon="mdi-plus"
        @click="openAddDialog"
      >
        Add Supplier
      </v-btn>
    </div>

    <v-card rounded="lg" border elevation="0">
      <v-card-text>
        <div class="d-flex align-center justify-space-between flex-wrap ga-3 mb-4">
          <div>
            <div class="text-subtitle-1 font-weight-bold">
              Registered Suppliers
            </div>
            <div class="text-caption text-medium-emphasis">
              {{ suppliers.length }} supplier(s) registered
            </div>
          </div>

          <v-text-field
            v-model="search"
            prepend-inner-icon="mdi-magnify"
            label="Search suppliers"
            placeholder="Name, contact person, email..."
            variant="outlined"
            density="compact"
            hide-details
            clearable
            style="max-width: 340px; width: 100%;"
          />
        </div>

        <v-data-table
          :headers="headers"
          :items="filteredSuppliers"
          :loading="loading"
          item-value="id"
          hover
          class="border rounded-lg"
          no-data-text="No suppliers found."
        >
          <template #item.supplierName="{ item }">
            <span class="font-weight-medium">
              {{ item.supplierName }}
            </span>
          </template>

          <template #item.contactPerson="{ item }">
            {{ item.contactPerson || "—" }}
          </template>

          <template #item.contactNumber="{ item }">
            {{ item.contactNumber || "—" }}
          </template>

          <template #item.email="{ item }">
            {{ item.email || "—" }}
          </template>

          <template #item.actions="{ item }">
            <div class="d-flex align-center">
              <v-tooltip text="View Details">
                <template #activator="{ props }">
                  <v-btn
                    v-bind="props"
                    icon="mdi-eye-outline"
                    size="small"
                    variant="text"
                    color="info"
                    @click="openDetails(item)"
                  />
                </template>
              </v-tooltip>

              <v-tooltip text="Edit Supplier">
                <template #activator="{ props }">
                  <v-btn
                    v-bind="props"
                    icon="mdi-pencil"
                    size="small"
                    variant="text"
                    color="primary"
                    @click="openEditDialog(item)"
                  />
                </template>
              </v-tooltip>

              <v-tooltip text="Delete Supplier">
                <template #activator="{ props }">
                  <v-btn
                    v-bind="props"
                    icon="mdi-delete-outline"
                    size="small"
                    variant="text"
                    color="error"
                    @click="confirmDelete(item)"
                  />
                </template>
              </v-tooltip>
            </div>
          </template>
        </v-data-table>
      </v-card-text>
    </v-card>

    <!-- ADD / EDIT SUPPLIER -->
    <v-dialog v-model="dialog" max-width="650" persistent>
      <v-card rounded="lg">
        <v-card-title class="pa-5">
          {{ editingSupplier ? "Edit Supplier" : "Add New Supplier" }}
        </v-card-title>

        <v-divider />

        <v-card-text class="pa-5">
          <v-form ref="formRef" @submit.prevent="saveSupplier">
            <v-text-field
              v-model="form.supplierName"
              label="Supplier Name"
              variant="outlined"
              :rules="nameRules"
              required
              class="mb-2"
            />

            <v-text-field
              v-model="form.contactPerson"
              label="Contact Person"
              variant="outlined"
              class="mb-2"
            />

            <v-row>
              <v-col cols="12" md="6">
                <v-text-field
                  v-model="form.contactNumber"
                  label="Contact Number"
                  variant="outlined"
                />
              </v-col>

              <v-col cols="12" md="6">
                <v-text-field
                  v-model="form.email"
                  label="Email Address"
                  type="email"
                  variant="outlined"
                  :rules="emailRules"
                />
              </v-col>
            </v-row>

            <v-textarea
              v-model="form.address"
              label="Business Address"
              variant="outlined"
              rows="2"
              auto-grow
            />
          </v-form>
        </v-card-text>

        <v-divider />

        <v-card-actions class="pa-4">
          <v-spacer />
          <v-btn
            variant="text"
            :disabled="saving"
            @click="dialog = false"
          >
            Cancel
          </v-btn>
          <v-btn
            color="primary"
            :loading="saving"
            @click="saveSupplier"
          >
            {{ editingSupplier ? "Save Changes" : "Add Supplier" }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- SUPPLIER DETAILS -->
    <v-dialog v-model="detailsDialog" max-width="550">
      <v-card rounded="lg" v-if="selectedSupplier">
        <v-card-title class="pa-5 d-flex align-center">
          Supplier Details
          <v-spacer />
          <v-btn
            icon="mdi-close"
            variant="text"
            @click="detailsDialog = false"
          />
        </v-card-title>

        <v-divider />

        <v-card-text class="pa-5">
          <div class="text-h6 font-weight-bold mb-4">
            {{ selectedSupplier.supplierName }}
          </div>

          <v-list density="comfortable">
            <v-list-item
              title="Contact Person"
              :subtitle="selectedSupplier.contactPerson || 'Not provided'"
            />
            <v-list-item
              title="Contact Number"
              :subtitle="selectedSupplier.contactNumber || 'Not provided'"
            />
            <v-list-item
              title="Email Address"
              :subtitle="selectedSupplier.email || 'Not provided'"
            />
            <v-list-item
              title="Business Address"
              :subtitle="selectedSupplier.address || 'Not provided'"
            />
            <v-list-item
              title="Date Registered"
              :subtitle="formatDate(selectedSupplier.createdAt)"
            />
          </v-list>
        </v-card-text>
      </v-card>
    </v-dialog>

    <!-- DELETE CONFIRMATION -->
    <v-dialog v-model="deleteDialog" max-width="450">
      <v-card rounded="lg">
        <v-card-title class="pa-5">
          Delete Supplier?
        </v-card-title>

        <v-card-text>
          Are you sure you want to delete
          <strong>{{ supplierToDelete?.supplierName }}</strong>?
          <div class="text-caption text-medium-emphasis mt-2">
            Suppliers linked to existing records may not be deleted.
          </div>
        </v-card-text>

        <v-card-actions class="pa-4">
          <v-spacer />
          <v-btn
            variant="text"
            :disabled="saving"
            @click="deleteDialog = false"
          >
            Cancel
          </v-btn>
          <v-btn
            color="error"
            :loading="saving"
            @click="deleteSupplier"
          >
            Delete
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-snackbar
      v-model="snackbar"
      :color="snackbarColor"
      timeout="3500"
    >
      {{ snackbarMessage }}
    </v-snackbar>
  </v-container>
</template>
