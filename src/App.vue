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
    const [itemsResponse, assignmentsResponse] = await Promise.all([
      api.get("/items"),
      api.get("/assignments"),
    ]);

    items.value = itemsResponse.data;
    assignments.value = assignmentsResponse.data;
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
