import {
  Building2,
  Check,
  ChevronDown,
  LoaderCircle,
  Network,
  Search,
} from 'lucide-react'
import { createPortal } from 'react-dom'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'
import type {
  ActiveOrganizationContext,
} from '@/modules/auth/store/useAuthStore'
import {
  useOrganizationContextsQuery,
  useSwitchOrganizationContextMutation,
} from '@/modules/organization/hooks/useOrganization'
import type {
  OrganizationContexts,
  SwitchOrganizationContext,
} from '@/modules/organization/api/organization.api'

interface SwitchOption {
  key: string
  label: string
  typeLabel: 'Group' | 'Company'
  target: SwitchOrganizationContext
  active: boolean
  nested?: boolean
}

function isActive(
  current: ActiveOrganizationContext | null,
  target: SwitchOrganizationContext,
) {
  if (!current || current.type !== target.type) return false
  return target.type === 'group'
    ? current.type === 'group' && current.groupId === target.groupId
    : current.type === 'company' && current.companyId === target.companyId
}

function getOptions(data: OrganizationContexts | undefined, search: string) {
  const query = search.trim().toLocaleLowerCase()
  const groups = (data?.groups ?? [])
    .map((group) => ({
      ...group,
      visible: !query || group.name.toLocaleLowerCase().includes(query),
      companies: group.companies.filter(
        (company) =>
          !query ||
          group.name.toLocaleLowerCase().includes(query) ||
          company.name.toLocaleLowerCase().includes(query) ||
          company.code.toLocaleLowerCase().includes(query),
      ),
    }))
    .filter((group) => group.visible || group.companies.length > 0)
  const standaloneCompanies = (data?.standaloneCompanies ?? []).filter(
    (company) =>
      !query ||
      company.name.toLocaleLowerCase().includes(query) ||
      company.code.toLocaleLowerCase().includes(query),
  )
  const options: SwitchOption[] = []
  for (const group of groups) {
    options.push({
      key: `group:${group.id}`,
      label: group.name,
      typeLabel: 'Group',
      target: { type: 'group', groupId: group.id },
      active: isActive(data?.activeContext ?? null, {
        type: 'group',
        groupId: group.id,
      }),
    })
    for (const company of group.companies) {
      options.push({
        key: `company:${company.id}`,
        label: company.name,
        typeLabel: 'Company',
        target: {
          type: 'company',
          groupId: group.id,
          companyId: company.id,
        },
        active: isActive(data?.activeContext ?? null, {
          type: 'company',
          groupId: group.id,
          companyId: company.id,
        }),
        nested: true,
      })
    }
  }
  for (const company of standaloneCompanies) {
    options.push({
      key: `company:${company.id}`,
      label: company.name,
      typeLabel: 'Company',
      target: {
        type: 'company',
        groupId: null,
        companyId: company.id,
      },
      active: isActive(data?.activeContext ?? null, {
        type: 'company',
        groupId: null,
        companyId: company.id,
      }),
    })
  }
  return { groups, standaloneCompanies, options }
}

export function OrganizationSwitcher() {
  const contexts = useOrganizationContextsQuery()
  const switchContext = useSwitchOrganizationContextMutation()
  const [open, setOpen] = useState(false)
  const [panelMounted, setPanelMounted] = useState(false)
  const [search, setSearch] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [panelStyle, setPanelStyle] = useState<CSSProperties>()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([])
  const closeTimerRef = useRef<number | null>(null)
  const data = contexts.data
  const current = data?.activeContext ?? null
  const groupedOptions = useMemo(
    () => getOptions(data, search),
    [data, search],
  )
  const options = groupedOptions.options
  const visibleCount = groupedOptions.options.length
  const needsSearch = (data?.groups.reduce(
    (total, group) => total + group.companies.length + 1,
    data?.standaloneCompanies.length ?? 0,
  ) ?? 0) > 10
  const currentType = current?.type === 'group' ? 'Group' : current ? 'Company' : ''

  const getPanelStyle = useCallback((): CSSProperties | undefined => {
    const trigger = triggerRef.current
    if (!trigger) return undefined

    const rect = trigger.getBoundingClientRect()
    if (window.matchMedia('(max-width: 639px)').matches) {
      return {
        left: 0,
        top: 64,
        width: window.innerWidth,
        height: Math.max(0, window.innerHeight - 64),
      }
    }

    const width = Math.min(448, window.innerWidth - 16)
    const maxHeight = Math.min(window.innerHeight * 0.72, 560)
    const preferredTop = rect.bottom + 8
    const top =
      preferredTop + maxHeight <= window.innerHeight - 8
        ? preferredTop
        : Math.max(8, rect.top - maxHeight - 8)
    return {
      left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
      top,
      width,
      maxHeight: Math.min(maxHeight, window.innerHeight - top - 8),
    }
  }, [])

  const openMenu = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
    const selectedIndex = options.findIndex((option) => option.active)
    const initialIndex = selectedIndex >= 0 ? selectedIndex : 0
    setPanelStyle(getPanelStyle())
    setActiveIndex(initialIndex)
    setPanelMounted(true)
    setOpen(true)
    window.requestAnimationFrame(() => optionRefs.current[initialIndex]?.focus())
  }

  const closeMenu = useCallback((restoreFocus = true) => {
    setOpen(false)
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current)
    closeTimerRef.current = window.setTimeout(() => {
      setPanelMounted(false)
      closeTimerRef.current = null
    }, 160)
    if (restoreFocus) triggerRef.current?.focus()
  }, [])

  const selectOption = (option: SwitchOption) => {
    if (switchContext.isPending) return
    switchContext.mutate(option.target, {
      onSuccess: () => closeMenu(),
    })
  }

  useEffect(() => {
    if (!open) return

    const closeOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (
        triggerRef.current?.contains(target) ||
        panelRef.current?.contains(target)
      ) return
      closeMenu(false)
    }
    const updatePanelPosition = () => setPanelStyle(getPanelStyle())
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    window.addEventListener('resize', updatePanelPosition)
    window.addEventListener('scroll', updatePanelPosition, true)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer)
      window.removeEventListener('resize', updatePanelPosition)
      window.removeEventListener('scroll', updatePanelPosition, true)
    }
  }, [closeMenu, getPanelStyle, open])

  useEffect(
    () => () => {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current)
    },
    [],
  )

  const handleListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (
      event.target instanceof HTMLInputElement &&
      event.key !== 'Escape'
    ) return
    if (!options.length) {
      if (event.key === 'Escape') {
        closeMenu()
      }
      return
    }
    let nextIndex = activeIndex
    if (event.key === 'ArrowDown') nextIndex = (activeIndex + 1) % options.length
    else if (event.key === 'ArrowUp') nextIndex = (activeIndex - 1 + options.length) % options.length
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = options.length - 1
    else if (event.key === 'Escape') {
      event.preventDefault()
      closeMenu()
      return
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      const focusedIndex = optionRefs.current.findIndex(
        (option) => option === document.activeElement,
      )
      const option = options[focusedIndex >= 0 ? focusedIndex : activeIndex]
      if (option) selectOption(option)
      return
    } else return
    event.preventDefault()
    setActiveIndex(nextIndex)
    optionRefs.current[nextIndex]?.focus()
  }

  const renderOption = (option: SwitchOption) => {
    const optionIndex = options.findIndex((candidate) => candidate.key === option.key)
    const Icon = option.typeLabel === 'Group' ? Network : Building2
    const switching =
      switchContext.isPending &&
      switchContext.variables?.type === option.target.type &&
      (option.target.type === 'group'
        ? switchContext.variables.type === 'group' &&
          switchContext.variables.groupId === option.target.groupId
        : switchContext.variables.type === 'company' &&
          switchContext.variables.companyId === option.target.companyId)
    return (
      <button
        key={option.key}
        ref={(element) => {
          optionRefs.current[optionIndex] = element
        }}
        type="button"
        role="option"
        aria-selected={option.active}
        aria-current={option.active ? 'true' : undefined}
        aria-label={`${option.label}, ${option.typeLabel}${option.active ? ', current organization' : ''}`}
        disabled={switchContext.isPending}
        onFocus={() => setActiveIndex(optionIndex)}
        onClick={() => selectOption(option)}
        className={`flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60 ${
          option.active
            ? 'bg-accent text-accent-foreground hover:bg-accent'
            : 'text-foreground'
        } ${option.nested ? 'pl-10' : ''}`}
      >
        <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate" title={option.label}>
          {option.label}
        </span>
        <span className="text-xs text-muted-foreground">{option.typeLabel}</span>
        {switching ? (
          <LoaderCircle aria-label="Switching" className="h-4 w-4 animate-spin motion-reduce:animate-none" />
        ) : option.active ? (
          <Check aria-label="Current organization" className="h-4 w-4" />
        ) : null}
      </button>
    )
  }

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Current organization${current ? `: ${current.name}, ${currentType}` : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={contexts.isLoading || contexts.isError || switchContext.isPending}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            openMenu()
          }
        }}
        onClick={() => (open ? closeMenu() : openMenu())}
        className="flex h-11 max-w-[min(56vw,22rem)] items-center gap-2 rounded-md border border-border bg-card px-3 text-left text-sm font-medium hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-70 sm:max-w-[22rem]"
      >
        {contexts.isLoading ? (
          <span aria-label="Loading organizations" className="h-4 w-32 animate-pulse rounded bg-muted motion-reduce:animate-none" />
        ) : (
          <>
            {current?.type === 'group' ? (
              <Network aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
            ) : (
              <Building2 aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
            )}
            <span className="max-w-[min(42vw,17rem)] truncate" title={current?.name ?? 'Select organization'}>
              {current?.name ?? 'Select organization'}
            </span>
            {currentType && (
              <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">
                {currentType}
              </span>
            )}
            <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0" />
          </>
        )}
      </button>

      {contexts.isError && (
        <div className="absolute left-0 top-full z-30 mt-2 w-72 rounded-md border border-destructive/40 bg-card p-3 text-sm shadow-none">
          <p role="alert" className="text-destructive">
            {contexts.error.message}
          </p>
          <button
            type="button"
            className="mt-2 min-h-11 text-sm font-semibold underline underline-offset-4"
            onClick={() => void contexts.refetch()}
          >
            Retry
          </button>
        </div>
      )}

      {panelMounted && createPortal(
        <div
          ref={panelRef}
          style={panelStyle}
          data-state={open ? 'open' : 'closed'}
          aria-hidden={!open}
          inert={!open}
          className="organization-switcher-panel fixed z-50 flex flex-col overflow-hidden rounded-t-xl border border-border bg-popover text-popover-foreground shadow-xl ring-1 ring-black/5 sm:rounded-xl"
          onKeyDown={handleListKeyDown}
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold">Switch organization</p>
              {current && (
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  Current: {current.name} · {currentType}
                </p>
              )}
            </div>
            <button
              type="button"
              className="min-h-11 min-w-11 rounded-md px-3 text-sm text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => closeMenu()}
            >
              Close
            </button>
          </div>
          {needsSearch && (
            <label className="flex min-h-11 items-center gap-2 border-b border-border px-4">
              <Search aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
              <span className="sr-only">Search organizations</span>
              <input
                type="search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value)
                  setActiveIndex(0)
                }}
                placeholder="Search organizations"
                className="min-w-0 flex-1 bg-transparent text-sm outline-none"
              />
            </label>
          )}
          {contexts.isLoading ? (
            <div aria-label="Loading organizations" className="space-y-2 p-4">
              <div className="h-10 animate-pulse rounded bg-muted motion-reduce:animate-none" />
              <div className="h-10 animate-pulse rounded bg-muted motion-reduce:animate-none" />
            </div>
          ) : !visibleCount ? (
            <p className="p-5 text-sm text-muted-foreground">No organizations available</p>
          ) : (
            <div
              role="listbox"
              aria-label="Available organizations"
              aria-busy={switchContext.isPending}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-2"
            >
              {groupedOptions.groups.map((group) => {
                const groupOption = options.find((option) => option.key === `group:${group.id}`)
                const companyOptions = options.filter(
                  (option) =>
                    option.target.type === 'company' &&
                    option.target.groupId === group.id,
                )
                return (
                  <section key={group.id} role="group" aria-label={`${group.name} organization group`}>
                    <h3 role="presentation" className="px-4 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {group.name}
                    </h3>
                    {groupOption && renderOption(groupOption)}
                    {companyOptions.map(renderOption)}
                  </section>
                )
              })}
              {groupedOptions.standaloneCompanies.length > 0 && (
                <section role="group" aria-label="Standalone companies">
                  <h3 role="presentation" className="px-4 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Standalone companies
                  </h3>
                  {options
                    .filter(
                      (option) =>
                        option.target.type === 'company' &&
                        option.target.groupId === null,
                    )
                    .map(renderOption)}
                </section>
              )}
            </div>
          )}
          {switchContext.isError && (
            <p role="alert" className="border-t border-border p-3 text-sm text-destructive">
              {switchContext.error.message}
            </p>
          )}
        </div>,
        document.body,
      )}
      <p aria-live="polite" className="sr-only">
        {switchContext.isPending
          ? `Switching to ${switchContext.variables?.type === 'group' ? 'group' : 'company'}`
          : switchContext.isSuccess
            ? `Switched to ${switchContext.data.name}`
            : ''}
      </p>
    </div>
  )
}
