/**
 * SVAMS — LifecycleStepper (docs/FEATv3.md §7.9)
 * Shows where a record stands in its lifecycle. Steps before `current` are
 * done, `current` is highlighted, and a step can be marked as stopped
 * (e.g. rolled back or rejected). Horizontal on wide screens, vertical on phones.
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

  return (
    <nav aria-label={ariaLabel} className={className}>
      <ol className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-0">
        {steps.map((step, i) => {
          const state = stateOf(i)
          const last = i === steps.length - 1
          return (
            <li
              key={step.key}
              className="relative flex items-start gap-3 sm:flex-1 sm:flex-col sm:items-center sm:gap-1 sm:text-center"
              aria-current={state === "current" ? "step" : undefined}
            >
              {!last && (
                <span
                  aria-hidden="true"
                  className={`absolute left-3.5 top-7 h-[calc(100%-0.5rem)] w-0.5 sm:left-1/2 sm:top-3.5 sm:h-0.5 sm:w-full ${
                    i < currentIdx ? "bg-police-green" : "bg-police-border"
                  }`}
                />
              )}
              <span
                className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold ${DOT[state]}`}
              >
                {state === "done" ? "✓" : state === "stopped" ? "!" : i + 1}
              </span>
              <span className="min-w-0 sm:px-1">
                <span className={`block text-sm ${LABEL[state]}`}>
                  {step.label}
                  <span className="sr-only"> ({STATE_TEXT[state]})</span>
                </span>
                {step.detail && (
                  <span className="block text-xs text-police-muted">
                    {step.detail}
                  </span>
                )}
              </span>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
