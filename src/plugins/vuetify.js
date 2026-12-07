
import 'vuetify/styles'
import '@mdi/font/css/materialdesignicons.css'

import { createVuetify } from 'vuetify'

export default createVuetify({
  theme: {
    defaultTheme: 'chedroTheme',
    themes: {
      chedroTheme: {
        dark: false,
        colors: {
          primary: '#163B65',
          secondary: '#64748B',
          background: '#F5F7FA',
          surface: '#FFFFFF',
          success: '#15803D',
          warning: '#D97706',
          error: '#DC2626',
          info: '#2563EB',
        },
      },
    },
  },
})
