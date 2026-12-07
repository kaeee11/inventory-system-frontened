
<script setup>
import { ref, computed, onMounted } from 'vue'
import api from '../services/api'

const items = ref([])
const categories = ref([])
const itemTypes = ref([])

const loading = ref(false)
const errorMessage = ref('')

const search = ref('')
const categoryId = ref(null)
const itemTypeId = ref(null)
const status = ref(null)
const acquisitionType = ref(null)

const detailsDialog = ref(false)
const selectedItem = ref(null)

const statusOptions = [
  'ACTIVE',
  'UNDER_REPAIR',
  'RETIRED',
  'LOST',
  'DISPOSED',
]

const acquisitionOptions = [
  { title: 'New Acquisition', value: 'NEW' },
  { title: 'Existing Equipment', value: 'EXISTING' },
]

const headers = [
  { title: 'Property Number', key: 'propertyNumber' },
  { title: 'Item Name', key: 'itemName' },
  { title: 'Category', key: 'categoryName' },
  { title: 'Item Type', key: 'itemTypeName' },
  { title: 'Amount', key: 'amount', align: 'end' },
  { title: 'Status', key: 'status' },
  { title: 'Actions', key: 'actions', sortable: false },
]

const filteredItemTypes = computed(() => {
  if (!categoryId.value) return itemTypes.value

  return itemTypes.value.filter(
    type => type.categoryId === categoryId.value
  )
})

async function loadItems() {
  loading.value = true
  errorMessage.value = ''

  try {
    const params = {}

    if (search.value.trim()) params.search = search.value.trim()
    if (categoryId.value) params.categoryId = categoryId.value
    if (itemTypeId.value) params.itemTypeId = itemTypeId.value
    if (status.value) params.status = status.value
    if (acquisitionType.value) {
      params.acquisitionType = acquisitionType.value
    }

    const response = await api.get('/items/filter', { params })
    items.value = response.data
  } catch (error) {
    console.error('Unable to load inventory:', error)
    errorMessage.value =
      'Unable to load inventory records. Please check the backend.'
  } finally {
    loading.value = false
  }
}

async function loadOptions() {
  try {
    const [categoryResponse, itemTypeResponse] = await Promise.all([
      api.get('/categories'),
      api.get('/item-types'),
    ])

    categories.value = categoryResponse.data
    itemTypes.value = itemTypeResponse.data
  } catch (error) {
    console.error('Unable to load category and item type options:', error)
    errorMessage.value =
      'Unable to load category or item type options.'
  }
}

function resetFilters() {
  search.value = ''
  categoryId.value = null
  itemTypeId.value = null
  status.value = null
  acquisitionType.value = null
  loadItems()
}

function viewItem(item) {
  selectedItem.value = item
  detailsDialog.value = true
}

function formatAmount(amount) {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
  }).format(amount ?? 0)
}

function formatDate(date) {
  if (!date) return '—'

  return new Date(`${date}T00:00:00`).toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

function statusColor(value) {
  const colors = {
    ACTIVE: 'success',
    UNDER_REPAIR: 'warning',
    RETIRED: 'secondary',
    LOST: 'error',
    DISPOSED: 'grey',
  }

  return colors[value] || 'secondary'
}

onMounted(async () => {
  await loadOptions()
  await loadItems()
})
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

          <v-col cols="12" md="4" class="d-flex ga-2">
            <v-btn
              color="primary"
              prepend-icon="mdi-magnify"
              block
              @click="loadItems"
            >
              Apply Filters
            </v-btn>

            <v-btn
              variant="outlined"
              icon="mdi-filter-remove"
              title="Clear filters"
              @click="resetFilters"
            />
          </v-col>
        </v-row>
      </v-card-text>
    </v-card>

    <v-alert
      v-if="errorMessage"
      type="error"
      variant="tonal"
      class="mb-4"
    >
      {{ errorMessage }}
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
              <div>{{ selectedItem.serialNumber || '—' }}</div>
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
              <div>{{ selectedItem.description || '—' }}</div>
            </v-col>

            <v-col cols="12" sm="6">
              <div class="text-caption text-grey">Supplier</div>
              <div>{{ selectedItem.supplierName || '—' }}</div>
            </v-col>

            <v-col cols="12" sm="6">
              <div class="text-caption text-grey">Purchase Reference</div>
              <div>{{ selectedItem.purchaseReference || '—' }}</div>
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
              <div class="text-caption text-grey">
                Accountable Employee
              </div>
              <div class="font-weight-medium">
                {{ selectedItem.accountableEmployeeName || 'Not assigned' }}
              </div>
            </v-col>

            <v-col cols="12" sm="6">
              <div class="text-caption text-grey">
                Accountable Employee ID
              </div>
              <div>
                {{ selectedItem.accountableEmployeeId ?? '—' }}
              </div>
            </v-col>
          </v-row>

          <v-alert type="info" variant="tonal" density="comfortable" class="mt-4">
            The actual user is recorded separately in the Assignments module.
          </v-alert>

          <v-divider class="my-4" />

          <div class="text-caption text-grey">Remarks</div>
          <div>{{ selectedItem.remarks || '—' }}</div>
        </v-card-text>

        <v-card-actions class="pa-4">
          <v-spacer />
          <v-btn color="primary" @click="detailsDialog = false">
            Close
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>
