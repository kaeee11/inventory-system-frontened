<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from "vue";
import api from "../services/api";

const employees = ref([]);
const loading = ref(false);
const saving = ref(false);
const errorMessage = ref("");
const successMessage = ref("");

const search = ref("");
const employmentFilter = ref("ALL");
const statusFilter = ref("ALL");

const dialog = ref(false);
const editingEmployee = ref(null);
const formError = ref("");

// EMPLOYEE PROPERTY DETAILS
const propertiesDialog = ref(false);
const propertiesLoading = ref(false);
const selectedPropertiesEmployee = ref(null);
const propertiesTab = ref("accountable");

const allItemsForEmployee = ref([]);
const employeeAssignments = ref([]);

const accountableItems = computed(() => {
  const employeeId = selectedPropertiesEmployee.value?.id;

  if (!employeeId) return [];

  return allItemsForEmployee.value.filter(
    (item) => String(item.accountableEmployeeId) === String(employeeId),
  );
});

const currentlyUsing = computed(() => {
  return employeeAssignments.value.filter(
    (assignment) => !assignment.dateReturned,
  );
});

const assignmentHistory = computed(() => {
  return employeeAssignments.value;
});

const notification = ref({
  show: false,
  message: "",
  type: "success",
  fading: false,
});

let notificationTimer = null;
let fadeTimer = null;

function showNotification(message, type = "success") {
  clearTimeout(notificationTimer);
  clearTimeout(fadeTimer);

  notification.value = {
    show: true,
    message,
    type,
    fading: false,
  };

  // Errors remain longer so the user can read them.
  const duration = type === "error" ? 7000 : 4000;

  notificationTimer = setTimeout(() => {
    notification.value.fading = true;

    fadeTimer = setTimeout(() => {
      notification.value.show = false;
    }, 1000);
  }, duration);
}

function closeNotification() {
  clearTimeout(notificationTimer);
  clearTimeout(fadeTimer);

  notification.value.show = false;
}

onBeforeUnmount(() => {
  clearTimeout(notificationTimer);
  clearTimeout(fadeTimer);
});

function emptyForm() {
  return {
    fullName: "",
    position: "",
    email: "",
    employmentType: "PLANTILLA",
  };
}

const form = ref(emptyForm());

const totalEmployees = computed(() => employees.value.length);

const plantillaCount = computed(
  () => employees.value.filter((e) => e.employmentType === "PLANTILLA").length,
);

const cosCount = computed(
  () => employees.value.filter((e) => e.employmentType === "COS").length,
);

const activeCount = computed(
  () => employees.value.filter((e) => e.isActive === true).length,
);

const filteredEmployees = computed(() => {
  return employees.value.filter((employee) => {
    if (statusFilter.value === "ACTIVE" && !employee.isActive) return false;
    if (statusFilter.value === "INACTIVE" && employee.isActive) return false;
    return true;
  });
});

async function loadEmployees() {
  loading.value = true;

  try {
    const params = {};

    if (search.value.trim()) {
      params.search = search.value.trim();
    }

    if (employmentFilter.value !== "ALL") {
      params.employmentType = employmentFilter.value;
    }

    const response = await api.get("/employees", { params });
    employees.value = response.data;
  } catch (error) {
    console.error("Unable to load employees:", error);
    showNotification(
      error.response?.data?.error ||
        error.response?.data?.message ||
        "Unable to load employee records.",
      "error",
    );
  } finally {
    loading.value = false;
  }
}

function openAddDialog() {
  editingEmployee.value = null;
  form.value = emptyForm();
  formError.value = "";
  dialog.value = true;
}

function openEditDialog(employee) {
  editingEmployee.value = employee;
  form.value = {
    fullName: employee.fullName || "",
    position: employee.position || "",
    email: employee.email || "",
    employmentType: employee.employmentType || "PLANTILLA",
  };
  formError.value = "";
  dialog.value = true;
}
async function saveEmployee() {
  formError.value = "";

  if (!form.value.fullName.trim()) {
    formError.value = "Employee name is required.";
    return;
  }

  if (!form.value.employmentType) {
    formError.value = "Employment type is required.";
    return;
  }

  if (form.value.email.trim()) {
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(form.value.email.trim())) {
      formError.value = "Please enter a valid email address.";
      return;
    }
  }

  const payload = {
    fullName: form.value.fullName.trim(),
    position: form.value.position.trim() || null,
    email: form.value.email.trim() || null,
    employmentType: form.value.employmentType,
  };

  saving.value = true;

  try {
    const isEditing = !!editingEmployee.value;

    if (isEditing) {
      await api.put(`/employees/${editingEmployee.value.id}`, payload);
    } else {
      await api.post("/employees", payload);
    }

    dialog.value = false;

    showNotification(
      isEditing
        ? "Employee updated successfully."
        : "Employee added successfully.",
      "success",
    );

    await loadEmployees();
  } catch (error) {
    console.error("Unable to save employee:", error);

    showNotification(
      error.response?.data?.error ||
        error.response?.data?.message ||
        "Unable to save employee details.",
      "error",
    );
  } finally {
    saving.value = false;
  }
}

async function toggleEmployeeStatus(employee) {
  const newStatus = !employee.isActive;
  const action = newStatus ? "activate" : "deactivate";

  if (
    !window.confirm(`Are you sure you want to ${action} ${employee.fullName}?`)
  ) {
    return;
  }

  try {
    await api.patch(`/employees/${employee.id}/status`, {
      isActive: newStatus,
    });

    showNotification(
      `${employee.fullName} has been ${newStatus ? "activated" : "deactivated"}.`,
      "success",
    );

    await loadEmployees();
  } catch (error) {
    console.error("Unable to update employee status:", error);
    showNotification(
      error.response?.data?.error ||
        error.response?.data?.message ||
        "Unable to update employee status.",
      "error",
    );
  }
}

function clearFilters() {
  search.value = "";
  employmentFilter.value = "ALL";
  statusFilter.value = "ALL";
  loadEmployees();
}

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}
function clearSearch() {
  search.value = "";
  loadEmployees();
}

// VIEW EMPLOYEE PROPERTIES
async function openPropertiesDialog(employee) {
  selectedPropertiesEmployee.value = employee;
  propertiesTab.value = "accountable";
  propertiesDialog.value = true;
  propertiesLoading.value = true;

  allItemsForEmployee.value = [];
  employeeAssignments.value = [];

  try {
    const [itemsResponse, assignmentsResponse] = await Promise.all([
      api.get("/items"),
      api.get(`/assignments/employee/${employee.id}`),
    ]);

    allItemsForEmployee.value = Array.isArray(itemsResponse.data)
      ? itemsResponse.data
      : [];

    employeeAssignments.value = Array.isArray(assignmentsResponse.data)
      ? assignmentsResponse.data
      : [];
  } catch (error) {
    console.error("Unable to load employee properties:", error);

    showNotification(
      error.response?.data?.error ||
        error.response?.data?.message ||
        "Unable to load employee property records.",
      "error",
    );
  } finally {
    propertiesLoading.value = false;
  }
}

function formatAmount(value) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  return Number(value).toLocaleString("en-PH", {
    style: "currency",
    currency: "PHP",
  });
}

onMounted(loadEmployees);
</script>

<template>
  <div>
    <!-- PAGE HEADER -->
    <div class="d-flex flex-wrap align-center justify-space-between mb-6 ga-3">
      <div>
        <div class="text-h5 font-weight-bold">Employees</div>
        <div class="text-body-2 text-grey-darken-1">
          Manage CHEDRO10 Plantilla and Contract of Service employees.
        </div>
      </div>

      <div class="d-flex ga-2">
        <v-btn
          variant="outlined"
          prepend-icon="mdi-refresh"
          :loading="loading"
          @click="loadEmployees"
        >
          Refresh
        </v-btn>

        <v-btn
          color="primary"
          prepend-icon="mdi-account-plus"
          @click="openAddDialog"
        >
          Add Employee
        </v-btn>
      </div>
    </div>

    <!-- ALERTS -->

    <Transition name="notification-fade">
      <v-alert
        v-if="notification.show"
        :type="notification.type"
        variant="tonal"
        closable
        class="mb-4 employee-notification"
        @click:close="closeNotification"
      >
        {{ notification.message }}
      </v-alert>
    </Transition>

    <!-- SUMMARY CARDS -->
    <v-row class="mb-2">
      <v-col cols="12" sm="6" md="3">
        <v-card rounded="lg" elevation="1" class="pa-4">
          <v-icon color="primary" size="30">mdi-account-group</v-icon>
          <div class="text-body-2 text-grey mt-2">Total Employees</div>
          <div class="text-h4 font-weight-bold">
            {{ loading ? "..." : totalEmployees }}
          </div>
        </v-card>
      </v-col>

      <v-col cols="12" sm="6" md="3">
        <v-card rounded="lg" elevation="1" class="pa-4">
          <v-icon color="success" size="30">mdi-account-check</v-icon>
          <div class="text-body-2 text-grey mt-2">Active Employees</div>
          <div class="text-h4 font-weight-bold">
            {{ loading ? "..." : activeCount }}
          </div>
        </v-card>
      </v-col>

      <v-col cols="12" sm="6" md="3">
        <v-card rounded="lg" elevation="1" class="pa-4">
          <v-icon color="info" size="30">mdi-badge-account</v-icon>
          <div class="text-body-2 text-grey mt-2">Plantilla</div>
          <div class="text-h4 font-weight-bold">
            {{ loading ? "..." : plantillaCount }}
          </div>
        </v-card>
      </v-col>

      <v-col cols="12" sm="6" md="3">
        <v-card rounded="lg" elevation="1" class="pa-4">
          <v-icon color="warning" size="30">mdi-account-clock</v-icon>
          <div class="text-body-2 text-grey mt-2">Contract of Service</div>
          <div class="text-h4 font-weight-bold">
            {{ loading ? "..." : cosCount }}
          </div>
        </v-card>
      </v-col>
    </v-row>

    <!-- EMPLOYEE TABLE -->
    <v-card rounded="lg" elevation="1">
      <div class="pa-4">
        <div class="text-h6 font-weight-bold">Employee Directory</div>
        <div class="text-caption text-grey">
          Search, filter, and manage employee records.
        </div>
      </div>

      <v-divider />

      <!-- FILTERS -->
      <v-row class="pa-4" align="center">
        <v-col cols="12" md="5">
          <v-text-field
            v-model="search"
            label="Search employee name"
            prepend-inner-icon="mdi-magnify"
            variant="outlined"
            density="comfortable"
            hide-details
            clearable
            @keyup.enter="loadEmployees"
            @click:clear="clearSearch"
          />
        </v-col>

        <v-col cols="12" sm="6" md="3">
          <v-select
            v-model="employmentFilter"
            :items="[
              { title: 'All Employment Types', value: 'ALL' },
              { title: 'Plantilla', value: 'PLANTILLA' },
              { title: 'Contract of Service', value: 'COS' },
            ]"
            label="Employment Type"
            variant="outlined"
            density="comfortable"
            hide-details
            @update:model-value="loadEmployees"
          />
        </v-col>

        <v-col cols="12" sm="6" md="2">
          <v-select
            v-model="statusFilter"
            :items="[
              { title: 'All Statuses', value: 'ALL' },
              { title: 'Active', value: 'ACTIVE' },
              { title: 'Inactive', value: 'INACTIVE' },
            ]"
            label="Status"
            variant="outlined"
            density="comfortable"
            hide-details
          />
        </v-col>

        <v-col cols="12" md="2" class="d-flex ga-2">
          <v-btn
            color="primary"
            block
            :loading="loading"
            @click="loadEmployees"
          >
            Search
          </v-btn>
          <v-btn
            icon="mdi-filter-remove"
            variant="outlined"
            title="Clear filters"
            @click="clearFilters"
          />
        </v-col>
      </v-row>

      <v-divider />

      <v-data-table
        :headers="[
          { title: 'Employee Name', key: 'fullName' },
          { title: 'Position', key: 'position' },
          { title: 'Email', key: 'email' },
          { title: 'Employment Type', key: 'employmentType' },
          { title: 'Status', key: 'isActive' },
          { title: 'Date Added', key: 'createdAt' },
          {
            title: 'Actions',
            key: 'actions',
            sortable: false,
            align: 'center',
          },
        ]"
        :items="filteredEmployees"
        :loading="loading"
        item-value="id"
        no-data-text="No employee records found."
      >
        <template #item.position="{ item }">
          {{ item.position || "—" }}
        </template>

        <template #item.email="{ item }">
          {{ item.email || "—" }}
        </template>

        <template #item.employmentType="{ item }">
          <v-chip
            :color="item.employmentType === 'PLANTILLA' ? 'info' : 'warning'"
            size="small"
            variant="tonal"
          >
            {{
              item.employmentType === "COS"
                ? "Contract of Service"
                : "Plantilla"
            }}
          </v-chip>
        </template>

        <template #item.isActive="{ item }">
          <v-chip
            :color="item.isActive ? 'success' : 'error'"
            size="small"
            variant="tonal"
          >
            {{ item.isActive ? "Active" : "Inactive" }}
          </v-chip>
        </template>

        <template #item.createdAt="{ item }">
          {{ formatDate(item.createdAt) }}
        </template>

        <template #item.actions="{ item }">
          <div class="d-flex justify-center">
            <v-btn
              icon="mdi-eye"
              size="small"
              color="info"
              variant="text"
              title="View employee properties"
              @click="openPropertiesDialog(item)"
            />
            <v-btn
              icon="mdi-pencil"
              size="small"
              color="primary"
              variant="text"
              title="Edit employee"
              @click="openEditDialog(item)"
            />

            <v-btn
              :icon="item.isActive ? 'mdi-account-off' : 'mdi-account-check'"
              size="small"
              :color="item.isActive ? 'error' : 'success'"
              variant="text"
              :title="
                item.isActive ? 'Deactivate employee' : 'Activate employee'
              "
              @click="toggleEmployeeStatus(item)"
            />
          </div>
        </template>
      </v-data-table>
    </v-card>

    <!-- ADD / EDIT EMPLOYEE DIALOG -->
    <!-- EMPLOYEE PROPERTIES DIALOG -->
    <v-dialog v-model="propertiesDialog" max-width="1150">
      <v-card rounded="lg">
        <v-card-title class="pa-5">
          <div class="d-flex align-center ga-3">
            <v-avatar color="primary" variant="tonal" size="45">
              <v-icon>mdi-account-box</v-icon>
            </v-avatar>

            <div>
              <div class="text-h6 font-weight-bold">
                {{ selectedPropertiesEmployee?.fullName }}
              </div>

              <div class="text-caption text-grey">
                {{
                  selectedPropertiesEmployee?.position ||
                  "No position specified"
                }}
                •
                {{
                  selectedPropertiesEmployee?.employmentType === "COS"
                    ? "Contract of Service"
                    : "Plantilla"
                }}
              </div>
            </div>
          </div>
        </v-card-title>

        <v-divider />

        <v-card-text class="pa-5">
          <v-alert
            v-if="selectedPropertiesEmployee?.employmentType === 'COS'"
            type="info"
            variant="tonal"
            density="comfortable"
            class="mb-4"
          >
            This employee is a Contract of Service employee. Equipment
            accountability is recorded separately under the responsible
            Plantilla employee.
          </v-alert>

          <v-progress-linear
            v-if="propertiesLoading"
            indeterminate
            color="primary"
            class="mb-4"
          />

          <!-- PROPERTY SUMMARY -->
          <v-row class="mb-3">
            <v-col cols="12" sm="4">
              <v-card variant="tonal" color="primary" class="pa-3">
                <div class="text-caption">Properties Accountable For</div>
                <div class="text-h4 font-weight-bold">
                  {{ accountableItems.length }}
                </div>
              </v-card>
            </v-col>

            <v-col cols="12" sm="4">
              <v-card variant="tonal" color="success" class="pa-3">
                <div class="text-caption">Currently Using</div>
                <div class="text-h4 font-weight-bold">
                  {{ currentlyUsing.length }}
                </div>
              </v-card>
            </v-col>

            <v-col cols="12" sm="4">
              <v-card variant="tonal" color="info" class="pa-3">
                <div class="text-caption">Assignment History</div>
                <div class="text-h4 font-weight-bold">
                  {{ assignmentHistory.length }}
                </div>
              </v-card>
            </v-col>
          </v-row>

          <!-- TABS -->
          <v-tabs v-model="propertiesTab" color="primary" class="mb-3">
            <v-tab value="accountable"> Accountable For </v-tab>

            <v-tab value="using"> Currently Using </v-tab>

            <v-tab value="history"> Assignment History </v-tab>
          </v-tabs>

          <v-divider />

          <v-window v-model="propertiesTab">
            <!-- ACCOUNTABLE PROPERTIES -->
            <v-window-item value="accountable">
              <div class="py-4">
                <div class="text-subtitle-1 font-weight-bold mb-1">
                  Properties Accountable For
                </div>

                <div class="text-caption text-grey mb-3">
                  Inventory equipment officially assigned to this employee as
                  the Accountable Employee.
                </div>

                <v-data-table
                  :headers="[
                    { title: 'Property Number', key: 'propertyNumber' },
                    { title: 'Item Name', key: 'itemName' },
                    { title: 'Item Type', key: 'itemTypeName' },
                    { title: 'Actual User', key: 'actualUserName' },
                    { title: 'Serial Number', key: 'serialNumber' },
                    { title: 'Amount', key: 'amount', align: 'end' },
                    { title: 'Status', key: 'status' },
                  ]"
                  :items="accountableItems"
                  :loading="propertiesLoading"
                  item-value="id"
                  no-data-text="No properties are currently accountable to this employee."
                >
                  <template #item.serialNumber="{ item }">
                    {{ item.serialNumber || "—" }}
                  </template>
                  <template #item.actualUserName="{ item }">
                    <span v-if="item.actualUserName">
                      {{ item.actualUserName }}
                    </span>
                    <v-chip v-else size="small" color="grey" variant="tonal">
                      Unassigned
                    </v-chip>
                  </template>
                  <template #item.amount="{ item }">
                    {{ formatAmount(item.amount) }}
                  </template>

                  <template #item.status="{ item }">
                    <v-chip
                      size="small"
                      :color="
                        item.status === 'ACTIVE'
                          ? 'success'
                          : item.status === 'UNDER_REPAIR'
                            ? 'warning'
                            : 'grey'
                      "
                      variant="tonal"
                    >
                      {{ item.status?.replaceAll("_", " ") || "—" }}
                    </v-chip>
                  </template>
                </v-data-table>
              </div>
            </v-window-item>

            <!-- CURRENTLY USING -->
            <v-window-item value="using">
              <div class="py-4">
                <div class="text-subtitle-1 font-weight-bold mb-1">
                  Properties Currently Using
                </div>

                <div class="text-caption text-grey mb-3">
                  Equipment currently assigned to this employee as the Selected
                  User.
                </div>

                <v-data-table
                  :headers="[
                    { title: 'Property Number', key: 'propertyNumber' },
                    { title: 'Item Name', key: 'itemName' },
                    { title: 'Date Assigned', key: 'dateAssigned' },
                    {
                      title: 'Accountable Employee',
                      key: 'accountableEmployeeName',
                    },
                    {
                      title: 'Condition on Release',
                      key: 'conditionOnRelease',
                    },
                  ]"
                  :items="currentlyUsing"
                  :loading="propertiesLoading"
                  item-value="id"
                  no-data-text="This employee has no currently assigned equipment."
                >
                  <template #item.dateAssigned="{ item }">
                    {{ formatDate(item.dateAssigned) }}
                  </template>

                  <template #item.accountableEmployeeName="{ item }">
                    {{ item.accountableEmployeeName || "—" }}
                  </template>

                  <template #item.conditionOnRelease="{ item }">
                    {{ item.conditionOnRelease || "—" }}
                  </template>
                </v-data-table>
              </div>
            </v-window-item>

            <!-- ASSIGNMENT HISTORY -->
            <v-window-item value="history">
              <div class="py-4">
                <div class="text-subtitle-1 font-weight-bold mb-1">
                  Assignment History
                </div>

                <div class="text-caption text-grey mb-3">
                  Complete record of equipment assigned to this employee,
                  including previously returned equipment.
                </div>

                <v-data-table
                  :headers="[
                    { title: 'Property Number', key: 'propertyNumber' },
                    { title: 'Item Name', key: 'itemName' },
                    { title: 'Date Assigned', key: 'dateAssigned' },
                    { title: 'Date Returned', key: 'dateReturned' },
                    {
                      title: 'Condition on Release',
                      key: 'conditionOnRelease',
                    },
                    { title: 'Condition on Return', key: 'conditionOnReturn' },
                  ]"
                  :items="assignmentHistory"
                  :loading="propertiesLoading"
                  item-value="id"
                  no-data-text="No assignment history found for this employee."
                >
                  <template #item.dateAssigned="{ item }">
                    {{ formatDate(item.dateAssigned) }}
                  </template>

                  <template #item.dateReturned="{ item }">
                    <v-chip
                      v-if="item.dateReturned"
                      size="small"
                      color="success"
                      variant="tonal"
                    >
                      {{ formatDate(item.dateReturned) }}
                    </v-chip>

                    <v-chip v-else size="small" color="warning" variant="tonal">
                      Not Returned
                    </v-chip>
                  </template>

                  <template #item.conditionOnRelease="{ item }">
                    {{ item.conditionOnRelease || "—" }}
                  </template>

                  <template #item.conditionOnReturn="{ item }">
                    {{ item.conditionOnReturn || "—" }}
                  </template>
                </v-data-table>
              </div>
            </v-window-item>
          </v-window>
        </v-card-text>

        <v-divider />

        <v-card-actions class="pa-4">
          <v-spacer />

          <v-btn variant="outlined" @click="propertiesDialog = false">
            Close
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    <v-dialog v-model="dialog" max-width="600" persistent>
      <v-card rounded="lg">
        <v-card-title class="pa-5">
          <div class="text-h6 font-weight-bold">
            {{ editingEmployee ? "Edit Employee" : "Add Employee" }}
          </div>
          <div class="text-caption text-grey">
            Enter the employee's information below.
          </div>
        </v-card-title>

        <v-divider />

        <v-card-text class="pa-5">
          <v-alert v-if="formError" type="error" variant="tonal" class="mb-4">
            {{ formError }}
          </v-alert>

          <v-text-field
            v-model="form.fullName"
            label="Full Name *"
            placeholder="e.g. Juan Dela Cruz"
            variant="outlined"
            density="comfortable"
            class="mb-2"
          />

          <v-text-field
            v-model="form.position"
            label="Position"
            placeholder="e.g. Administrative Officer II"
            variant="outlined"
            density="comfortable"
            class="mb-2"
          />

          <v-text-field
            v-model="form.email"
            label="Email Address"
            placeholder="name@ched.gov.ph"
            type="email"
            variant="outlined"
            density="comfortable"
            class="mb-2"
          />

          <v-select
            v-model="form.employmentType"
            :items="[
              { title: 'Plantilla', value: 'PLANTILLA' },
              { title: 'Contract of Service (COS)', value: 'COS' },
            ]"
            label="Employment Type *"
            variant="outlined"
            density="comfortable"
          />

          <v-alert type="info" variant="tonal" density="comfortable">
            Only active Plantilla employees can be designated as Accountable
            Employees for inventory equipment. Contract of Service employees can
            still be selected as equipment users.
          </v-alert>
        </v-card-text>

        <v-divider />

        <v-card-actions class="pa-4">
          <v-spacer />

          <v-btn variant="outlined" :disabled="saving" @click="dialog = false">
            Cancel
          </v-btn>

          <v-btn
            color="primary"
            prepend-icon="mdi-content-save"
            :loading="saving"
            @click="saveEmployee"
          >
            {{ editingEmployee ? "Save Changes" : "Add Employee" }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>
<style scoped>
.notification-fade-enter-active,
.notification-fade-leave-active {
  transition:
    opacity 1s ease,
    transform 1s ease;
}

.notification-fade-enter-from,
.notification-fade-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

.employee-notification {
  transition: opacity 1s ease;
}
</style>
