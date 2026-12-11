<script setup>
import { ref, computed, onMounted } from "vue";
import api from "../services/api";

const employees = ref([]);
const items = ref([]);
const assignments = ref([]);

const loading = ref(false);
const errorMessage = ref("");
const search = ref("");

const detailsDialog = ref(false);
const selectedEmployee = ref(null);

const activePlantillaEmployees = computed(() =>
  employees.value.filter(
    (employee) =>
      employee.employmentType === "PLANTILLA" && employee.isActive === true,
  ),
);

const accountableItems = computed(() =>
  items.value.filter((item) => item.accountableEmployeeId != null),
);

const activeAssignments = computed(() =>
  assignments.value.filter((assignment) => !assignment.dateReturned),
);

const accountableEmployeeRows = computed(() => {
  return activePlantillaEmployees.value
    .map((employee) => {
      const employeeItems = accountableItems.value.filter(
        (item) => String(item.accountableEmployeeId) === String(employee.id),
      );

      const employeeAssignments = activeAssignments.value.filter(
        (assignment) =>
          String(assignment.accountableEmployeeId) === String(employee.id),
      );

      const uniqueUsers = new Set(
        employeeAssignments.map((assignment) => assignment.employeeId),
      );

      return {
        ...employee,
        propertyCount: employeeItems.length,
        userCount: uniqueUsers.size,
        assignedCount: new Set(
          employeeAssignments.map((assignment) => assignment.itemId),
        ).size,
      };
    })
    .filter((employee) => {
      if (!search.value.trim()) return true;

      return employee.fullName
        .toLowerCase()
        .includes(search.value.trim().toLowerCase());
    })
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
});

const totalAccountableProperties = computed(
  () => accountableItems.value.length,
);

const totalUsers = computed(
  () =>
    new Set(activeAssignments.value.map((assignment) => assignment.employeeId))
      .size,
);

const unassignedProperties = computed(() => {
  const assignedIds = new Set(
    activeAssignments.value.map((assignment) => assignment.itemId),
  );

  return accountableItems.value.filter((item) => !assignedIds.has(item.id));
});

const selectedEmployeeItems = computed(() => {
  if (!selectedEmployee.value) return [];

  return accountableItems.value.filter(
    (item) =>
      String(item.accountableEmployeeId) === String(selectedEmployee.value.id),
  );
});

const selectedEmployeeAssignments = computed(() => {
  if (!selectedEmployee.value) return [];

  return activeAssignments.value.filter(
    (assignment) =>
      String(assignment.accountableEmployeeId) ===
      String(selectedEmployee.value.id),
  );
});

const selectedEmployeeUsers = computed(() => {
  const userMap = new Map();

  selectedEmployeeAssignments.value.forEach((assignment) => {
    if (!userMap.has(assignment.employeeId)) {
      userMap.set(assignment.employeeId, {
        employeeId: assignment.employeeId,
        employeeName: assignment.employeeName,
        properties: [],
      });
    }

    userMap.get(assignment.employeeId).properties.push(assignment);
  });

  return Array.from(userMap.values()).sort((a, b) =>
    a.employeeName.localeCompare(b.employeeName),
  );
});

async function loadAccountability() {
  loading.value = true;
  errorMessage.value = "";

  try {
    const [employeesResponse, itemsResponse, assignmentsResponse] =
      await Promise.all([
        api.get("/employees"),
        api.get("/items"),
        api.get("/assignments/active"),
      ]);

    employees.value = Array.isArray(employeesResponse.data)
      ? employeesResponse.data
      : [];

    items.value = Array.isArray(itemsResponse.data) ? itemsResponse.data : [];

    assignments.value = Array.isArray(assignmentsResponse.data)
      ? assignmentsResponse.data
      : [];
  } catch (error) {
    console.error("Unable to load accountability records:", error);

    errorMessage.value =
      error.response?.data?.message ||
      error.response?.data?.error ||
      "Unable to load accountability information. Please check the backend.";
  } finally {
    loading.value = false;
  }
}

function openEmployeeDetails(employee) {
  selectedEmployee.value = employee;
  detailsDialog.value = true;
}

function formatAmount(value) {
  if (value === null || value === undefined || value === "") return "—";

  return Number(value).toLocaleString("en-PH", {
    style: "currency",
    currency: "PHP",
  });
}

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

function escapeHtml(value) {
  return String(value ?? "—").replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function getEmployee(employeeId) {
  return employees.value.find(
    (employee) => String(employee.id) === String(employeeId),
  );
}

function getActiveAssignment(itemId) {
  return activeAssignments.value.find(
    (assignment) => String(assignment.itemId) === String(itemId),
  );
}

function buildReportTable(rows, personName, isActualUser = false) {
  if (!rows.length) {
    return `
      <tr>
        <td colspan="${isActualUser ? 5 : 4}" class="empty">
          No records found.
        </td>
      </tr>
    `;
  }

  return rows
    .map(
      (row, index) => `
      <tr>
        <td>${index + 1}</td>
        ${
          isActualUser
            ? `<td>${escapeHtml(row.actualUser)}</td>`
            : `<td>${escapeHtml(personName)}</td>`
        }
        <td>${escapeHtml(row.propertyNumber)}</td>
        <td>${escapeHtml(row.itemName)}</td>
        ${
          isActualUser
            ? `<td class="amount">${escapeHtml(formatAmount(row.amount))}</td>`
            : `<td class="amount">${escapeHtml(formatAmount(row.amount))}</td>`
        }
      </tr>
    `,
    )
    .join("");
}

function reportSection(employee, rows) {
  return `
    <div class="two-column-report">

      <section class="report-column">
        <h2>ACCOUNTABLE PERSON</h2>
        <p class="person-name">${escapeHtml(employee.fullName)}</p>
        <p class="person-position">${escapeHtml(employee.position || "—")}</p>

        <table>
          <thead>
            <tr>
              <th>No.</th>
              <th>Accountable Person</th>
              <th>Property Number</th>
              <th>Equipment</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            ${buildReportTable(rows, employee.fullName)}
          </tbody>
        </table>

        <p class="section-total">
          Number of properties: <strong>${rows.length}</strong>
        </p>
      </section>

      <section class="report-column">
        <h2>ACTUAL USER</h2>
        <p class="person-name">Employees Currently Using Equipment</p>
        <p class="person-position">Plantilla and COS Employees</p>

        <table>
          <thead>
            <tr>
              <th>No.</th>
              <th>Actual User</th>
              <th>Property Number</th>
              <th>Equipment</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            ${buildReportTable(rows, "", true)}
          </tbody>
        </table>

        <p class="section-total">
          Number of properties: <strong>${rows.length}</strong>
        </p>
      </section>

    </div>
  `;
}

function createPrintDocument(title, sections) {
  const reportDate = new Date().toLocaleDateString("en-PH", {
    year: "numeric",
    month: "long",
    day: "2-digit",
  });

  const printWindow = window.open("", "_blank", "width=1200,height=800");

  if (!printWindow) {
    errorMessage.value =
      "The report window was blocked. Please allow pop-ups for this site and try again.";
    return;
  }

  const html = `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>${escapeHtml(title)}</title>
        <style>
          @page { size: A4 landscape; margin: 12mm; }
          * { box-sizing: border-box; }
          body {
            font-family: Arial, Helvetica, sans-serif;
            color: #222;
            font-size: 9px;
            margin: 0;
          }
          .office-heading { text-align: center; margin-bottom: 18px; }
          .office-heading h1 { font-size: 15px; margin: 0 0 4px; }
          .office-heading p { font-size: 10px; margin: 2px 0; }
          .report-title {
            text-align: center;
            font-size: 13px;
            font-weight: bold;
            text-transform: uppercase;
            margin: 14px 0 5px;
          }
          .report-date { text-align: right; margin: 0 0 16px; }
          .report-section { margin: 0 0 22px; }
          tr { break-inside: avoid; }
          .report-section .two-column-report {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  align-items: start;
}

.report-column {
  min-width: 0;
}

.report-column h2 {
  font-size: 11px;
  text-align: center;
  background: #eaeaea;
  border: 1px solid #777;
  padding: 7px 4px;
  margin: 0 0 8px;
}

.person-name {
  font-weight: bold;
  text-align: center;
  margin: 4px 0;
}

.person-position {
  text-align: center;
  font-size: 8px;
  margin: 2px 0 8px;
}

.report-column table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 8px;
}

.report-column th,
.report-column td {
  border: 1px solid #777;
  padding: 5px 3px;
  text-align: left;
  vertical-align: top;
  overflow-wrap: anywhere;
}

.report-column th {
  background: #eaeaea;
}

.report-column th:first-child {
  width: 7%;
}

.report-column th:last-child {
  width: 15%;
}

.amount {
  text-align: right !important;
}

.empty {
  text-align: center !important;
  padding: 14px !important;
}

.section-total {
  text-align: right;
  margin: 6px 0 0;
  font-size: 8px;
}

@media print {
  .two-column-report {
    grid-template-columns: 1fr 1fr;
  }
}
          .section-subtitle { margin: 2px 0 7px; }
          table { width: 100%; border-collapse: collapse; table-layout: fixed; }
          th, td {
            border: 1px solid #777;
            padding: 5px 4px;
            text-align: left;
            vertical-align: top;
            overflow-wrap: anywhere;
          }
          th { background: #eaeaea; font-weight: bold; }
          th:nth-child(1) { width: 4%; }
          th:nth-child(2) { width: 11%; }
          th:nth-child(3) { width: 11%; }
          th:nth-child(4) { width: 14%; }
          th:nth-child(5) { width: 9%; }
          th:nth-child(6) { width: 9%; }
          th:nth-child(7) { width: 8%; }
          th:nth-child(8) { width: 14%; }
          th:nth-child(9) { width: 8%; }
          th:nth-child(10) { width: 12%; }
          .amount { text-align: right; }
          .empty { text-align: center; padding: 14px; }
          .section-total { text-align: right; margin: 6px 0 0; }
          .signature-area {
            display: flex;
            justify-content: space-between;
            gap: 50px;
            margin-top: 42px;
            page-break-inside: avoid;
          }
          .signature { width: 45%; text-align: center; }
          .signature-line { border-top: 1px solid #222; padding-top: 5px; margin-top: 35px; }
          .signature small { display: block; margin-top: 3px; }
          @media print {
            body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          }
        </style>
      </head>
      <body>
        <header class="office-heading">
          <h1>COMMISSION ON HIGHER EDUCATION</h1>
          <p>CHEDRO10</p>
          <p>Cagayan de Oro City</p>
        </header>
        <div class="report-title">${escapeHtml(title)}</div>
        <p class="report-date">Report Date: ${escapeHtml(reportDate)}</p>
        ${sections}
        <div class="signature-area">
          <div class="signature">
            <div class="signature-line">Prepared by</div>
            <small>Supply / Property Unit</small>
          </div>
          <div class="signature">
            <div class="signature-line">Reviewed / Noted by</div>
            <small>Authorized Official</small>
          </div>
        </div>
        <script>
          window.addEventListener("load", () => {
            window.focus();
            window.print();
          });
        <\/script>
      </body>
    </html>
  `;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}

function printSelectedEmployeeReport() {
  if (!selectedEmployee.value) return;

  const employee = selectedEmployee.value;
  const rows = selectedEmployeeItems.value.map((item) => {
    const assignment = getActiveAssignment(item.id);
    const actualEmployee = assignment
      ? getEmployee(assignment.employeeId)
      : null;

    return {
      ...item,
      actualUser: assignment
        ? `${assignment.employeeName} (${actualEmployee?.employmentType || "Employee"})`
        : "Not currently assigned",
      dateAssigned: assignment?.dateAssigned,
    };
  });

  const subtitle = [
    `Accountable Employee: ${employee.fullName}`,
    `Position: ${employee.position || "—"}`,
    `Employee ID: ${employee.id}`,
    "Coverage: All properties under this employee's accountability, regardless of whether the actual user is Plantilla or COS.",
  ].join(" | ");

  const section = reportSection(employee, rows);

  createPrintDocument(
    `Property Accountability - ${employee.fullName}`,
    section,
  );
}

onMounted(loadAccountability);
</script>

<template>
  <div>
    <!-- PAGE HEADER -->
    <div class="d-flex flex-wrap align-center justify-space-between mb-6 ga-3">
      <div>
        <div class="text-h5 font-weight-bold">Accountability Management</div>

        <div class="text-body-2 text-grey-darken-1">
          Monitor equipment under the accountability of Plantilla employees.
        </div>
      </div>

      <v-btn
        color="primary"
        variant="outlined"
        prepend-icon="mdi-refresh"
        :loading="loading"
        @click="loadAccountability"
      >
        Refresh
      </v-btn>
    </div>

    <!-- ERROR -->
    <v-alert v-if="errorMessage" type="error" variant="tonal" class="mb-4">
      {{ errorMessage }}
    </v-alert>

    <!-- SUMMARY CARDS -->
    <v-row class="mb-2">
      <v-col cols="12" sm="6" md="3">
        <v-card rounded="lg" elevation="1" class="pa-4">
          <v-icon color="primary" size="30"> mdi-account-tie </v-icon>

          <div class="text-body-2 text-grey mt-2">
            Active Accountable Employees
          </div>

          <div class="text-h4 font-weight-bold">
            {{ loading ? "..." : activePlantillaEmployees.length }}
          </div>
        </v-card>
      </v-col>

      <v-col cols="12" sm="6" md="3">
        <v-card rounded="lg" elevation="1" class="pa-4">
          <v-icon color="info" size="30"> mdi-package-variant </v-icon>

          <div class="text-body-2 text-grey mt-2">
            Properties Under Accountability
          </div>

          <div class="text-h4 font-weight-bold">
            {{ loading ? "..." : totalAccountableProperties }}
          </div>
        </v-card>
      </v-col>

      <v-col cols="12" sm="6" md="3">
        <v-card rounded="lg" elevation="1" class="pa-4">
          <v-icon color="success" size="30"> mdi-account-group </v-icon>

          <div class="text-body-2 text-grey mt-2">
            Employees Using Equipment
          </div>

          <div class="text-h4 font-weight-bold">
            {{ loading ? "..." : totalUsers }}
          </div>
        </v-card>
      </v-col>

      <v-col cols="12" sm="6" md="3">
        <v-card rounded="lg" elevation="1" class="pa-4">
          <v-icon color="warning" size="30">
            mdi-package-variant-closed
          </v-icon>

          <div class="text-body-2 text-grey mt-2">Not Currently Assigned</div>

          <div class="text-h4 font-weight-bold">
            {{ loading ? "..." : unassignedProperties.length }}
          </div>
        </v-card>
      </v-col>
    </v-row>

    <!-- ACCOUNTABLE EMPLOYEE TABLE -->
    <v-card rounded="lg" elevation="1">
      <div class="pa-4">
        <div class="text-h6 font-weight-bold">
          Accountable Employee Directory
        </div>

        <div class="text-caption text-grey">
          View the equipment and personnel under each Plantilla employee's
          accountability.
        </div>
      </div>

      <v-divider />

      <div class="pa-4">
        <v-text-field
          v-model="search"
          label="Search accountable employee"
          prepend-inner-icon="mdi-magnify"
          variant="outlined"
          density="comfortable"
          hide-details
          clearable
        />
      </div>

      <v-divider />

      <v-data-table
        :headers="[
          { title: 'Accountable Employee', key: 'fullName' },
          { title: 'Position', key: 'position' },
          { title: 'Properties', key: 'propertyCount', align: 'center' },
          { title: 'Employees Using', key: 'userCount', align: 'center' },
          {
            title: 'Actions',
            key: 'actions',
            sortable: false,
            align: 'center',
          },
        ]"
        :items="accountableEmployeeRows"
        :loading="loading"
        item-value="id"
        no-data-text="No accountable Plantilla employees found."
      >
        <template #item.position="{ item }">
          {{ item.position || "—" }}
        </template>

        <template #item.propertyCount="{ item }">
          <v-chip color="info" variant="tonal" size="small">
            {{ item.propertyCount }}
          </v-chip>
        </template>

        <template #item.userCount="{ item }">
          <v-chip color="success" variant="tonal" size="small">
            {{ item.userCount }}
          </v-chip>
        </template>

        <template #item.actions="{ item }">
          <v-btn
            color="primary"
            variant="tonal"
            size="small"
            prepend-icon="mdi-eye"
            @click="openEmployeeDetails(item)"
          >
            View Details
          </v-btn>
        </template>
      </v-data-table>
    </v-card>

    <!-- EMPLOYEE ACCOUNTABILITY DETAILS -->
    <v-dialog v-model="detailsDialog" max-width="1100" scrollable>
      <v-card rounded="lg">
        <v-card-title class="pa-5">
          <div class="d-flex align-center justify-space-between">
            <div>
              <div class="text-h6 font-weight-bold">
                {{ selectedEmployee?.fullName }}
              </div>

              <div class="text-caption text-grey">
                {{ selectedEmployee?.position || "Plantilla Employee" }}
              </div>
            </div>

            <div class="d-flex align-center ga-2 flex-wrap">
              <v-chip color="info" variant="tonal">
                Accountable Employee
              </v-chip>
              <v-btn
                color="primary"
                prepend-icon="mdi-printer"
                :disabled="!selectedEmployee"
                @click="printSelectedEmployeeReport"
              >
                Print This Employee's Report
              </v-btn>
            </div>
          </div>
        </v-card-title>

        <v-divider />

        <v-card-text class="pa-5">
          <!-- DETAIL SUMMARY -->
          <v-row class="mb-3">
            <v-col cols="12" sm="4">
              <v-card color="blue-lighten-5" rounded="lg" class="pa-3">
                <div class="text-caption text-grey-darken-2">
                  Total Accountable Properties
                </div>
                <div class="text-h5 font-weight-bold">
                  {{ selectedEmployeeItems.length }}
                </div>
              </v-card>
            </v-col>

            <v-col cols="12" sm="4">
              <v-card color="green-lighten-5" rounded="lg" class="pa-3">
                <div class="text-caption text-grey-darken-2">
                  Employees Using Equipment
                </div>
                <div class="text-h5 font-weight-bold">
                  {{ selectedEmployeeUsers.length }}
                </div>
              </v-card>
            </v-col>

            <v-col cols="12" sm="4">
              <v-card color="orange-lighten-5" rounded="lg" class="pa-3">
                <div class="text-caption text-grey-darken-2">
                  Not Currently Assigned
                </div>
                <div class="text-h5 font-weight-bold">
                  {{
                    selectedEmployeeItems.filter(
                      (item) =>
                        !activeAssignments.some(
                          (assignment) => assignment.itemId === item.id,
                        ),
                    ).length
                  }}
                </div>
              </v-card>
            </v-col>
          </v-row>

          <!-- EMPLOYEES UNDER PROVISION -->
          <div class="text-h6 font-weight-bold mb-3">
            Employees Under This Accountability
          </div>

          <v-alert
            v-if="selectedEmployeeUsers.length === 0"
            type="info"
            variant="tonal"
            class="mb-4"
          >
            No employees are currently using equipment under this accountable
            employee.
          </v-alert>

          <v-expansion-panels v-else variant="accordion" class="mb-6">
            <v-expansion-panel
              v-for="user in selectedEmployeeUsers"
              :key="user.employeeId"
            >
              <v-expansion-panel-title>
                <div
                  class="d-flex align-center justify-space-between w-100 pr-3"
                >
                  <div>
                    <div class="font-weight-medium">
                      {{ user.employeeName }}
                    </div>
                    <div class="text-caption text-grey">
                      Actual Equipment User
                    </div>
                  </div>

                  <v-chip color="primary" size="small" variant="tonal">
                    {{ user.properties.length }} properties
                  </v-chip>
                </div>
              </v-expansion-panel-title>

              <v-expansion-panel-text>
                <v-table density="comfortable">
                  <thead>
                    <tr>
                      <th>Property Number</th>
                      <th>Equipment</th>
                      <th>Date Assigned</th>
                      <th>Condition on Release</th>
                    </tr>
                  </thead>

                  <tbody>
                    <tr v-for="property in user.properties" :key="property.id">
                      <td>{{ property.propertyNumber }}</td>
                      <td>{{ property.itemName }}</td>
                      <td>{{ formatDate(property.dateAssigned) }}</td>
                      <td>{{ property.conditionOnRelease || "—" }}</td>
                    </tr>
                  </tbody>
                </v-table>
              </v-expansion-panel-text>
            </v-expansion-panel>
          </v-expansion-panels>

          <!-- ALL ACCOUNTABLE PROPERTIES -->
          <div class="text-h6 font-weight-bold mb-3">
            All Accountable Properties
          </div>

          <v-table density="comfortable">
            <thead>
              <tr>
                <th>Property Number</th>
                <th>Equipment Name</th>
                <th>Item Type</th>
                <th>Serial Number</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              <tr v-for="item in selectedEmployeeItems" :key="item.id">
                <td>{{ item.propertyNumber }}</td>
                <td>{{ item.itemName }}</td>
                <td>{{ item.itemTypeName || "—" }}</td>
                <td>{{ item.serialNumber || "—" }}</td>
                <td>{{ formatAmount(item.amount) }}</td>
                <td>
                  <v-chip
                    :color="
                      item.status === 'ACTIVE'
                        ? 'success'
                        : item.status === 'UNDER_REPAIR'
                          ? 'warning'
                          : 'grey'
                    "
                    size="small"
                    variant="tonal"
                  >
                    {{ item.status }}
                  </v-chip>
                </td>
              </tr>

              <tr v-if="selectedEmployeeItems.length === 0">
                <td colspan="6" class="text-center text-grey py-5">
                  No properties are currently under this employee's
                  accountability.
                </td>
              </tr>
            </tbody>
          </v-table>
        </v-card-text>

        <v-divider />

        <v-card-actions class="pa-4">
          <v-spacer />

          <v-btn
            color="primary"
            variant="outlined"
            @click="detailsDialog = false"
          >
            Close
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>
