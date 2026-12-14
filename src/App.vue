<script setup>
import { ref, computed, onMounted } from "vue";
import api from "./services/api";
import InventoryView from "./components/InventoryView.vue";
import AcquisitionsView from "./components/AcquisitionsView.vue";
import EmployeesView from "./components/EmployeesView.vue";
import AssignmentsView from "./components/AssignmentsView.vue";
import InventorySettingsView from "./components/InventorySettingsView.vue";
import SuppliersView from "./components/SuppliersView.vue";
import AccountabilityView from "./components/AccountabilityView.vue";

const drawer = ref(true);
const selectedMenu = ref("dashboard");

const items = ref([]);
const assignments = ref([]);
const acquisitions = ref([]);
const maintenanceRecords = ref([]);
const loading = ref(false);
const errorMessage = ref("");

const menuItems = [
  { title: "Dashboard", icon: "mdi-view-dashboard", value: "dashboard" },
  {
    title: "Inventory",
    icon: "mdi-package-variant-closed",
    value: "inventory",
  },
  { title: "Acquisitions", icon: "mdi-cart-plus", value: "acquisitions" },
  { title: "Employees", icon: "mdi-account-group", value: "employees" },
  {
    title: "Accountability",
    icon: "mdi-clipboard-list",
    value: "accountability",
  },
  { title: "Assignments", icon: "mdi-clipboard-account", value: "assignments" },
  { title: "Maintenance", icon: "mdi-tools", value: "maintenance" },
  {
    title: "Inventory Settings",
    icon: "mdi-cog",
    value: "inventory-settings",
  },
  { title: "Suppliers", icon: "mdi-truck", value: "suppliers" },
];

const totalEquipment = computed(() => items.value.length);

const activeEquipment = computed(
  () => items.value.filter((item) => item.status === "ACTIVE").length,
);

const underRepair = computed(
  () => items.value.filter((item) => item.status === "UNDER_REPAIR").length,
);

const assignedEquipment = computed(
  () =>
    new Set(
      assignments.value
        .filter((assignment) => assignment.dateReturned === null)
        .map((assignment) => assignment.itemId),
    ).size,
);

const categoryDistribution = computed(() => {
  const counts = {};

  items.value.forEach((item) => {
    const category = item.categoryName || "Uncategorized";
    counts[category] = (counts[category] || 0) + 1;
  });

  return Object.entries(counts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
});

const acquisitionDistribution = computed(() => {
  return [
    {
      name: "New Acquisition",
      count: items.value.filter((item) => item.acquisitionType === "NEW")
        .length,
      color: "primary",
    },
    {
      name: "Existing Equipment",
      count: items.value.filter((item) => item.acquisitionType === "EXISTING")
        .length,
      color: "success",
    },
  ];
});

const recentAcquisitions = computed(() =>
  [...acquisitions.value]
    .sort(
      (a, b) =>
        new Date(b.purchaseDate || b.createdAt) -
        new Date(a.purchaseDate || a.createdAt),
    )
    .slice(0, 5),
);

const recentAssignments = computed(() =>
  [...assignments.value]
    .sort(
      (a, b) =>
        new Date(b.dateAssigned || b.createdAt) -
        new Date(a.dateAssigned || a.createdAt),
    )
    .slice(0, 5),
);

const pendingMaintenance = computed(
  () =>
    maintenanceRecords.value.filter((record) => record.status === "PENDING")
      .length,
);

const inProgressMaintenance = computed(
  () =>
    maintenanceRecords.value.filter((record) => record.status === "IN_PROGRESS")
      .length,
);

const completedMaintenance = computed(
  () =>
    maintenanceRecords.value.filter((record) => record.status === "COMPLETED")
      .length,
);

const recentMaintenance = computed(() =>
  [...maintenanceRecords.value]
    .sort(
      (a, b) =>
        new Date(b.maintenanceDate || b.createdAt) -
        new Date(a.maintenanceDate || a.createdAt),
    )
    .slice(0, 5),
);

function maintenanceStatusColor(status) {
  switch (status) {
    case "PENDING":
      return "warning";
    case "IN_PROGRESS":
      return "info";
    case "COMPLETED":
      return "success";
    default:
      return "grey";
  }
}

function formatDashboardDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

const dashboardCards = computed(() => [
  {
    title: "Total Equipment",
    value: totalEquipment.value,
    icon: "mdi-package-variant",
    color: "primary",
  },
  {
    title: "Active Equipment",
    value: activeEquipment.value,
    icon: "mdi-check-circle",
    color: "success",
  },
  {
    title: "Assigned Equipment",
    value: assignedEquipment.value,
    icon: "mdi-account-check",
    color: "info",
  },
  {
    title: "Under Repair",
    value: underRepair.value,
    icon: "mdi-tools",
    color: "warning",
  },
]);

async function loadDashboard() {
  loading.value = true;
  errorMessage.value = "";

  try {
    const [
      itemsResponse,
      assignmentsResponse,
      acquisitionsResponse,
      maintenanceResponse,
    ] = await Promise.all([
      api.get("/items"),
      api.get("/assignments"),
      api.get("/acquisitions"),
      api.get("/maintenance"),
    ]);

    items.value = itemsResponse.data;
    assignments.value = assignmentsResponse.data;
    acquisitions.value = acquisitionsResponse.data;
    maintenanceRecords.value = maintenanceResponse.data;
  } catch (error) {
    console.error("Dashboard loading error:", error);
    errorMessage.value = "Unable to load dashboard information.";
  } finally {
    loading.value = false;
  }
}

onMounted(loadDashboard);
</script>

<template>
  <v-app>
    <v-navigation-drawer
      v-model="drawer"
      color="#163B65"
      theme="dark"
      width="260"
    >
      <div class="d-flex align-center pa-3" style="min-height: 72px">
        <v-img
          src="/logo.webp"
          alt="CHED Official Logo"
          width="52"
          height="52"
          max-width="52"
          contain
          class="mr-3"
        />

        <div>
          <div class="text-subtitle-2 font-weight-bold">CHEDRO10</div>
          <div class="text-caption">Property & Inventory System</div>
        </div>
      </div>

      <v-divider color="white" opacity="0.2" />

      <v-list nav density="comfortable">
        <v-list-item
          v-for="item in menuItems"
          :key="item.value"
          :active="selectedMenu === item.value"
          :prepend-icon="item.icon"
          :title="item.title"
          rounded="lg"
          class="mb-1"
          @click="selectedMenu = item.value"
        />
      </v-list>

      <template #append>
        <div class="pa-4 text-caption text-grey-lighten-2">
          CHED Regional Office X
        </div>
      </template>
    </v-navigation-drawer>

    <v-app-bar color="white" elevation="1">
      <v-app-bar-nav-icon @click="drawer = !drawer" />

      <v-toolbar-title class="font-weight-bold">
        Property and Inventory Management
      </v-toolbar-title>

      <v-spacer />

      <v-btn
        v-if="selectedMenu === 'dashboard'"
        icon="mdi-refresh"
        variant="text"
        :loading="loading"
        title="Refresh dashboard"
        @click="loadDashboard"
      />
    </v-app-bar>

    <v-main class="bg-background">
      <v-container fluid class="pa-6">
        <!-- DASHBOARD -->
        <div v-if="selectedMenu === 'dashboard'">
          <div class="mb-6">
            <div class="text-h5 font-weight-bold">Dashboard</div>
            <div class="text-body-2 text-grey-darken-1">
              Welcome to CHEDRO10 Property and Inventory Management System.
            </div>
          </div>

          <v-alert
            v-if="errorMessage"
            type="error"
            variant="tonal"
            class="mb-4"
          >
            {{ errorMessage }}
          </v-alert>

          <v-row>
            <v-col
              v-for="card in dashboardCards"
              :key="card.title"
              cols="12"
              sm="6"
              md="3"
            >
              <v-card rounded="lg" elevation="1" class="pa-4">
                <v-icon :color="card.color" size="32">
                  {{ card.icon }}
                </v-icon>

                <div class="text-body-2 text-grey mt-3">
                  {{ card.title }}
                </div>

                <div class="text-h4 font-weight-bold">
                  {{ loading ? "..." : card.value }}
                </div>
              </v-card>
            </v-col>
          </v-row>

          <v-card class="mt-6 pa-5" rounded="lg" elevation="1">
            <!-- INVENTORY DISTRIBUTION -->
            <v-row class="mt-2">
              <!-- CATEGORY DISTRIBUTION -->
              <v-col cols="12" md="7">
                <v-card rounded="lg" elevation="1" class="pa-5 h-100">
                  <div class="text-h6 font-weight-bold mb-1">
                    Inventory by Category
                  </div>

                  <div class="text-caption text-grey mb-5">
                    Distribution of registered equipment across categories.
                  </div>

                  <div
                    v-if="categoryDistribution.length"
                    v-for="category in categoryDistribution"
                    :key="category.name"
                    class="mb-4"
                  >
                    <div class="d-flex justify-space-between mb-1">
                      <span class="text-body-2 font-weight-medium">
                        {{ category.name }}
                      </span>

                      <span class="text-body-2 font-weight-bold">
                        {{ category.count }}
                      </span>
                    </div>

                    <v-progress-linear
                      :model-value="
                        totalEquipment
                          ? (category.count / totalEquipment) * 100
                          : 0
                      "
                      color="primary"
                      height="9"
                      rounded
                    />
                  </div>

                  <div v-else class="text-center text-grey py-8">
                    No inventory records available.
                  </div>
                </v-card>
              </v-col>

              <!-- ACQUISITION DISTRIBUTION -->
              <v-col cols="12" md="5">
                <v-card rounded="lg" elevation="1" class="pa-5 h-100">
                  <div class="text-h6 font-weight-bold mb-1">
                    Acquisition Summary
                  </div>

                  <div class="text-caption text-grey mb-5">
                    Inventory based on acquisition type.
                  </div>

                  <div
                    v-for="acquisition in acquisitionDistribution"
                    :key="acquisition.name"
                    class="mb-5"
                  >
                    <div class="d-flex justify-space-between mb-1">
                      <span class="text-body-2 font-weight-medium">
                        {{ acquisition.name }}
                      </span>

                      <span class="text-body-2 font-weight-bold">
                        {{ acquisition.count }}
                      </span>
                    </div>

                    <v-progress-linear
                      :model-value="
                        totalEquipment
                          ? (acquisition.count / totalEquipment) * 100
                          : 0
                      "
                      :color="acquisition.color"
                      height="10"
                      rounded
                    />
                  </div>

                  <v-divider class="my-4" />

                  <div class="d-flex justify-space-between">
                    <span class="text-body-2 font-weight-medium">
                      Total Equipment
                    </span>

                    <span class="font-weight-bold">
                      {{ totalEquipment }}
                    </span>
                  </div>
                </v-card>
              </v-col>
            </v-row>

            <!-- RECENT ACTIVITIES -->
            <v-row class="mt-2">
              <!-- RECENT ACQUISITIONS -->
              <v-col cols="12" md="6">
                <v-card rounded="lg" elevation="1" class="pa-4 h-100">
                  <div class="d-flex align-center mb-1">
                    <v-icon color="primary" class="mr-2">
                      mdi-cart-check
                    </v-icon>

                    <div class="text-h6 font-weight-bold">
                      Recent Acquisitions
                    </div>
                  </div>

                  <div class="text-caption text-grey mb-3">
                    Latest recorded equipment acquisitions.
                  </div>

                  <v-divider />

                  <v-list
                    v-if="recentAcquisitions.length"
                    density="comfortable"
                    lines="two"
                  >
                    <v-list-item
                      v-for="acquisition in recentAcquisitions"
                      :key="acquisition.id"
                      :title="
                        acquisition.purchaseOrder ||
                        acquisition.activityName ||
                        'Acquisition'
                      "
                      :subtitle="`${acquisition.activityName || 'No activity name'} • ${acquisition.fundType || 'No fund type'}`"
                    >
                      <template #prepend>
                        <v-avatar color="primary" variant="tonal" size="40">
                          <v-icon>mdi-file-document-outline</v-icon>
                        </v-avatar>
                      </template>

                      <template #append>
                        <div class="text-right">
                          <div class="text-caption font-weight-medium">
                            {{ formatDashboardDate(acquisition.purchaseDate) }}
                          </div>
                          <div class="text-caption text-grey">
                            {{ acquisition.lines?.length || 0 }} line(s)
                          </div>
                        </div>
                      </template>
                    </v-list-item>
                  </v-list>

                  <div v-else class="text-center text-grey py-8">
                    No acquisition records available.
                  </div>

                  <v-divider />

                  <div class="text-caption text-grey mt-3">
                    Showing the 5 most recent acquisition records.
                  </div>
                </v-card>
              </v-col>

              <!-- RECENT ASSIGNMENTS -->
              <v-col cols="12" md="6">
                <v-card rounded="lg" elevation="1" class="pa-4 h-100">
                  <div class="d-flex align-center mb-1">
                    <v-icon color="info" class="mr-2">
                      mdi-clipboard-account
                    </v-icon>

                    <div class="text-h6 font-weight-bold">
                      Recent Assignments
                    </div>
                  </div>

                  <div class="text-caption text-grey mb-3">
                    Latest equipment assignment activities.
                  </div>

                  <v-divider />

                  <v-list
                    v-if="recentAssignments.length"
                    density="comfortable"
                    lines="two"
                  >
                    <v-list-item
                      v-for="assignment in recentAssignments"
                      :key="assignment.id"
                      :title="`${assignment.propertyNumber || 'No property number'} - ${assignment.itemName || 'Equipment'}`"
                      :subtitle="`Actual User: ${assignment.employeeName || 'Unknown'}`"
                    >
                      <template #prepend>
                        <v-avatar color="info" variant="tonal" size="40">
                          <v-icon>mdi-package-variant</v-icon>
                        </v-avatar>
                      </template>

                      <template #append>
                        <div class="text-right">
                          <div class="text-caption font-weight-medium">
                            {{ formatDashboardDate(assignment.dateAssigned) }}
                          </div>

                          <v-chip
                            size="x-small"
                            :color="
                              assignment.dateReturned ? 'grey' : 'success'
                            "
                            variant="tonal"
                          >
                            {{
                              assignment.dateReturned ? "Returned" : "Assigned"
                            }}
                          </v-chip>
                        </div>
                      </template>
                    </v-list-item>
                  </v-list>

                  <div v-else class="text-center text-grey py-8">
                    No assignment records available.
                  </div>

                  <v-divider />

                  <div class="text-caption text-grey mt-3">
                    Showing the 5 most recent assignment records.
                  </div>
                </v-card>
              </v-col>
            </v-row>

            <!-- MAINTENANCE OVERVIEW -->
            <v-card class="mt-4 pa-5" rounded="lg" elevation="1">
              <div class="d-flex align-center mb-1">
                <v-icon color="warning" class="mr-2"> mdi-tools </v-icon>

                <div class="text-h6 font-weight-bold">Maintenance Overview</div>
              </div>

              <div class="text-caption text-grey mb-4">
                Summary of equipment maintenance records and their current
                status.
              </div>

              <!-- MAINTENANCE STATUS CARDS -->
              <v-row>
                <v-col cols="12" sm="4">
                  <v-card
                    color="warning"
                    variant="tonal"
                    rounded="lg"
                    class="pa-4"
                  >
                    <div class="text-body-2">Pending</div>
                    <div class="text-h4 font-weight-bold">
                      {{ loading ? "..." : pendingMaintenance }}
                    </div>
                    <div class="text-caption">Awaiting maintenance action</div>
                  </v-card>
                </v-col>

                <v-col cols="12" sm="4">
                  <v-card
                    color="info"
                    variant="tonal"
                    rounded="lg"
                    class="pa-4"
                  >
                    <div class="text-body-2">In Progress</div>
                    <div class="text-h4 font-weight-bold">
                      {{ loading ? "..." : inProgressMaintenance }}
                    </div>
                    <div class="text-caption">Currently being worked on</div>
                  </v-card>
                </v-col>

                <v-col cols="12" sm="4">
                  <v-card
                    color="success"
                    variant="tonal"
                    rounded="lg"
                    class="pa-4"
                  >
                    <div class="text-body-2">Completed</div>
                    <div class="text-h4 font-weight-bold">
                      {{ loading ? "..." : completedMaintenance }}
                    </div>
                    <div class="text-caption">Maintenance completed</div>
                  </v-card>
                </v-col>
              </v-row>

              <!-- RECENT MAINTENANCE RECORDS -->
              <div class="d-flex align-center justify-space-between mt-5 mb-3">
                <div class="text-subtitle-1 font-weight-bold">
                  Recent Maintenance Records
                </div>

                <v-chip size="small" variant="tonal" color="primary">
                  Latest 5 records
                </v-chip>
              </div>

              <v-divider />

              <v-table v-if="recentMaintenance.length" density="comfortable">
                <thead>
                  <tr>
                    <th>Property Number</th>
                    <th>Equipment</th>
                    <th>Issue Description</th>
                    <th>Maintenance Date</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  <tr v-for="record in recentMaintenance" :key="record.id">
                    <td class="font-weight-medium">
                      {{ record.propertyNumber }}
                    </td>

                    <td>{{ record.itemName }}</td>

                    <td
                      style="
                        min-width: 180px;
                        max-width: 280px;
                        white-space: normal;
                      "
                    >
                      {{ record.issueDescription || "—" }}
                    </td>

                    <td>
                      {{ formatDashboardDate(record.maintenanceDate) }}
                    </td>

                    <td>
                      <v-chip
                        size="small"
                        :color="maintenanceStatusColor(record.status)"
                        variant="tonal"
                      >
                        {{ record.status?.replace("_", " ") }}
                      </v-chip>
                    </td>
                  </tr>
                </tbody>
              </v-table>

              <div v-else class="text-center text-grey py-8">
                No maintenance records available.
              </div>
            </v-card>

            <div class="d-flex align-center justify-space-between">
              <div class="text-h6 font-weight-bold">System Overview</div>
              <v-chip color="success" size="small" variant="tonal">
                Live database data
              </v-chip>
            </div>

            <div class="text-body-2 text-grey-darken-1 mt-2">
              Dashboard figures are retrieved from the CHEDRO10 inventory
              database through the Spring Boot backend.
            </div>
          </v-card>
        </div>

        <!-- INVENTORY -->
        <InventoryView v-else-if="selectedMenu === 'inventory'" />

        <!-- ACQUISITIONS -->
        <AcquisitionsView v-else-if="selectedMenu === 'acquisitions'" />

        <!-- EMPLOYEES -->
        <EmployeesView v-else-if="selectedMenu === 'employees'" />
        <!-- ACCOUNTABILITY -->
        <AccountabilityView v-else-if="selectedMenu === 'accountability'" />

        <!-- ASSIGNMENTS -->
        <AssignmentsView v-else-if="selectedMenu === 'assignments'" />

        <!-- INVENTORY SETTINGS VIEW -->
        <InventorySettingsView
          v-else-if="selectedMenu === 'inventory-settings'"
        />
        <!-- SUPPLIERS VIEW -->
        <SuppliersView v-else-if="selectedMenu === 'suppliers'" />

        <!-- OTHER MODULES - TO BE DEVELOPED -->
        <v-card v-else rounded="lg" elevation="1" class="pa-8 text-center">
          <v-icon size="48" color="primary">mdi-tools</v-icon>

          <div class="text-h5 font-weight-bold mt-3">
            {{ menuItems.find((item) => item.value === selectedMenu)?.title }}
          </div>

          <div class="text-body-2 text-grey mt-2">
            This module is scheduled for development.
          </div>
        </v-card>
      </v-container>
    </v-main>
  </v-app>
</template>
