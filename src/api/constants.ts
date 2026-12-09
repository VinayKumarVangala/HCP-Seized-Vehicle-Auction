/**
 * SVAMS — Vehicle taxonomy constants
 * Single source of truth for vehicle type labels and sub-category lookups.
 */

import type { VehicleType } from "./types"

export const VEHICLE_CATEGORY_LABELS: Record<VehicleType, string> = {
  "2W": "Two-Wheeler",
  "3W": "Three-Wheeler",
  LMV: "Light Motor Vehicle",
  LGV: "Light Goods Vehicle",
  MMV: "Medium Motor Vehicle",
  HMV: "Heavy Motor Vehicle",
  Farm: "Farm Equipment",
  Construction: "Construction Equipment",
  Special: "Special Purpose",
}

export const VEHICLE_TYPE_OPTIONS: Array<{ value: VehicleType; label: string }> = [
  { value: "2W", label: "Two-Wheeler" },
  { value: "3W", label: "Three-Wheeler" },
  { value: "LMV", label: "Light Motor Vehicle" },
  { value: "LGV", label: "Light Goods Vehicle" },
  { value: "MMV", label: "Medium Motor Vehicle" },
  { value: "HMV", label: "Heavy Motor Vehicle" },
  { value: "Farm", label: "Farm Equipment" },
  { value: "Construction", label: "Construction Equipment" },
  { value: "Special", label: "Special Purpose" },
]

export const VEHICLE_SUB_CATEGORIES: Record<VehicleType, string[]> = {
  "2W": ["Motorcycle", "Scooter", "Moped", "Electric Scooter", "Electric Motorcycle"],
  "3W": ["Auto Rickshaw", "E-Rickshaw", "Goods Tempo", "Passenger Three-Wheeler"],
  LMV: ["Hatchback", "Sedan", "SUV", "MUV", "Taxi", "Station Wagon"],
  LGV: ["Pickup Truck", "Mini Van", "Mini Truck", "Cargo Van"],
  MMV: ["Minibus", "Medium Truck", "School Bus"],
  HMV: ["Bus", "Heavy Truck", "Tipper", "Tanker", "Container Truck"],
  Farm: ["Tractor", "Harvester", "Power Tiller", "Farm Trailer"],
  Construction: ["JCB / Excavator", "Road Roller", "Crane", "Bulldozer", "Concrete Mixer"],
  Special: ["Ambulance", "Fire Engine", "Hearse", "Police Van", "Special Purpose Vehicle"],
}
