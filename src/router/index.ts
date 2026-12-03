import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'landing',
      component: () => import('@/views/LandingView.vue'),
      meta: { public: true },
    },
    {
      path: '/acceso',
      component: () => import('@/layouts/GuestShell.vue'),
      meta: { guest: true },
      children: [
        {
          path: '',
          name: 'welcome',
          component: () => import('@/views/WelcomeView.vue'),
        },
      ],
    },
    {
      path: '/login',
      component: () => import('@/layouts/GuestShell.vue'),
      meta: { guest: true },
      children: [
        {
          path: '',
          name: 'login',
          component: () => import('@/views/LoginView.vue'),
        },
      ],
    },
    {
      path: '/registro',
      component: () => import('@/layouts/GuestShell.vue'),
      meta: { guest: true },
      children: [
        {
          path: '',
          name: 'registro',
          component: () => import('@/views/RegisterView.vue'),
        },
      ],
    },
    {
      path: '/recuperar-contrasena',
      component: () => import('@/layouts/GuestShell.vue'),
      meta: { guest: true },
      children: [
        {
          path: '',
          name: 'recuperar-contrasena',
          component: () => import('@/views/ForgotPasswordView.vue'),
        },
      ],
    },
    {
      path: '/restablecer-contrasena',
      name: 'restablecer-contrasena',
      component: () => import('@/views/ResetPasswordView.vue'),
      meta: { public: true },
    },
    {
      path: '/terminos-y-condiciones',
      name: 'terminos',
      component: () => import('@/views/LegalView.vue'),
      meta: { public: true, legal: 'terminos' },
    },
    {
      path: '/juego-responsable',
      name: 'juego-responsable',
      component: () => import('@/views/LegalView.vue'),
      meta: { public: true, legal: 'juego' },
    },
    {
      path: '/app',
      component: () => import('@/layouts/AppShell.vue'),
      meta: { requiresAuth: true },
      children: [
        {
          path: '',
          name: 'usuario-home',
          component: () => import('@/views/UsuarioHomeView.vue'),
          meta: { mode: 'usuario' },
        },
        {
          path: 'usuario',
          name: 'usuario',
          component: () => import('@/views/UsuarioView.vue'),
          meta: { mode: 'usuario' },
        },
        {
          path: 'usuario/cobrar',
          name: 'usuario-cobrar',
          component: () => import('@/views/UsuarioCobrarView.vue'),
          meta: { mode: 'usuario' },
        },
        {
          path: 'usuario/historial',
          name: 'usuario-historial',
          component: () => import('@/views/UsuarioHistorialView.vue'),
          meta: { mode: 'usuario' },
        },
        {
          path: 'usuario/notificaciones',
          name: 'usuario-notificaciones',
          component: () => import('@/views/UsuarioNotificacionesView.vue'),
          meta: { mode: 'usuario' },
        },
        {
          path: 'usuario/perfil',
          name: 'usuario-perfil',
          component: () => import('@/views/UsuarioPerfilView.vue'),
          meta: { mode: 'usuario' },
        },
        {
          path: 'usuario/digitalizar',
          name: 'usuario-digitalizar',
          component: () => import('@/views/UsuarioDigitalizarView.vue'),
          meta: { mode: 'usuario' },
        },
        {
          path: 'usuario/sorteos',
          name: 'usuario-sorteos',
          component: () => import('@/views/UsuarioSorteosView.vue'),
          meta: { mode: 'usuario' },
        },
        {
          path: 'usuario/faq',
          name: 'usuario-faq',
          component: () => import('@/views/UsuarioFaqView.vue'),
          meta: { mode: 'usuario' },
        },
        {
          path: 'usuario/juego-responsable',
          name: 'usuario-juego-responsable',
          component: () => import('@/views/UsuarioJuegoResponsableView.vue'),
          meta: { mode: 'usuario' },
        },
        {
          path: 'usuario/condiciones',
          name: 'usuario-condiciones',
          component: () => import('@/views/UsuarioCondicionesView.vue'),
          meta: { mode: 'usuario' },
        },
      ],
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
  scrollBehavior(to) {
    if (to.hash) return { el: to.hash, behavior: 'smooth' }
    return { top: 0 }
  },
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  if (to.meta.guest && auth.isAuthenticated) {
    return { name: 'usuario-home' }
  }

  if (auth.isAuthenticated && !auth.user) {
    try {
      await auth.refresh()
    } catch {
      auth.logout()
      return { name: 'login' }
    }
  }

  if (auth.isAuthenticated) {
    auth.setMode('usuario')
  }

  return true
})

export default router
