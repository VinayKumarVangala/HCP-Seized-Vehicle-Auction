/**
 * SVAMS — LifecycleStepper (docs/FEATv3.md §7.9)
 * Shows where a record stands in its lifecycle. Steps before `current` are
 * done, `current` is highlighted, and a step can be marked as stopped
 * (e.g. rolled back or rejected). Always a horizontal strip of nodes; on phones
 * the labels are hidden and one line under the strip names the current step.
 */

export type LifecycleStepState = "done" | "current" | "upcoming" | "stopped"

export interface LifecycleStep {
  key: string

  label: string

  /** Short line under the label, e.g. a date or a count */

  detail?: string
}

export interface LifecycleStepperProps {
  steps: LifecycleStep[]

  /** Key of the step the record is at */

  current: string

  /** Marks the current step as stopped instead of in progress */

  stopped?: boolean

  /** Treat the current step as finished (record complete) */

  complete?: boolean

  className?: string

  ariaLabel?: string
}

const DOT: Record<LifecycleStepState, string> = {
  done: "bg-police-green border-police-green text-white",

  current:
    "bg-white border-police-green text-police-green ring-4 ring-police-green/15",

  upcoming: "bg-white border-police-border text-police-muted",

  stopped: "bg-police-danger border-police-danger text-white",
}

const LABEL: Record<LifecycleStepState, string> = {
  done: "text-police-text",

  current: "text-police-green font-semibold",

  upcoming: "text-police-muted",

  stopped: "text-police-danger font-semibold",
}

const STATE_TEXT: Record<LifecycleStepState, string> = {
  done: "completed",

  current: "current step",

  upcoming: "not started",

  stopped: "stopped",
}

export const LifecycleStepper = ({
  steps,

  current,

  stopped = false,

  complete = false,

  className,

  ariaLabel = "Progress",
}: LifecycleStepperProps) => {
  const currentIdx = Math.max(
    0,

    steps.findIndex((s) => s.key === current),
  )

  const stateOf = (i: number): LifecycleStepState => {
    if (i < currentIdx) return "done"

    if (i > currentIdx) return "upcoming"

    if (stopped) return "stopped"

    return complete ? "done" : "current"
  }

  const at = steps[currentIdx]

  const atState = stateOf(currentIdx)

  const summary =
    atState === "stopped"
      ? "Stopped at"
      : atState === "done"
        ? "Completed"
        : `Step ${currentIdx + 1} of ${steps.length}`

  return (
    <nav aria-label={ariaLabel} className={className}>
      <ol className="flex items-start">
        {steps.map((step, i) => {
          const state = stateOf(i)

          const last = i === steps.length - 1

          return (
            <li
              key={step.key}
              className="relative flex min-w-0 flex-1 flex-col items-center gap-1 text-center"
              aria-current={state === "current" ? "step" : undefined}
            >
              {!last && (
                <span
                  aria-hidden="true"
                  className={`absolute left-1/2 top-3.5 h-0.5 w-full ${
                    i < currentIdx ? "bg-police-green" : "bg-police-border"
                  }`}
                />
              )}
              <span
                className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold ${DOT[state]}`}
              >
                {state === "done" ? "✓" : state === "stopped" ? "!" : i + 1}
              </span>
              <span className="w-full min-w-0 px-1">
                <span
                  className={`hidden truncate text-xs sm:block md:text-sm ${LABEL[state]}`}
                  title={step.label}
                >
                  {step.label}
                </span>
                <span className="sr-only">
                  {step.label} ({STATE_TEXT[state]})
                </span>
                {step.detail && (
                  <span className="hidden truncate text-xs text-police-muted sm:block">
                    {step.detail}
                  </span>
                )}
              </span>
            </li>
          )
        })}
      </ol>
      {at && (
        <p className="mt-2 text-center text-xs sm:hidden" aria-hidden="true">
          <span className="text-police-muted">{summary} · </span>
          <span className={LABEL[atState]}>{at.label}</span>
          {at.detail && (
            <span className="text-police-muted"> · {at.detail}</span>
          )}
        </p>
      )}
    </nav>
  )
}
