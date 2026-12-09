<script setup>
import { ref, computed, onMounted } from "vue";
import api from "../services/api";

const activeTab = ref("categories");

const categories = ref([]);
const itemTypes = ref([]);

const loading = ref(false);
const saving = ref(false);
const search = ref("");

const snackbar = ref(false);
const snackbarMessage = ref("");
const snackbarColor = ref("success");

const categoryDialog = ref(false);
const itemTypeDialog = ref(false);

const editingCategory = ref(false);
const editingItemType = ref(false);

const categoryForm = ref({
  id: null,
  categoryName: "",
  description: "",
});

const itemTypeForm = ref({
  id: null,
  categoryId: null,
  typeName: "",
  description: "",
});

function notify(message, color = "success") {
  snackbarMessage.value = message;
  snackbarColor.value = color;
  snackbar.value = true;
}

const filteredCategories = computed(() => {
  const term = search.value.trim().toLowerCase();

  if (!term) return categories.value;

  return categories.value.filter((category) =>
    [category.categoryName, category.description].some((value) =>
      (value || "").toLowerCase().includes(term),
    ),
  );
});

const filteredItemTypes = computed(() => {
  const term = search.value.trim().toLowerCase();

  if (!term) return itemTypes.value;

  return itemTypes.value.filter((item) =>
    [item.typeName, item.categoryName, item.description].some((value) =>
      (value || "").toLowerCase().includes(term),
    ),
  );
});

const activeItemTypes = computed(() =>
  itemTypes.value.filter((item) => item.isActive),
);

const inactiveItemTypes = computed(() =>
  itemTypes.value.filter((item) => !item.isActive),
);

async function loadData() {
  loading.value = true;

  try {
    const [categoryResponse, itemTypeResponse] = await Promise.all([
      api.get("/categories"),
      api.get("/item-types"),
    ]);

    categories.value = categoryResponse.data;
    itemTypes.value = itemTypeResponse.data;
  } catch (error) {
    console.error("Inventory settings loading error:", error);
    notify("Unable to load inventory settings.", "error");
  } finally {
    loading.value = false;
  }
}

function resetCategoryForm() {
  categoryForm.value = {
    id: null,
    categoryName: "",
    description: "",
  };
}

function openAddCategory() {
  editingCategory.value = false;
  resetCategoryForm();
  categoryDialog.value = true;
}

function openEditCategory(category) {
  editingCategory.value = true;
  categoryForm.value = { ...category };
  categoryDialog.value = true;
}

async function saveCategory() {
  if (!categoryForm.value.categoryName.trim()) {
    notify("Please enter a category name.", "error");
    return;
  }

  saving.value = true;

  const payload = {
    categoryName: categoryForm.value.categoryName.trim(),
    description: categoryForm.value.description,
  };

  try {
    if (editingCategory.value) {
      await api.put(`/categories/${categoryForm.value.id}`, payload);
      notify("Category updated successfully.");
    } else {
      await api.post("/categories", payload);
      notify("Category added successfully.");
    }

    categoryDialog.value = false;
    await loadData();
  } catch (error) {
    console.error("Category save error:", error);
    notify(
      error.response?.data?.detail ||
        error.response?.data?.message ||
        "Unable to save category.",
      "error",
    );
  } finally {
    saving.value = false;
  }
}

function resetItemTypeForm() {
  itemTypeForm.value = {
    id: null,
    categoryId: null,
    typeName: "",
    description: "",
  };
}

function openAddItemType() {
  editingItemType.value = false;
  resetItemTypeForm();
  itemTypeDialog.value = true;
}

function openEditItemType(item) {
  editingItemType.value = true;

  itemTypeForm.value = {
    id: item.id,
    categoryId: item.categoryId,
    typeName: item.typeName,
    description: item.description || "",
  };

  itemTypeDialog.value = true;
}

async function saveItemType() {
  if (!itemTypeForm.value.categoryId) {
    notify("Please select a category.", "error");
    return;
  }

  if (!itemTypeForm.value.typeName.trim()) {
    notify("Please enter an item type name.", "error");
    return;
  }

  saving.value = true;

  const payload = {
    categoryId: itemTypeForm.value.categoryId,
    typeName: itemTypeForm.value.typeName.trim(),
    description: itemTypeForm.value.description,
  };

  try {
    if (editingItemType.value) {
      await api.put(`/item-types/${itemTypeForm.value.id}`, payload);
      notify("Item Type updated successfully.");
    } else {
      await api.post("/item-types", payload);
      notify("Item Type added successfully.");
    }

    itemTypeDialog.value = false;
    await loadData();
  } catch (error) {
    console.error("Item Type save error:", error);
    notify(
      error.response?.data?.detail ||
        error.response?.data?.message ||
        "Unable to save Item Type.",
      "error",
    );
  } finally {
    saving.value = false;
  }
}

async function toggleItemTypeStatus(item) {
  const newStatus = !item.isActive;

  try {
    await api.patch(`/item-types/${item.id}/status`, {
      isActive: newStatus,
    });

    notify(
      newStatus
        ? "Item Type activated successfully."
        : "Item Type deactivated successfully.",
    );

    await loadData();
  } catch (error) {
    console.error("Item Type status error:", error);
    notify("Unable to update Item Type status.", "error");
  }
}

function clearSearch() {
  search.value = "";
}

onMounted(loadData);
</script>

<template>
  <div>
    <div class="d-flex flex-wrap align-center justify-space-between mb-6 ga-3">
      <div>
        <div class="text-h5 font-weight-bold">Inventory Settings</div>
        <div class="text-body-2 text-medium-emphasis">
          Manage asset categories and equipment classifications.
        </div>
      </div>

      <v-btn
        color="primary"
        variant="tonal"
        prepend-icon="mdi-refresh"
        :loading="loading"
        @click="loadData"
      >
        Refresh
      </v-btn>
    </div>

    <v-row class="mb-3">
      <v-col cols="12" sm="6">
        <v-card rounded="lg" elevation="1" class="pa-4">
          <div class="d-flex align-center justify-space-between">
            <div>
              <div class="text-body-2 text-medium-emphasis">Categories</div>
              <div class="text-h4 font-weight-bold">
                {{ categories.length }}
              </div>
            </div>
            <v-icon color="primary" size="36">mdi-folder</v-icon>
          </div>
        </v-card>
      </v-col>

      <v-col cols="12" sm="6">
        <v-card rounded="lg" elevation="1" class="pa-4">
          <div class="d-flex align-center justify-space-between">
            <div>
              <div class="text-body-2 text-medium-emphasis">
                Active Item Types
              </div>
              <div class="text-h4 font-weight-bold">
                {{ activeItemTypes.length }}
              </div>
            </div>
            <v-icon color="success" size="36">mdi-shape</v-icon>
          </div>
        </v-card>
      </v-col>
    </v-row>

    <v-card rounded="lg" elevation="1">
      <v-tabs v-model="activeTab" color="primary">
        <v-tab value="categories" prepend-icon="mdi-folder"> Categories </v-tab>
        <v-tab value="item-types" prepend-icon="mdi-shape"> Item Types </v-tab>
      </v-tabs>

      <v-divider />

      <v-card-text>
        <div
          class="d-flex flex-wrap align-center justify-space-between ga-3 mb-4"
        >
          <v-text-field
            v-model="search"
            prepend-inner-icon="mdi-magnify"
            label="Search..."
            placeholder="Search records"
            variant="outlined"
            density="comfortable"
            hide-details
            clearable
            max-width="380"
          />

          <v-btn
            v-if="activeTab === 'categories'"
            color="primary"
            prepend-icon="mdi-plus"
            @click="openAddCategory"
          >
            Add Category
          </v-btn>

          <v-btn
            v-else
            color="primary"
            prepend-icon="mdi-plus"
            @click="openAddItemType"
          >
            Add Item Type
          </v-btn>
        </div>

        <v-window v-model="activeTab">
          <!-- CATEGORIES -->
          <v-window-item value="categories">
            <v-data-table
              :headers="[
                { title: 'Category Name', key: 'categoryName' },
                { title: 'Description', key: 'description' },
                {
                  title: 'Actions',
                  key: 'actions',
                  sortable: false,
                  align: 'end',
                },
              ]"
              :items="filteredCategories"
              :loading="loading"
              item-value="id"
              no-data-text="No categories found."
            >
              <template #item.categoryName="{ item }">
                <span class="font-weight-medium">
                  {{ item.categoryName }}
                </span>
              </template>

              <template #item.description="{ item }">
                {{ item.description || "—" }}
              </template>

              <template #item.actions="{ item }">
                <v-btn
                  icon="mdi-pencil"
                  variant="text"
                  color="primary"
                  @click="openEditCategory(item)"
                />
              </template>
            </v-data-table>
          </v-window-item>

          <!-- ITEM TYPES -->
          <v-window-item value="item-types">
            <div class="d-flex flex-wrap ga-2 mb-3">
              <v-chip color="success" variant="tonal">
                Active: {{ activeItemTypes.length }}
              </v-chip>
              <v-chip color="secondary" variant="tonal">
                Inactive: {{ inactiveItemTypes.length }}
              </v-chip>
            </div>

            <v-data-table
              :headers="[
                { title: 'Item Type', key: 'typeName' },
                { title: 'Category', key: 'categoryName' },
                { title: 'Description', key: 'description' },
                { title: 'Status', key: 'isActive' },
                {
                  title: 'Actions',
                  key: 'actions',
                  sortable: false,
                  align: 'end',
                },
              ]"
              :items="filteredItemTypes"
              :loading="loading"
              item-value="id"
              no-data-text="No item types found."
            >
              <template #item.typeName="{ item }">
                {{ item.typeName }}
              </template>

              <template #item.categoryName="{ item }">
                {{ item.categoryName }}
              </template>

              <template #item.description="{ item }">
                {{ item.description || "—" }}
              </template>

              <template #item.isActive="{ item }">
                {{ item.isActive ? "Active" : "Inactive" }}
              </template>

              <template #item.actions="{ item }">
                <v-tooltip text="Edit Item Type">
                  <template #activator="{ props }">
                    <v-btn
                      v-bind="props"
                      icon="mdi-pencil"
                      size="small"
                      variant="text"
                      color="primary"
                      @click="openEditItemType(item)"
                    />
                  </template>
                </v-tooltip>

                <v-tooltip :text="item.isActive ? 'Deactivate' : 'Activate'">
                  <template #activator="{ props }">
                    <v-btn
                      v-bind="props"
                      :icon="
                        item.isActive
                          ? 'mdi-toggle-switch'
                          : 'mdi-toggle-switch-off'
                      "
                      size="small"
                      variant="text"
                      :color="item.isActive ? 'success' : 'secondary'"
                      @click="toggleItemTypeStatus(item)"
                    />
                  </template>
                </v-tooltip>
              </template>
            </v-data-table>
          </v-window-item>
        </v-window>
      </v-card-text>
    </v-card>

    <!-- CATEGORY DIALOG -->
    <v-dialog v-model="categoryDialog" max-width="550">
      <v-card rounded="lg">
        <v-card-title class="pa-5">
          {{ editingCategory ? "Edit Category" : "Add Category" }}
        </v-card-title>

        <v-card-text>
          <v-text-field
            v-model="categoryForm.categoryName"
            label="Category Name *"
            variant="outlined"
            autofocus
          />

          <v-textarea
            v-model="categoryForm.description"
            label="Description"
            variant="outlined"
            rows="3"
          />
        </v-card-text>

        <v-card-actions class="pa-4">
          <v-spacer />
          <v-btn variant="text" @click="categoryDialog = false"> Cancel </v-btn>
          <v-btn color="primary" :loading="saving" @click="saveCategory">
            Save
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- ITEM TYPE DIALOG -->
    <v-dialog v-model="itemTypeDialog" max-width="550">
      <v-card rounded="lg">
        <v-card-title class="pa-5">
          {{ editingItemType ? "Edit Item Type" : "Add Item Type" }}
        </v-card-title>

        <v-card-text>
          <v-select
            v-model="itemTypeForm.categoryId"
            :items="categories"
            item-title="categoryName"
            item-value="id"
            label="Asset Category *"
            variant="outlined"
          />

          <v-text-field
            v-model="itemTypeForm.typeName"
            label="Item Type Name *"
            variant="outlined"
          />

          <v-textarea
            v-model="itemTypeForm.description"
            label="Description"
            variant="outlined"
            rows="3"
          />

          <v-alert
            v-if="editingItemType"
            type="info"
            variant="tonal"
            density="compact"
          >
            Editing an Item Type will not change its existing ID or property
            number sequence.
          </v-alert>
        </v-card-text>

        <v-card-actions class="pa-4">
          <v-spacer />
          <v-btn variant="text" @click="itemTypeDialog = false"> Cancel </v-btn>
          <v-btn color="primary" :loading="saving" @click="saveItemType">
            Save
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-snackbar
      v-model="snackbar"
      :color="snackbarColor"
      :timeout="4000"
      location="top right"
    >
      {{ snackbarMessage }}
      <template #actions>
        <v-btn variant="text" @click="snackbar = false"> Close </v-btn>
      </template>
    </v-snackbar>
  </div>
</template>
