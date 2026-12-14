
<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch } from "vue";
import api from "../services/api";

const assignments = ref([]);
const employees = ref([]);
const inventoryItems = ref([]);

const loading = ref(false);
const saving = ref(false);

const activeTab = ref("active");
const search = ref("");

const assignDialog = ref(false);
const returnDialog = ref(false);

const selectedAssignment = ref(null);
const formError = ref("");

const today = new Date().toLocaleDateString("en-CA");

function emptyAssignmentForm() {
  return {
    itemId: null,
    employeeId: null,
    accountableEmployeeId: null,
    floor: null,
    officeRoom: "",
    dateAssigned: today,
    conditionOnRelease: "Good",
    remarks: "",
  };
}

function emptyReturnForm() {
  return {
    dateReturned: today,
    conditionOnReturn: "Good",
    remarks: "",
  };
}

const assignForm = ref(emptyAssignmentForm());
const returnForm = ref(emptyReturnForm());

const notification = ref({
  show: false,
  message: "",
  type: "success",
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
  };

  notificationTimer = setTimeout(
    () => {
      notification.value.show = false;
    },
    type === "error" ? 7000 : 4000,
  );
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

const activeAssignments = computed(() =>
  assignments.value.filter((a) => !a.dateReturned),
);

const returnedAssignments = computed(() =>
  assignments.value.filter((a) => !!a.dateReturned),
);

const availableItems = computed(() => {
  const assignedIds = new Set(activeAssignments.value.map((a) => a.itemId));

  return inventoryItems.value
    .filter((item) => item.status === "ACTIVE" && !assignedIds.has(item.id))
    .map((item) => ({
      ...item,
      displayLabel: `${item.propertyNumber} - ${item.itemName}`,
    }));
});

const activeEmployees = computed(() =>
  employees.value
    .filter((employee) => employee.isActive === true)
    .map((employee) => ({
      ...employee,
      displayLabel: `${employee.fullName} - ${
        employee.employmentType === "COS"
          ? "Contract of Service (COS)"
          : "Plantilla"
      }`,
    })),
);

const plantillaEmployees = computed(() =>
  activeEmployees.value.filter(
    (employee) => employee.employmentType === "PLANTILLA",
  ),
);

const selectedEmployee = computed(
  () =>
    activeEmployees.value.find(
      (employee) => employee.id === assignForm.value.employeeId,
    ) || null,
);

const isSelectedUserCOS = computed(
  () => selectedEmployee.value?.employmentType === "COS",
);

const selectedItem = computed(
  () =>
    inventoryItems.value.find((item) => item.id === assignForm.value.itemId) ||
    null,
);

watch(
  () => assignForm.value.employeeId,
  (employeeId) => {
    const employee = employees.value.find((e) => e.id === employeeId);

    if (employee?.employmentType === "PLANTILLA") {
      assignForm.value.accountableEmployeeId = employee.id;
    } else if (employee?.employmentType === "COS") {
      const existingAccountable = selectedItem.value?.accountableEmployeeId;

      assignForm.value.accountableEmployeeId = plantillaEmployees.value.some(
        (e) => e.id === existingAccountable,
      )
        ? existingAccountable
        : null;
    } else {
      assignForm.value.accountableEmployeeId = null;
    }
  },
);

watch(
  () => assignForm.value.itemId,
  () => {
    if (isSelectedUserCOS.value) {
      const existingAccountable = selectedItem.value?.accountableEmployeeId;

      if (plantillaEmployees.value.some((e) => e.id === existingAccountable)) {
        assignForm.value.accountableEmployeeId = existingAccountable;
      } else {
        assignForm.value.accountableEmployeeId = null;
      }
    }
  },
);

const displayedAssignments = computed(() => {
  const source =
    activeTab.value === "active"
      ? activeAssignments.value
      : returnedAssignments.value;

  const keyword = search.value.trim().toLowerCase();

  if (!keyword) return source;

  return source.filter((assignment) =>
    [
      assignment.propertyNumber,
      assignment.itemName,
      assignment.employeeName,
      assignment.accountableEmployeeName,
      assignment.floor,
      assignment.officeRoom,
    ]
      .filter(Boolean)
      .some((value) => value.toLowerCase().includes(keyword)),
  );
});

async function loadData(showError = true) {
  loading.value = true;

  try {
    const [assignmentResponse, employeeResponse, itemResponse] =
      await Promise.all([
        api.get("/assignments"),
        api.get("/employees"),
        api.get("/items/filter", {
          params: { status: "ACTIVE" },
        }),
      ]);

    assignments.value = assignmentResponse.data;
    employees.value = employeeResponse.data;
    inventoryItems.value = itemResponse.data;
  } catch (error) {
    console.error("Unable to load assignment data:", error);

    if (showError) {
      showNotification(
        error.response?.data?.error ||
          error.response?.data?.message ||
          "Unable to load assignment records. Please try again.",
        "error",
      );
    }
  } finally {
    loading.value = false;
  }
}

function openAssignDialog() {
  assignForm.value = emptyAssignmentForm();
  formError.value = "";
  assignDialog.value = true;
}

async function saveAssignment() {
  formError.value = "";

  if (!assignForm.value.itemId) {
    formError.value = "Please select an inventory item.";
    return;
  }

  if (!assignForm.value.employeeId) {
    formError.value = "Please select an employee.";
    return;
  }

  if (!assignForm.value.floor) {
    formError.value =
      "Please select the floor where the equipment will be located.";
    return;
  }

  if (!assignForm.value.dateAssigned) {
    formError.value = "Assignment date is required.";
    return;
  }

  if (isSelectedUserCOS.value && !assignForm.value.accountableEmployeeId) {
    formError.value =
      "Please select a Plantilla Accountable Employee for the COS user.";
    return;
  }

  const payload = {
    itemId: assignForm.value.itemId,
    employeeId: assignForm.value.employeeId,
    dateAssigned: assignForm.value.dateAssigned,
    conditionOnRelease: assignForm.value.conditionOnRelease,
    floor: assignForm.value.floor,
    officeRoom: assignForm.value.officeRoom.trim() || null,
    remarks: assignForm.value.remarks.trim() || null,
    accountableEmployeeId: isSelectedUserCOS.value
      ? assignForm.value.accountableEmployeeId
      : null,
  };

  saving.value = true;

  try {
    await api.post("/assignments", payload);

    assignDialog.value = false;

    showNotification("Equipment successfully assigned.", "success");

    await loadData(false);
  } catch (error) {
    console.error("Unable to assign equipment:", error);

    formError.value =
      error.response?.data?.error ||
      error.response?.data?.message ||
      "Unable to assign equipment.";

    showNotification(formError.value, "error");
  } finally {
    saving.value = false;
  }
}

function openReturnDialog(assignment) {
  selectedAssignment.value = assignment;
  returnForm.value = emptyReturnForm();
  formError.value = "";
  returnDialog.value = true;
}

async function returnEquipment() {
  formError.value = "";

  if (!returnForm.value.dateReturned) {
    formError.value = "Return date is required.";
    return;
  }

  if (returnForm.value.dateReturned < selectedAssignment.value.dateAssigned) {
    formError.value = "Return date cannot be earlier than assignment date.";
    return;
  }

  const payload = {
    dateReturned: returnForm.value.dateReturned,
    conditionOnReturn: returnForm.value.conditionOnReturn,
    remarks: returnForm.value.remarks.trim() || null,
  };

  saving.value = true;

  try {
    await api.patch(
      `/assignments/${selectedAssignment.value.id}/return`,
      payload,
    );

    returnDialog.value = false;

    showNotification("Equipment successfully returned.", "success");

    await loadData(false);
  } catch (error) {
    console.error("Unable to return equipment:", error);

    formError.value =
      error.response?.data?.error ||
      error.response?.data?.message ||
      "Unable to return equipment.";

    showNotification(formError.value, "error");
  } finally {
    saving.value = false;
  }
}

function formatDate(value) {
  if (!value) return "—";

  return new Date(value + "T00:00:00").toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

function formatFloor(value) {
  const floors = {
    FIRST_FLOOR: "First Floor",
    SECOND_FLOOR: "Second Floor",
    THIRD_FLOOR: "Third Floor",
  };

  return floors[value] || value || "—";
}

onMounted(() => loadData());
</script>

<template>
  <div>
    <!-- HEADER -->
    <div class="d-flex flex-wrap align-center justify-space-between mb-6 ga-3">
      <div>
        <div class="text-h5 font-weight-bold">Equipment Assignments</div>
        <div class="text-body-2 text-grey-darken-1">
          Manage equipment accountability, assignments, and returns.
        </div>
      </div>

      <div class="d-flex ga-2">
        <v-btn
          variant="outlined"
          prepend-icon="mdi-refresh"
          :loading="loading"
          @click="loadData"
        >
          Refresh
        </v-btn>

        <v-btn
          color="primary"
          prepend-icon="mdi-account-arrow-right"
          @click="openAssignDialog"
        >
          Assign Equipment
        </v-btn>
      </div>
    </div>

    <!-- NOTIFICATION -->
    <Transition name="notification-fade">
      <v-alert
        v-if="notification.show"
        :type="notification.type"
        variant="tonal"
        closable
        class="mb-4"
        @click:close="closeNotification"
      >
        {{ notification.message }}
      </v-alert>
    </Transition>

    <!-- SUMMARY -->
    <v-row class="mb-2">
      <v-col cols="12" sm="6" md="3">
        <v-card rounded="lg" elevation="1" class="pa-4">
          <v-icon color="primary" size="30">mdi-package-variant</v-icon>
          <div class="text-body-2 text-grey mt-2">Total Assignments</div>
          <div class="text-h4 font-weight-bold">
            {{ loading ? "..." : assignments.length }}
          </div>
        </v-card>
      </v-col>

      <v-col cols="12" sm="6" md="3">
        <v-card rounded="lg" elevation="1" class="pa-4">
          <v-icon color="success" size="30">mdi-account-check</v-icon>
          <div class="text-body-2 text-grey mt-2">Active Assignments</div>
          <div class="text-h4 font-weight-bold">
            {{ loading ? "..." : activeAssignments.length }}
          </div>
        </v-card>
      </v-col>

      <v-col cols="12" sm="6" md="3">
        <v-card rounded="lg" elevation="1" class="pa-4">
          <v-icon color="info" size="30">mdi-package-check</v-icon>
          <div class="text-body-2 text-grey mt-2">Returned Equipment</div>
          <div class="text-h4 font-weight-bold">
            {{ loading ? "..." : returnedAssignments.length }}
          </div>
        </v-card>
      </v-col>

      <v-col cols="12" sm="6" md="3">
        <v-card rounded="lg" elevation="1" class="pa-4">
          <v-icon color="warning" size="30">mdi-package-variant-closed</v-icon>
          <div class="text-body-2 text-grey mt-2">Available Equipment</div>
          <div class="text-h4 font-weight-bold">
            {{ loading ? "..." : availableItems.length }}
          </div>
        </v-card>
      </v-col>
    </v-row>

    <!-- ASSIGNMENT TABLE -->
    <v-card rounded="lg" elevation="1">
      <div
        class="pa-4 d-flex flex-wrap align-center justify-space-between ga-3"
      >
        <div>
          <div class="text-h6 font-weight-bold">Assignment Records</div>
          <div class="text-caption text-grey">
            Monitor equipment assigned to CHEDRO10 employees.
          </div>
        </div>

        <v-text-field
          v-model="search"
          label="Search assignments"
          prepend-inner-icon="mdi-magnify"
          variant="outlined"
          density="comfortable"
          hide-details
          clearable
          style="max-width: 300px"
        />
      </div>

      <v-divider />

      <v-tabs v-model="activeTab" color="primary">
        <v-tab value="active">
          Active Assignments
          <v-chip size="x-small" class="ml-2">
            {{ activeAssignments.length }}
          </v-chip>
        </v-tab>

        <v-tab value="returned">
          Returned Equipment
          <v-chip size="x-small" class="ml-2">
            {{ returnedAssignments.length }}
          </v-chip>
        </v-tab>
      </v-tabs>

      <v-divider />

      <v-data-table
        :headers="
          activeTab === 'active'
            ? [
                { title: 'Property Number', key: 'propertyNumber' },
                { title: 'Equipment', key: 'itemName' },
                { title: 'Selected User', key: 'employeeName' },
                {
                  title: 'Accountable Employee',
                  key: 'accountableEmployeeName',
                },
                { title: 'Floor', key: 'floor' },
                { title: 'Office / Room', key: 'officeRoom' },
                { title: 'Date Assigned', key: 'dateAssigned' },
                { title: 'Condition', key: 'conditionOnRelease' },
                {
                  title: 'Actions',
                  key: 'actions',
                  sortable: false,
                  align: 'center',
                },
              ]
            : [
                { title: 'Property Number', key: 'propertyNumber' },
                { title: 'Equipment', key: 'itemName' },
                { title: 'Selected User', key: 'employeeName' },
                {
                  title: 'Accountable Employee',
                  key: 'accountableEmployeeName',
                },
                { title: 'Floor', key: 'floor' },
                { title: 'Office / Room', key: 'officeRoom' },
                { title: 'Date Assigned', key: 'dateAssigned' },
                { title: 'Date Returned', key: 'dateReturned' },
                { title: 'Condition on Return', key: 'conditionOnReturn' },
              ]
        "
        :items="displayedAssignments"
        :loading="loading"
        item-value="id"
        no-data-text="No assignment records found."
      >
        <template #item.propertyNumber="{ item }">
          <span class="font-weight-medium">
            {{ item.propertyNumber }}
          </span>
        </template>

        <template #item.accountableEmployeeName="{ item }">
          {{ item.accountableEmployeeName || "—" }}
        </template>

        <template #item.floor="{ item }">
          {{ formatFloor(item.floor) }}
        </template>

        <template #item.officeRoom="{ item }">
          {{ item.officeRoom || "—" }}
        </template>

        <template #item.dateAssigned="{ item }">
          {{ formatDate(item.dateAssigned) }}
        </template>

        <template #item.dateReturned="{ item }">
          {{ formatDate(item.dateReturned) }}
        </template>

        <template #item.conditionOnRelease="{ item }">
          <v-chip size="small" color="info" variant="tonal">
            {{ item.conditionOnRelease || "—" }}
          </v-chip>
        </template>

        <template #item.conditionOnReturn="{ item }">
          <v-chip size="small" color="success" variant="tonal">
            {{ item.conditionOnReturn || "—" }}
          </v-chip>
        </template>

        <template #item.actions="{ item }">
          <v-btn
            color="success"
            variant="tonal"
            size="small"
            prepend-icon="mdi-package-down"
            @click="openReturnDialog(item)"
          >
            Return
          </v-btn>
        </template>
      </v-data-table>
    </v-card>

    <!-- ASSIGN EQUIPMENT DIALOG -->
    <v-dialog v-model="assignDialog" max-width="700" persistent>
      <v-card rounded="lg">
        <v-card-title class="pa-5">
          <div class="text-h6 font-weight-bold">Assign Equipment</div>
          <div class="text-caption text-grey">
            Select equipment and the employee who will use it.
          </div>
        </v-card-title>

        <v-divider />

        <v-card-text class="pa-5">
          <v-alert v-if="formError" type="error" variant="tonal" class="mb-4">
            {{ formError }}
          </v-alert>

          <v-alert
            v-if="availableItems.length === 0"
            type="warning"
            variant="tonal"
            class="mb-4"
          >
            There are currently no available active inventory items to assign.
          </v-alert>

          <v-select
            v-model="assignForm.itemId"
            :items="availableItems"
            item-title="displayLabel"
            item-value="id"
            label="Select Inventory Item *"
            variant="outlined"
            density="comfortable"
            no-data-text="No available inventory items."
            class="mb-2"
          />

          <v-select
            v-model="assignForm.employeeId"
            :items="activeEmployees"
            item-title="displayLabel"
            item-value="id"
            label="Selected User *"
            variant="outlined"
            density="comfortable"
            no-data-text="No active employees found."
            class="mb-2"
          />

          <!-- COS ACCOUNTABILITY -->
          <v-expand-transition>
            <div v-if="isSelectedUserCOS">
              <v-alert type="info" variant="tonal" class="mb-4">
                The selected user is a COS employee. An active Plantilla
                employee must be designated as the Accountable Employee.
              </v-alert>

              <v-select
                v-model="assignForm.accountableEmployeeId"
                :items="plantillaEmployees"
                item-title="fullName"
                item-value="id"
                label="Accountable Employee (Plantilla) *"
                variant="outlined"
                density="comfortable"
                no-data-text="No active Plantilla employees found."
                class="mb-2"
              />
            </div>
          </v-expand-transition>

          <v-divider class="my-4" />

          <div class="text-subtitle-2 font-weight-bold mb-3">
            Equipment Location
          </div>

          <v-select
            v-model="assignForm.floor"
            :items="[
              { title: 'First Floor', value: 'FIRST_FLOOR' },
              { title: 'Second Floor', value: 'SECOND_FLOOR' },
              { title: 'Third Floor', value: 'THIRD_FLOOR' },
            ]"
            item-title="title"
            item-value="value"
            label="Floor *"
            variant="outlined"
            density="comfortable"
            class="mb-2"
          />

          <v-text-field
            v-model="assignForm.officeRoom"
            label="Office / Room"
            placeholder="e.g. Administrative Division, Room 203"
            variant="outlined"
            density="comfortable"
            maxlength="150"
            counter="150"
            class="mb-2"
          />

          <v-text-field
            v-model="assignForm.dateAssigned"
            label="Date Assigned *"
            type="date"
            variant="outlined"
            density="comfortable"
            class="mb-2"
          />

          <v-select
            v-model="assignForm.conditionOnRelease"
            :items="['Good', 'Fair', 'Poor', 'Needs Repair']"
            label="Condition on Release"
            variant="outlined"
            density="comfortable"
            class="mb-2"
          />

          <v-textarea
            v-model="assignForm.remarks"
            label="Remarks"
            variant="outlined"
            rows="2"
            auto-grow
          />
        </v-card-text>

        <v-divider />

        <v-card-actions class="pa-4">
          <v-spacer />

          <v-btn
            variant="outlined"
            :disabled="saving"
            @click="assignDialog = false"
          >
            Cancel
          </v-btn>

          <v-btn
            color="primary"
            prepend-icon="mdi-content-save"
            :loading="saving"
            :disabled="availableItems.length === 0"
            @click="saveAssignment"
          >
            Confirm Assignment
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- RETURN EQUIPMENT DIALOG -->
    <v-dialog v-model="returnDialog" max-width="600" persistent>
      <v-card rounded="lg">
        <v-card-title class="pa-5">
          <div class="text-h6 font-weight-bold">Return Equipment</div>
          <div class="text-caption text-grey">
            Record the return details for this equipment.
          </div>
        </v-card-title>

        <v-divider />

        <v-card-text class="pa-5">
          <v-alert
            v-if="selectedAssignment"
            type="info"
            variant="tonal"
            class="mb-4"
          >
            <div class="font-weight-bold">
              {{ selectedAssignment.itemName }}
            </div>
            <div>Property No.: {{ selectedAssignment.propertyNumber }}</div>
            <div>Selected User: {{ selectedAssignment.employeeName }}</div>
          </v-alert>

          <v-alert v-if="formError" type="error" variant="tonal" class="mb-4">
            {{ formError }}
          </v-alert>

          <v-text-field
            v-model="returnForm.dateReturned"
            label="Date Returned *"
            type="date"
            variant="outlined"
            density="comfortable"
            class="mb-2"
          />

          <v-select
            v-model="returnForm.conditionOnReturn"
            :items="['Good', 'Fair', 'Poor', 'Needs Repair']"
            label="Condition on Return"
            variant="outlined"
            density="comfortable"
            class="mb-2"
          />

          <v-textarea
            v-model="returnForm.remarks"
            label="Remarks"
            variant="outlined"
            rows="2"
            auto-grow
          />
        </v-card-text>

        <v-divider />

        <v-card-actions class="pa-4">
          <v-spacer />

          <v-btn
            variant="outlined"
            :disabled="saving"
            @click="returnDialog = false"
          >
            Cancel
          </v-btn>

          <v-btn
            color="success"
            prepend-icon="mdi-check-circle"
            :loading="saving"
            @click="returnEquipment"
          >
            Confirm Return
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
</style>
