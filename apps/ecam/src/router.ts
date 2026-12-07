/// <reference path="../file-routes.d.ts" />

import { hasPermissions, preloadSequences, type PageEntry } from '@learning/core'
import { createRouter, intentPreload, type RouteDefinition } from '@solidjs/router'
import { fileRoutes } from '@solidjs/router/fs'
import { pageRoutes } from 'virtual:file-routes'
import pages from './pages.json'

/** A page's title, release date and exercises, as `pages.test.tsx` lists them. */
export const pageEntry = (pathname: string): PageEntry | undefined =>
  (pages as Record<string, PageEntry>)[
    pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  ]

/**
 * Loads the answers to a page's exercises with its route, from the list `pages.test.tsx` makes of them.
 * Only leaves preload them: the router skips the preload of a level that stays mounted with the same params,
 * such as a course's layout when a link leads to another of its pages.
 */
function withExercises<T extends readonly RouteDefinition[]>(routes: T): T {
  return routes.map((route): RouteDefinition => {
    if (route.children) {
      const children = Array.isArray(route.children) ? route.children : [route.children]
      return { ...route, children: withExercises(children as RouteDefinition[]) }
    }
    return {
      ...route,
      preload(args: Parameters<NonNullable<RouteDefinition['preload']>>[0]) {
        const page = pageEntry(args.location.pathname)
        if (page) {
          if (page.release) void hasPermissions(['draft:read'])
          preloadSequences(
            args.location.pathname,
            page.sequences.map((sequence) => sequence.id),
          )
        }
        return route.preload?.(args) as unknown
      },
    }
  }) as unknown as T
}

export const Router = createRouter({
  routes: withExercises(fileRoutes(pageRoutes)),
  preloadLinks: intentPreload(),
})

export const { paths } = Router
