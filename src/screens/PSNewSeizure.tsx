/**
 * SVAMS — New Seizure Entry (Step 1: Vehicle Details)
 * Multi-step form wizard redesign — Senior UX/UI Specialist
 *
 * Redesign directives applied:
 * - Clean form architecture: dual-column grids, crisp top-aligned labels, mandatory (*) indicators
 * - Sleek 6-step horizontal stepper with distinct completed / active / upcoming visual states
 * - Smart VAHAN utility action: primary button inline with Registration Number to auto-populate fields
 * - Sticky footer action bar: Cancel | Save Draft | Next -> with high visual contrast
 */

import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Card, Button, Input, Select } from '../shared/ui'
import {
  LayoutDashboard,
  ChevronRight,
  Save,
  X,
  Search,
  CheckCircle2,
} from 'lucide-react'

// -------------------------------------------------------------------
// Stepper configuration
// -------------------------------------------------------------------

const STEPS = [
  { id: 'vehicle', label: 'Vehicle Details' },
  { id: 'seizure', label: 'Seizure Details' },
  { id: 'owner', label: 'Owner & RTA' },
  { id: 'documents', label: 'Documents' },
  { id: 'valuation', label: 'Valuation' },
  { id: 'review', label: 'Review & Submit' },
] as const

type StepId = (typeof STEPS)[number]['id']

// -------------------------------------------------------------------
// Modern Stepper Component
// -------------------------------------------------------------------

interface StepperProps {
  steps: typeof STEPS
  activeStep: number
  completedSteps: StepId[]
}

const Stepper = ({ steps, activeStep, completedSteps }: StepperProps) => {
  const isCompleted = (id: StepId) => completedSteps.includes(id)
  const isActive = (id: StepId) => steps[activeStep].id === id

  return (
    <div className="w-full">
      <div className="relative flex items-center justify-between gap-4 mb-8">
        {/* Connecting line */}
        <div className="relative flex-1 h-px">
          <div
            className="absolute left-0 top-0 h-full bg-police-green"
            style={{
              width: `${Math.max(0, activeStep / (steps.length - 1)) * 100}%`,
            }}
          />
          {steps.map((_, i) => (
            <div
              key={i}
              className="absolute left-1/2 top-0 -translate-x-1/2 w-px h-full bg-slate-200"
              style={{ left: `${(i / (steps.length - 1)) * 100}%` }}
            />
          ))}
        </div>

        {/* Step nodes */}
        {steps.map((step, i) => {
          const done = isCompleted(step.id)
          const active = isActive(step.id)
          return (
            <div
              key={step.id}
              className="flex flex-col items-center gap-2 flex-shrink-0 w-full max-w-[120px]"
            >
              <div className="relative z-10">
                {done ? (
                  <div className="w-8 h-8 rounded-full bg-police-green border-2 border-police-green flex items-center justify-center shadow-sm shadow-police-green/20">
                    <CheckCircle2 size={14} strokeWidth={2.5} className="text-white" />
                  </div>
                ) : active ? (
                  <div className="w-8 h-8 rounded-full bg-police-green border-2 border-police-green flex items-center justify-center shadow-md shadow-police-green/30">
                    <span className="text-[11px] font-bold text-white leading-none">
                      {i + 1}
                    </span>
                  </div>
                ) : (
                  <div className="w-8 h-8 rounded-full bg-white border-2 border-slate-300 flex items-center justify-center hover:border-police-green transition-colors">
                    <span className="text-[11px] font-medium text-slate-400">
                      {i + 1}
                    </span>
                  </div>
                )}
              </div>
              <span
                className={`text-xs font-medium leading-tight text-center ${done || active ? 'text-slate-700' : 'text-slate-400'}`}
              >
                {step.label}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// -------------------------------------------------------------------
// Field helpers
// -------------------------------------------------------------------

const LABEL_CLASSES =
  'text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5 block'
const REQUIRED = <span className="text-police-green ml-0.5">*</span>

// -------------------------------------------------------------------
// Main Screen
// -------------------------------------------------------------------

export const PSNewSeizure = () => {
  const navigate = useNavigate()
  const [activeStep, setActiveStep] = useState(0)
  const [completedSteps, setCompletedSteps] = useState<StepId[]>([])
  const [form, setForm] = useState<Record<string, string>>({})
  const [savingDraft, setSavingDraft] = useState(false)

  const currentStep = STEPS[activeStep]

  const isLastStep = activeStep === STEPS.length - 1
  const canGoNext = activeStep < STEPS.length - 1

  const nextStep = () => {
    if (canGoNext) {
      setCompletedSteps((prev) => {
        if (!prev.includes(currentStep.id)) {
          return [...prev, currentStep.id]
        }
        return prev
      })
      setActiveStep((s) => Math.min(s + 1, STEPS.length - 1))
    }
  }

  const handleSaveDraft = async () => {
    setSavingDraft(true)
    // Draft persistence would go here
    setTimeout(() => {
      setSavingDraft(false)
      // eslint-disable-next-line no-console
      console.log('Draft saved:', form)
    }, 800)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    // Final submission logic
    navigate('/ps-dashboard')
  }

  const handleVahanFetch = () => {
    // Auto-populate from VAHAN API
    // eslint-disable-next-line no-console
    console.log('Fetching from VAHAN for:', form.registrationNumber)
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Breadcrumb */}
      <nav className="mx-auto max-w-5xl px-6 py-3">
        <ol className="flex items-center gap-2 text-xs text-slate-400">
          <Link to="/" className="hover:text-slate-600 transition-colors">
            Home
          </Link>
          <ChevronRight size={14} strokeWidth={2} />
          <Link to="/ps-vehicle-list" className="hover:text-slate-600 transition-colors">
            My Vehicles
          </Link>
          <ChevronRight size={14} strokeWidth={2} />
          <span className="text-slate-600 font-medium">New Seizure</span>
        </ol>
      </nav>

      {/* Page Header */}
      <header className="mx-auto max-w-5xl px-6 py-4 border-b border-slate-200 bg-white">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">New Seizure Entry</h1>
            <p className="text-sm text-slate-500">
              Register a newly seized vehicle
            </p>
          </div>
          <a
            href="/ps-vehicle-list"
            onClick={(e) => {
              e.preventDefault()
              navigate('/ps-vehicle-list')
            }}
            className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            <X size={16} strokeWidth={2} />
            Back to List
          </a>
        </div>
      </header>

      {/* Stepper */}
      <div className="mx-auto max-w-5xl px-6">
        <Stepper
          steps={STEPS}
          activeStep={activeStep}
          completedSteps={completedSteps}
        />
      </div>

      {/* Form Container */}
      <main className="mx-auto max-w-5xl px-6 pb-24">
        <Card className="overflow-hidden">
          <div className="p-6">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* ===== STEP 1: VEHICLE DETAILS ===== */}
              {currentStep.id === 'vehicle' && (
                <>
                  <h2 className="text-sm font-bold text-slate-900 mb-6 flex items-center gap-2">
                    <LayoutDashboard size={16} strokeWidth={2} className="text-police-green" />
                    Step 1 of 6 — Vehicle Details
                  </h2>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* Registration Number + VAHAN smart action */}
                    <div className="flex flex-col gap-2">
                      <label className={`${LABEL_CLASSES}`}>
                        Registration Number{REQUIRED}
                      </label>
                      <div className="relative">
                        <Input
                          id="registrationNumber"
                          placeholder="TS09AB1234"
                          value={form.registrationNumber || ''}
                          onChange={(e) =>
                            setForm({ ...form, registrationNumber: e.target.value })
                          }
                          className="pr-12"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="absolute right-2 top-2 h-8 px-3 text-xs font-medium text-police-green border-police-green/30 hover:bg-police-green/5 hover:text-police-green transition-colors"
                          onClick={handleVahanFetch}
                        >
                          <Search size={14} strokeWidth={2} className="mr-1.5" />
                          Fetch from VAHAN
                        </Button>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1">
                        Enter the vehicle registration number to auto-populate
                        details from VAHAN.
                      </p>
                    </div>

                    {/* Chassis Number */}
                    <div className="flex flex-col gap-2">
                      <label className={`${LABEL_CLASSES}`}>
                        Chassis Number{REQUIRED}
                      </label>
                      <Input
                        id="chassisNumber"
                        placeholder="e.g. MH123456789012"
                        value={form.chassisNumber || ''}
                        onChange={(e) =>
                          setForm({ ...form, chassisNumber: e.target.value })
                        }
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* Engine Number */}
                    <div className="flex flex-col gap-2">
                      <label className={`${LABEL_CLASSES}`}>
                        Engine Number{REQUIRED}
                      </label>
                      <Input
                        id="engineNumber"
                        placeholder="e.g. EN123456789"
                        value={form.engineNumber || ''}
                        onChange={(e) =>
                          setForm({ ...form, engineNumber: e.target.value })
                        }
                      />
                    </div>

                    {/* Make / Manufacturer */}
                    <div className="flex flex-col gap-2">
                      <label className={`${LABEL_CLASSES}`}>
                        Make / Manufacturer{REQUIRED}
                      </label>
                      <Input
                        id="make"
                        placeholder="e.g. Maruti Suzuki"
                        value={form.make || ''}
                        onChange={(e) => setForm({ ...form, make: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* Model */}
                    <div className="flex flex-col gap-2">
                      <label className={`${LABEL_CLASSES}`}>
                        Model{REQUIRED}
                      </label>
                      <Input
                        id="model"
                        placeholder="e.g. Swift Dzire"
                        value={form.model || ''}
                        onChange={(e) => setForm({ ...form, model: e.target.value })}
                      />
                    </div>

                    {/* Year of Manufacture */}
                    <div className="flex flex-col gap-2">
                      <label className={`${LABEL_CLASSES}`}>
                        Year of Manufacture{REQUIRED}
                      </label>
                      <Input
                        id="year"
                        type="number"
                        placeholder="e.g. 2019"
                        value={form.year || ''}
                        onChange={(e) => setForm({ ...form, year: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* Vehicle Type */}
                    <div className="flex flex-col gap-2">
                      <label className={`${LABEL_CLASSES}`}>
                        Vehicle Type{REQUIRED}
                      </label>
                      <Select
                        id="vehicleType"
                        value={form.vehicleType || ''}
                        onChange={(e) =>
                          setForm({ ...form, vehicleType: e.target.value })
                        }
                        options={[
                          { value: '2W', label: '2-Wheeler' },
                          { value: '4W', label: '4-Wheeler' },
                          { value: 'Commercial', label: 'Commercial' },
                        ]}
                      />
                    </div>

                    {/* Color */}
                    <div className="flex flex-col gap-2">
                      <label className={`${LABEL_CLASSES}`}>
                        Color{REQUIRED}
                      </label>
                      <Input
                        id="color"
                        placeholder="e.g. White"
                        value={form.color || ''}
                        onChange={(e) => setForm({ ...form, color: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* Fuel Type */}
                    <div className="flex flex-col gap-2">
                      <label className={`${LABEL_CLASSES}`}>
                        Fuel Type{REQUIRED}
                      </label>
                      <Select
                        id="fuelType"
                        value={form.fuelType || ''}
                        onChange={(e) =>
                          setForm({ ...form, fuelType: e.target.value })
                        }
                        options={[
                          { value: 'petrol', label: 'Petrol' },
                          { value: 'diesel', label: 'Diesel' },
                          { value: 'ev', label: 'EV' },
                          { value: 'cng', label: 'CNG' },
                        ]}
                      />
                    </div>

                    {/* Odometer Reading */}
                    <div className="flex flex-col gap-2">
                      <label className={`${LABEL_CLASSES}`}>
                        Odometer Reading (km)
                      </label>
                      <Input
                        id="odometer"
                        type="number"
                        placeholder="e.g. 45000"
                        value={form.odometer || ''}
                        onChange={(e) =>
                          setForm({ ...form, odometer: e.target.value })
                        }
                      />
                    </div>
                  </div>
                </>
              )}
            </form>
          </div>

          {/* Sticky Footer Action Bar */}
          <div className="border-t border-slate-200 bg-white/80 backdrop-blur-md p-4 flex items-center justify-between gap-3 sticky bottom-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/ps-vehicle-list')}
              className="text-slate-600 hover:text-slate-900"
            >
              <X size={16} strokeWidth={2} className="mr-2" />
              Cancel
            </Button>

            <div className="flex items-center gap-2 ml-auto">
              <Button
                variant="ghost"
                size="sm"
                disabled={savingDraft}
                onClick={handleSaveDraft}
                loading={savingDraft}
              >
                <Save size={16} strokeWidth={2} className="mr-2" />
                Save Draft
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={!canGoNext}
                onClick={nextStep}
              >
                {isLastStep ? 'Submit Seizure' : 'Next →'}
                <ChevronRight size={16} strokeWidth={2} className="ml-2" />
              </Button>
            </div>
          </div>
        </Card>
      </main>
    </div>
  )
}

export default PSNewSeizure
