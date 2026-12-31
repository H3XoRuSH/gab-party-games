import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import NoTouchingLipsView from '../views/NoTouchingLipsView.vue'
import TumpaknersView from '../views/TumpaknersView.vue'
import PinoyHenyoView from '../views/PinoyHenyoView.vue'
import SabayPoseView from '../views/SabayPoseView.vue'
import BawalSabihinView from '../views/BawalSabihinView.vue'
import {
  beginToGameTransition,
  beginToHomeTransition,
  resetNavigationDirection,
} from '../utils/transition'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
  }
}

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    component: HomeView,
    meta: { title: 'Gab Party Games' },
  },
  {
    path: '/no-touching-lips',
    name: 'no-touching-lips',
    component: NoTouchingLipsView,
    meta: { title: 'No Touching Lips' },
  },
  {
    path: '/tumpakners',
    name: 'tumpakners',
    component: TumpaknersView,
    meta: { title: 'Tumpakners' },
  },
  {
    path: '/pinoy-henyo',
    name: 'pinoy-henyo',
    component: PinoyHenyoView,
    meta: { title: 'Pinoy Henyo' },
  },
  {
    path: '/sabay-pose',
    name: 'sabay-pose',
    component: SabayPoseView,
    meta: { title: 'Sabay Pose' },
  },
  {
    path: '/bawal-sabihin',
    name: 'bawal-sabihin',
    component: BawalSabihinView,
    meta: { title: 'Bawal Sabihin' },
  },
  {
    path: '/blind-karaoke',
    name: 'blind-karaoke',
    component: () => import('../views/BlindKaraokeView.vue'),
    meta: { title: 'Blind Karaoke' },
  },
  {
    path: '/starts-with',
    name: 'starts-with',
    component: () => import('../views/StartsWithView.vue'),
    meta: { title: 'Starts With' },
  },
  { path: '/starts-with/index.html', redirect: '/starts-with' },
  { path: '/blind-karaoke/index.html', redirect: '/blind-karaoke' },
  // Clean redirects for any legacy links containing index.html
  { path: '/index.html', redirect: '/' },
  { path: '/no-touching-lips/index.html', redirect: '/no-touching-lips' },
  { path: '/tumpakners/index.html', redirect: '/tumpakners' },
  { path: '/pinoy-henyo/index.html', redirect: '/pinoy-henyo' },
  { path: '/sabay-pose/index.html', redirect: '/sabay-pose' },
  { path: '/bawal-sabihin/index.html', redirect: '/bawal-sabihin' },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})

router.beforeEach((to, from) => {
  if (from.matched.length === 0) {
    resetNavigationDirection()
    return true
  }

  if (to.path === from.path) {
    return true
  }

  if (from.name !== 'home' && to.name === 'home') {
    beginToHomeTransition(from.path)
    return true
  }

  beginToGameTransition()
  return true
})

router.afterEach((to) => {
  document.title = to.meta.title ?? 'Gab Party Games'
})

router.onError(() => {
  resetNavigationDirection()
})

export default router
