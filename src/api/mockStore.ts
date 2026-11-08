/**
 * SVAMS — In-Memory Mock Store
 * Full CRUD simulation. Replace with real backend later (R-019 Mock-First).
 */

import type {
  User,
  AuthSession,
  Vehicle,
  Seizure,
  Notice,
  AuctionLot,
  Bid,
  NoticeRule,
  AuditLog,
  Notification,
  PaginatedResponse,
  PaginationParams,
  VehicleFilters,
  RoleCode,
  VehicleConditionRecord,
  VehicleConditionCreateInput,
  CourtStay,
  CourtStayCreateInput,
  CourtStayFilters,
  AutoBidConfig,
  BidResult,
  EMDRefund,
  EMDRefundFilters,
  SaleConfirmation,
  SaleConfirmationFilters,
  WatchlistItem,
  SystemConfig,
} from "./types"

// -----------------------------------------------------------------------
// Activity Log Types
// -----------------------------------------------------------------------

export type ActivityLogType = "manual_seizure" | "csv_import" | "doc_upload" | "notice_recorded" | "status_change" | "doc_edit"

export interface ActivityLogEntry {
  id: string
  type: ActivityLogType
  title: string
  description: string
  seizureId?: string
  seizureNumber?: string
  registrationNumber?: string
  performedBy: string
  performedByRole: RoleCode
  timestamp: string
  metadata?: Record<string, string>
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const MOCK_DELAY = Number(import.meta.env.VITE_MOCK_DELAY_MS ?? 300)

// -----------------------------------------------------------------------
// Seed Data
// -----------------------------------------------------------------------

const USER_PASSWORDS: Record<string, string> = {
  "TS-PS-0312": "PS@2026",
  "TS-SHO-0087": "SHO@2026",
  "TS-LEG-0024": "Legal@2026",
  "TS-AUC-0011": "AUC@2026",
  "TS-FIN-0033": "Fin@2026",
  "TS-ADM-0001": "Admin@2026",
  "TS-BID-0247": "Bid@2026",
}

const users: User[] = [
  {
    id: "u1",
    employeeId: "TS-PS-0312",
    name: "Ravi Kumar",
    role: "PS",
    policeStation: "Hyderabad Central",
    email: "ravi.kumar@telangana.gov.in",
    phone: "+91 90000 00312",
    status: "active",
    createdAt: "2026-01-10T00:00:00Z",
    updatedAt: "2026-01-10T00:00:00Z",
  },
  {
    id: "u2",
    employeeId: "TS-SHO-0087",
    name: "Suresh Reddy",
    role: "SHO",
    policeStation: "Hyderabad Central",
    email: "suresh.reddy@telangana.gov.in",
    phone: "+91 90000 00087",
    status: "active",
    createdAt: "2026-01-10T00:00:00Z",
    updatedAt: "2026-01-10T00:00:00Z",
  },
  {
    id: "u3",
    employeeId: "TS-LEG-0024",
    name: "Anita Rao",
    role: "Legal",
    policeStation: "Hyderabad Central",
    email: "anita.rao@telangana.gov.in",
    phone: "+91 90000 00024",
    status: "active",
    createdAt: "2026-01-10T00:00:00Z",
    updatedAt: "2026-01-10T00:00:00Z",
  },
  {
    id: "u4",
    employeeId: "TS-AUC-0011",
    name: "Karthik Naidu",
    role: "AuctionCell",
    policeStation: "Hyderabad Central",
    email: "karthik.naidu@telangana.gov.in",
    phone: "+91 90000 00011",
    status: "active",
    createdAt: "2026-01-10T00:00:00Z",
    updatedAt: "2026-01-10T00:00:00Z",
  },
  {
    id: "u5",
    employeeId: "TS-FIN-0033",
    name: "Lakshmi Devi",
    role: "Finance",
    policeStation: "Hyderabad Central",
    email: "lakshmi.devi@telangana.gov.in",
    phone: "+91 90000 00033",
    status: "active",
    createdAt: "2026-01-10T00:00:00Z",
    updatedAt: "2026-01-10T00:00:00Z",
  },
  {
    id: "u6",
    employeeId: "TS-ADM-0001",
    name: "Srinivas IPS",
    role: "Admin",
    policeStation: "Hyderabad Central",
    email: "srinivas@telangana.gov.in",
    phone: "+91 90000 00001",
    status: "active",
    createdAt: "2026-01-10T00:00:00Z",
    updatedAt: "2026-01-10T00:00:00Z",
  },
  {
    id: "u7",
    employeeId: "TS-BID-0247",
    name: "Mohammed Ismail",
    role: "Bidder",
    email: "ismail@example.com",
    phone: "+91 90000 00247",
    status: "active",
    createdAt: "2026-01-10T00:00:00Z",
    updatedAt: "2026-01-10T00:00:00Z",
  },
]

const vehicles: Vehicle[] = [
  {
    id: "v1",
    registrationNumber: "TS09AB1234",
    chassisNumber: "MH123456789012",
    engineNumber: "EN123456789",
    vehicleType: "4W",
    make: "Maruti Suzuki",
    model: "Swift Dzire",
    year: 2019,
    color: "White",
    fuelType: "Petrol",
    ownerName: "Ramesh Gupta",
    ownerAddress: "Banjarahills, Hyderabad",
    rcNumber: "RC091234",
    rcExpiry: "2028-05-15",
    insuranceNumber: "INS098765",
    insuranceExpiry: "2027-03-10",
    currentValue: 450000,
    images: [],
    vahanVerified: true,
    cctnsVerified: true,
    createdAt: "2026-01-15T00:00:00Z",
    updatedAt: "2026-01-15T00:00:00Z",
  },
  {
    id: "v2",
    registrationNumber: "TS09CD5678",
    chassisNumber: "MH234567890123",
    engineNumber: "EN234567890",
    vehicleType: "2W",
    make: "Hero",
    model: "Splendor Plus",
    year: 2020,
    color: "Black",
    fuelType: "Petrol",
    ownerName: "Suresh Yadav",
    ownerAddress: "Secunderabad",
    rcNumber: "RC095678",
    rcExpiry: "2029-08-20",
    insuranceNumber: "INS087654",
    insuranceExpiry: "2027-11-05",
    currentValue: 45000,
    images: [],
    vahanVerified: true,
    cctnsVerified: true,
    createdAt: "2026-01-16T00:00:00Z",
    updatedAt: "2026-01-16T00:00:00Z",
  },
  {
    id: "v3",
    registrationNumber: "TS09EF9012",
    chassisNumber: "MH345678901234",
    engineNumber: "EN345678901",
    vehicleType: "Commercial",
    make: "Tata",
    model: "Ace",
    year: 2018,
    color: "Blue",
    fuelType: "Diesel",
    ownerName: "Logistics Pvt Ltd",
    ownerAddress: "Gachibowli, Hyderabad",
    rcNumber: "RC099012",
    rcExpiry: "2027-12-10",
    insuranceNumber: "INS076543",
    insuranceExpiry: "2026-09-15",
    currentValue: 320000,
    images: [],
    vahanVerified: true,
    cctnsVerified: true,
    createdAt: "2026-01-17T00:00:00Z",
    updatedAt: "2026-01-17T00:00:00Z",
  },
  {
    id: "v4",
    registrationNumber: "TS09GH3456",
    chassisNumber: "MH456789012345",
    engineNumber: "EN456789012",
    vehicleType: "4W",
    make: "Hyundai",
    model: "i20",
    year: 2021,
    color: "Red",
    fuelType: "Petrol",
    ownerName: "Priya Sharma",
    ownerAddress: "Madhapur, Hyderabad",
    rcNumber: "RC093456",
    rcExpiry: "2030-01-25",
    insuranceNumber: "INS065432",
    insuranceExpiry: "2028-06-30",
    currentValue: 680000,
    images: [],
    vahanVerified: true,
    cctnsVerified: true,
    createdAt: "2026-01-18T00:00:00Z",
    updatedAt: "2026-01-18T00:00:00Z",
  },
  {
    id: "v5",
    registrationNumber: "TS09IJ7890",
    chassisNumber: "MH567890123456",
    engineNumber: "EN567890123",
    vehicleType: "2W",
    make: "Honda",
    model: "Activa 6G",
    year: 2019,
    color: "Grey",
    fuelType: "Petrol",
    ownerName: "Vikram Singh",
    ownerAddress: "Kukatpally, Hyderabad",
    rcNumber: "RC097890",
    rcExpiry: "2028-04-12",
    insuranceNumber: "INS054321",
    insuranceExpiry: "2027-02-20",
    currentValue: 52000,
    images: [],
    vahanVerified: true,
    cctnsVerified: true,
    createdAt: "2026-01-19T00:00:00Z",
    updatedAt: "2026-01-19T00:00:00Z",
  },
  {
    id: "v6",
    registrationNumber: "TS09KL2468",
    chassisNumber: "MH678901234567",
    engineNumber: "EN678901234",
    vehicleType: "4W",
    make: "Maruti Suzuki",
    model: "Wagon R",
    year: 2020,
    color: "Silver",
    fuelType: "Petrol",
    ownerName: "Anjali Reddy",
    ownerAddress: "Ameerpet, Hyderabad",
    rcNumber: "RC092468",
    rcExpiry: "2029-07-10",
    insuranceNumber: "INS043210",
    insuranceExpiry: "2027-04-15",
    currentValue: 280000,
    images: [],
    vahanVerified: true,
    cctnsVerified: true,
    createdAt: "2026-01-20T00:00:00Z",
    updatedAt: "2026-01-20T00:00:00Z",
  },
  {
    id: "v7",
    registrationNumber: "TS09MN5791",
    chassisNumber: "MH789012345678",
    engineNumber: "EN789012345",
    vehicleType: "2W",
    make: "Bajaj",
    model: "Pulsar 150",
    year: 2019,
    color: "Black",
    fuelType: "Petrol",
    ownerName: "Kiran Kumar",
    ownerAddress: "Dilsukhnagar, Hyderabad",
    rcNumber: "RC095791",
    rcExpiry: "2028-11-05",
    insuranceNumber: "INS032109",
    insuranceExpiry: "2026-12-20",
    currentValue: 65000,
    images: [],
    vahanVerified: true,
    cctnsVerified: false,
    createdAt: "2026-01-21T00:00:00Z",
    updatedAt: "2026-01-21T00:00:00Z",
  },
  {
    id: "v8",
    registrationNumber: "TS10PQ8024",
    chassisNumber: "MH890123456789",
    engineNumber: "EN890123456",
    vehicleType: "4W",
    make: "Mahindra",
    model: "Bolero",
    year: 2017,
    color: "White",
    fuelType: "Diesel",
    ownerName: "Ramana Transport",
    ownerAddress: "LB Nagar, Hyderabad",
    rcNumber: "RC108024",
    rcExpiry: "2027-03-18",
    insuranceNumber: "INS021098",
    insuranceExpiry: "2027-01-10",
    currentValue: 350000,
    images: [],
    vahanVerified: true,
    cctnsVerified: true,
    createdAt: "2026-01-22T00:00:00Z",
    updatedAt: "2026-01-22T00:00:00Z",
  },
  {
    id: "v9",
    registrationNumber: "TS10RS3157",
    chassisNumber: "MH901234567890",
    engineNumber: "EN901234567",
    vehicleType: "2W",
    make: "TVS",
    model: "Jupiter",
    year: 2021,
    color: "Blue",
    fuelType: "Petrol",
    ownerName: "Deepika Nair",
    ownerAddress: "Uppal, Hyderabad",
    rcNumber: "RC103157",
    rcExpiry: "2030-06-22",
    insuranceNumber: "INS010987",
    insuranceExpiry: "2027-08-14",
    currentValue: 58000,
    images: [],
    vahanVerified: true,
    cctnsVerified: true,
    createdAt: "2026-01-23T00:00:00Z",
    updatedAt: "2026-01-23T00:00:00Z",
  },
  {
    id: "v10",
    registrationNumber: "TS10TU6480",
    chassisNumber: "MH012345678901",
    engineNumber: "EN012345678",
    vehicleType: "Commercial",
    make: "Ashok Leyland",
    model: "Dost+",
    year: 2018,
    color: "Red",
    fuelType: "Diesel",
    ownerName: "Srinivasa Freight",
    ownerAddress: "Nacharam, Hyderabad",
    rcNumber: "RC106480",
    rcExpiry: "2027-09-30",
    insuranceNumber: "INS009876",
    insuranceExpiry: "2026-11-25",
    currentValue: 520000,
    images: [],
    vahanVerified: false,
    cctnsVerified: true,
    createdAt: "2026-01-24T00:00:00Z",
    updatedAt: "2026-01-24T00:00:00Z",
  },
  {
    id: "v11",
    registrationNumber: "TS11VW9713",
    chassisNumber: "MH123456789013",
    engineNumber: "EN123456790",
    vehicleType: "4W",
    make: "Honda",
    model: "City",
    year: 2022,
    color: "Pearl White",
    fuelType: "Petrol",
    ownerName: "Abhishek Mishra",
    ownerAddress: "Banjara Hills, Hyderabad",
    rcNumber: "RC119713",
    rcExpiry: "2031-02-14",
    insuranceNumber: "INS008765",
    insuranceExpiry: "2028-03-01",
    currentValue: 720000,
    images: [],
    vahanVerified: true,
    cctnsVerified: true,
    createdAt: "2026-01-25T00:00:00Z",
    updatedAt: "2026-01-25T00:00:00Z",
  },
  {
    id: "v12",
    registrationNumber: "TS11XY2046",
    chassisNumber: "MH234567890124",
    engineNumber: "EN234567891",
    vehicleType: "2W",
    make: "Royal Enfield",
    model: "Bullet 350",
    year: 2020,
    color: "Black",
    fuelType: "Petrol",
    ownerName: "Prakash Verma",
    ownerAddress: "Himayatnagar, Hyderabad",
    rcNumber: "RC112046",
    rcExpiry: "2029-10-08",
    insuranceNumber: "INS007654",
    insuranceExpiry: "2027-06-18",
    currentValue: 145000,
    images: [],
    vahanVerified: true,
    cctnsVerified: false,
    createdAt: "2026-01-26T00:00:00Z",
    updatedAt: "2026-01-26T00:00:00Z",
  },
  {
    id: "v13",
    registrationNumber: "TS12AB5379",
    chassisNumber: "MH345678901235",
    engineNumber: "EN345678902",
    vehicleType: "4W",
    make: "Tata",
    model: "Nexon",
    year: 2021,
    color: "Flame Red",
    fuelType: "Petrol",
    ownerName: "Sunil Khanna",
    ownerAddress: "Kondapur, Hyderabad",
    rcNumber: "RC125379",
    rcExpiry: "2030-04-20",
    insuranceNumber: "INS006543",
    insuranceExpiry: "2027-12-10",
    currentValue: 850000,
    images: [],
    vahanVerified: true,
    cctnsVerified: true,
    createdAt: "2026-01-27T00:00:00Z",
    updatedAt: "2026-01-27T00:00:00Z",
  },
  {
    id: "v14",
    registrationNumber: "TS12CD8602",
    chassisNumber: "MH456789012346",
    engineNumber: "EN456789013",
    vehicleType: "4W",
    make: "Ford",
    model: "EcoSport",
    year: 2018,
    color: "Smoke Grey",
    fuelType: "Diesel",
    ownerName: "Meenakshi Iyer",
    ownerAddress: "Jubilee Hills, Hyderabad",
    rcNumber: "RC128602",
    rcExpiry: "2027-08-15",
    insuranceNumber: "INS005432",
    insuranceExpiry: "2026-10-05",
    currentValue: 420000,
    images: [],
    vahanVerified: true,
    cctnsVerified: true,
    createdAt: "2026-01-28T00:00:00Z",
    updatedAt: "2026-01-28T00:00:00Z",
  },
]

const seizures: Seizure[] = [
  {
    id: "s1",
    seizureNumber: "SEZ-2026-0001",
    vehicleId: "v1",
    policeStation: "Hyderabad Central",
    seizedBy: "TS-PS-0312",
    seizedByName: "Ravi Kumar",
    seizureDate: "2026-02-01T00:00:00Z",
    seizureLocation: "Banjarahills, Hyderabad",
    seizureReason: "Involved in theft case",
    firNumber: "FIR-2026-0101",
    firDate: "2026-01-31T00:00:00Z",
    courtCaseNumber: "CC-2026-001",
    courtStay: false,
    status: "legally_cleared",
    documents: [],
    notices: [],
    complianceNoticeCount: 3,
    eligibleForAuction: true,
    createdAt: "2026-02-01T00:00:00Z",
    updatedAt: "2026-02-10T00:00:00Z",
  },
  {
    id: "s2",
    seizureNumber: "SEZ-2026-0002",
    vehicleId: "v2",
    policeStation: "Hyderabad Central",
    seizedBy: "TS-PS-0312",
    seizedByName: "Ravi Kumar",
    seizureDate: "2026-02-03T00:00:00Z",
    seizureLocation: "Secunderabad",
    seizureReason: "Stolen vehicle recovery",
    firNumber: "FIR-2026-0102",
    firDate: "2026-02-02T00:00:00Z",
    courtStay: false,
    status: "pending_approval",
    documents: [],
    notices: [],
    complianceNoticeCount: 1,
    eligibleForAuction: false,
    createdAt: "2026-02-03T00:00:00Z",
    updatedAt: "2026-02-03T00:00:00Z",
  },
  {
    id: "s3",
    seizureNumber: "SEZ-2026-0003",
    vehicleId: "v3",
    policeStation: "Hyderabad Central",
    seizedBy: "TS-PS-0312",
    seizedByName: "Ravi Kumar",
    seizureDate: "2025-10-05T00:00:00Z",
    seizureLocation: "Gachibowli, Hyderabad",
    seizureReason: "Commercial vehicle operating without permit",
    firNumber: "FIR-2025-0845",
    firDate: "2025-10-04T00:00:00Z",
    courtStay: false,
    status: "auctioned",
    documents: [],
    notices: [],
    complianceNoticeCount: 3,
    eligibleForAuction: false,
    createdAt: "2025-10-05T00:00:00Z",
    updatedAt: "2026-01-20T00:00:00Z",
  },
  {
    id: "s4",
    seizureNumber: "SEZ-2026-0004",
    vehicleId: "v4",
    policeStation: "Hyderabad Central",
    seizedBy: "TS-PS-0312",
    seizedByName: "Ravi Kumar",
    seizureDate: "2025-11-12T00:00:00Z",
    seizureLocation: "Madhapur, Hyderabad",
    seizureReason: "Vehicle involved in hit-and-run",
    firNumber: "FIR-2025-0910",
    firDate: "2025-11-11T00:00:00Z",
    courtStay: false,
    status: "sold",
    documents: [],
    notices: [],
    complianceNoticeCount: 3,
    eligibleForAuction: false,
    createdAt: "2025-11-12T00:00:00Z",
    updatedAt: "2026-02-05T00:00:00Z",
  },
  {
    id: "s5",
    seizureNumber: "SEZ-2026-0005",
    vehicleId: "v5",
    policeStation: "Hyderabad Central",
    seizedBy: "TS-PS-0312",
    seizedByName: "Ravi Kumar",
    seizureDate: "2026-01-18T00:00:00Z",
    seizureLocation: "Kukatpally, Hyderabad",
    seizureReason: "Involved in narcotics case",
    firNumber: "FIR-2026-0056",
    firDate: "2026-01-17T00:00:00Z",
    courtCaseNumber: "CC-2026-089",
    courtStay: true,
    courtStayDetails:
      "Owner filed writ petition WP-2026-0089 in HC challenging seizure.",
    status: "court_stay",
    documents: [],
    notices: [],
    complianceNoticeCount: 1,
    eligibleForAuction: false,
    createdAt: "2026-01-18T00:00:00Z",
    updatedAt: "2026-02-28T00:00:00Z",
  },
  {
    id: "s6",
    seizureNumber: "SEZ-2026-0006",
    vehicleId: "v6",
    policeStation: "Hyderabad Central",
    seizedBy: "TS-PS-0312",
    seizedByName: "Ravi Kumar",
    seizureDate: "2026-07-10T00:00:00Z",
    seizureLocation: "Ameerpet, Hyderabad",
    seizureReason: "Vehicle seized in robbery case",
    firNumber: "FIR-2026-0432",
    firDate: "2026-07-09T00:00:00Z",
    courtStay: false,
    status: "eligible",
    documents: [],
    notices: [],
    complianceNoticeCount: 3,
    eligibleForAuction: true,
    claimPeriodEndDate: "2026-11-12T00:00:00Z",
    createdAt: "2026-07-10T00:00:00Z",
    updatedAt: "2026-10-15T00:00:00Z",
  },
  {
    id: "s7",
    seizureNumber: "SEZ-2026-0007",
    vehicleId: "v7",
    policeStation: "Hyderabad Central",
    seizedBy: "TS-PS-0312",
    seizedByName: "Ravi Kumar",
    seizureDate: "2026-07-20T00:00:00Z",
    seizureLocation: "Dilsukhnagar, Hyderabad",
    seizureReason: "Stolen two-wheeler recovered",
    firNumber: "FIR-2026-0481",
    firDate: "2026-07-19T00:00:00Z",
    courtStay: false,
    status: "eligible",
    documents: [],
    notices: [],
    complianceNoticeCount: 3,
    eligibleForAuction: true,
    claimPeriodEndDate: "2026-11-15T00:00:00Z",
    createdAt: "2026-07-20T00:00:00Z",
    updatedAt: "2026-10-20T00:00:00Z",
  },
  {
    id: "s8",
    seizureNumber: "SEZ-2026-0008",
    vehicleId: "v8",
    policeStation: "Hyderabad Central",
    seizedBy: "TS-PS-0312",
    seizedByName: "Ravi Kumar",
    seizureDate: "2026-05-15T00:00:00Z",
    seizureLocation: "LB Nagar, Hyderabad",
    seizureReason: "Vehicle used in extortion case",
    firNumber: "FIR-2026-0290",
    firDate: "2026-05-14T00:00:00Z",
    courtStay: false,
    status: "eligible",
    documents: [],
    notices: [],
    complianceNoticeCount: 3,
    eligibleForAuction: true,
    createdAt: "2026-05-15T00:00:00Z",
    updatedAt: "2026-09-10T00:00:00Z",
  },
  {
    id: "s9",
    seizureNumber: "SEZ-2026-0009",
    vehicleId: "v9",
    policeStation: "Hyderabad Central",
    seizedBy: "TS-PS-0312",
    seizedByName: "Ravi Kumar",
    seizureDate: "2026-06-02T00:00:00Z",
    seizureLocation: "Uppal, Hyderabad",
    seizureReason: "Two-wheeler seized in mobile phone theft case",
    firNumber: "FIR-2026-0345",
    firDate: "2026-06-01T00:00:00Z",
    courtStay: false,
    status: "legally_cleared",
    documents: [],
    notices: [],
    complianceNoticeCount: 3,
    eligibleForAuction: true,
    claimPeriodEndDate: "2026-11-10T00:00:00Z",
    createdAt: "2026-06-02T00:00:00Z",
    updatedAt: "2026-10-05T00:00:00Z",
  },
  {
    id: "s10",
    seizureNumber: "SEZ-2026-0010",
    vehicleId: "v10",
    policeStation: "Hyderabad Central",
    seizedBy: "TS-PS-0312",
    seizedByName: "Ravi Kumar",
    seizureDate: "2026-09-01T00:00:00Z",
    seizureLocation: "Nacharam, Hyderabad",
    seizureReason: "Goods transport without valid documents",
    firNumber: "FIR-2026-0601",
    firDate: "2026-08-31T00:00:00Z",
    courtStay: false,
    status: "legal_review",
    documents: [],
    notices: [],
    complianceNoticeCount: 2,
    eligibleForAuction: false,
    createdAt: "2026-09-01T00:00:00Z",
    updatedAt: "2026-10-20T00:00:00Z",
  },
  {
    id: "s11",
    seizureNumber: "SEZ-2026-0011",
    vehicleId: "v11",
    policeStation: "Hyderabad Central",
    seizedBy: "TS-PS-0312",
    seizedByName: "Ravi Kumar",
    seizureDate: "2026-10-10T00:00:00Z",
    seizureLocation: "Banjara Hills, Hyderabad",
    seizureReason: "Vehicle involved in cheating case",
    firNumber: "FIR-2026-0712",
    firDate: "2026-10-09T00:00:00Z",
    courtStay: false,
    status: "pending_approval",
    documents: [],
    notices: [],
    complianceNoticeCount: 1,
    eligibleForAuction: false,
    createdAt: "2026-10-10T00:00:00Z",
    updatedAt: "2026-10-10T00:00:00Z",
  },
  {
    id: "s12",
    seizureNumber: "SEZ-2026-0012",
    vehicleId: "v12",
    policeStation: "Hyderabad Central",
    seizedBy: "TS-PS-0312",
    seizedByName: "Ravi Kumar",
    seizureDate: "2026-10-25T00:00:00Z",
    seizureLocation: "Himayatnagar, Hyderabad",
    seizureReason: "Two-wheeler stolen and recovered",
    firNumber: "FIR-2026-0801",
    firDate: "2026-10-24T00:00:00Z",
    courtStay: false,
    status: "submitted",
    documents: [],
    notices: [],
    complianceNoticeCount: 0,
    eligibleForAuction: false,
    createdAt: "2026-10-25T00:00:00Z",
    updatedAt: "2026-10-25T00:00:00Z",
  },
  {
    id: "s13",
    seizureNumber: "SEZ-2026-0013",
    vehicleId: "v13",
    policeStation: "Hyderabad Central",
    seizedBy: "TS-PS-0312",
    seizedByName: "Ravi Kumar",
    seizureDate: "2026-08-15T00:00:00Z",
    seizureLocation: "Kondapur, Hyderabad",
    seizureReason: "Involved in counterfeit currency case",
    firNumber: "FIR-2026-0530",
    firDate: "2026-08-14T00:00:00Z",
    courtStay: false,
    status: "approved",
    documents: [],
    notices: [],
    complianceNoticeCount: 2,
    eligibleForAuction: false,
    approvedBy: "TS-SHO-0087",
    approvedByName: "Suresh Reddy",
    approvedAt: "2026-08-20T00:00:00Z",
    createdAt: "2026-08-15T00:00:00Z",
    updatedAt: "2026-08-20T00:00:00Z",
  },
  {
    id: "s14",
    seizureNumber: "SEZ-2026-0014",
    vehicleId: "v14",
    policeStation: "Hyderabad Central",
    seizedBy: "TS-PS-0312",
    seizedByName: "Ravi Kumar",
    seizureDate: "2026-11-01T00:00:00Z",
    seizureLocation: "Jubilee Hills, Hyderabad",
    seizureReason: "Vehicle seized in fraud case",
    firNumber: "FIR-2026-0890",
    firDate: "2026-10-31T00:00:00Z",
    courtStay: false,
    status: "draft",
    documents: [],
    notices: [],
    complianceNoticeCount: 0,
    eligibleForAuction: false,
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-11-01T00:00:00Z",
  },
]

const notices: Notice[] = [
  {
    id: "n1",
    seizureId: "s1",
    noticeType: "registered_post",
    noticeNumber: "NP-2026-0001",
    issueDate: "2026-02-05T00:00:00Z",
    dueDate: "2026-02-12T00:00:00Z",
    status: "delivered",
    deliveryDate: "2026-02-08T00:00:00Z",
    attempts: 1,
    createdAt: "2026-02-05T00:00:00Z",
    updatedAt: "2026-02-08T00:00:00Z",
  },
  {
    id: "n2",
    seizureId: "s1",
    noticeType: "speed_post",
    noticeNumber: "SP-2026-0001",
    issueDate: "2026-02-13T00:00:00Z",
    dueDate: "2026-02-20T00:00:00Z",
    status: "delivered",
    deliveryDate: "2026-02-16T00:00:00Z",
    attempts: 1,
    createdAt: "2026-02-13T00:00:00Z",
    updatedAt: "2026-02-16T00:00:00Z",
  },
  {
    id: "n3",
    seizureId: "s1",
    noticeType: "newspaper",
    noticeNumber: "NW-2026-0001",
    issueDate: "2026-02-21T00:00:00Z",
    dueDate: "2026-02-28T00:00:00Z",
    status: "delivered",
    deliveryDate: "2026-02-25T00:00:00Z",
    attempts: 1,
    createdAt: "2026-02-21T00:00:00Z",
    updatedAt: "2026-02-25T00:00:00Z",
  },
]

const lots: AuctionLot[] = [
  {
    id: "lot1",
    lotNumber: "LOT-2026-001",
    title: "Seized Vehicles Auction Lot 1",
    description: "Mixed lot of seized vehicles including 4W and 2W.",
    status: "live",
    reservePrice: 400000,
    startingBid: 350000,
    bidIncrement: 5000,
    minBid: 355000,
    currentBid: 380000,
    currentBidderId: "u7",
    currentBidderName: "Mohammed Ismail",
    vehicleIds: ["v1", "v3"],
    vehicles: [],
    startDate: "2026-03-01T10:00:00Z",
    endDate: "2026-03-01T12:00:00Z",
    autoExtendMinutes: 10,
    autoExtendWindowMinutes: 10,
    terms: "As-is where-is basis. EMD required.",
    location: "Hyderabad Auction Yard",
    createdBy: "TS-AUC-0011",
    createdAt: "2026-02-20T00:00:00Z",
    updatedAt: "2026-03-01T10:30:00Z",
  },
]

const bids: Bid[] = [
  {
    id: "b1",
    lotId: "lot1",
    bidderId: "u7",
    bidderName: "Mohammed Ismail",
    amount: 380000,
    status: "winning",
    isAutoBid: false,
    placedAt: "2026-03-01T10:30:00Z",
  },
]

const noticeRules: NoticeRule[] = [
  {
    id: "nr1",
    vehicleType: "4W",
    crimeType: "Theft",
    noticesRequired: 3,
    intervals: [7, 7],
    deliveryMethods: ["registered_post", "speed_post", "newspaper"],
    escalationDays: 14,
    isActive: true,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  },
]

const auditLogs: AuditLog[] = []
const notifications: Notification[] = []

const vehicleConditions: VehicleConditionRecord[] = [
  {
    id: "vc1",
    seizureId: "s1",
    overallCondition: "fair",
    removablePartsPresent: [
      "battery",
      "spare_tyre",
      "mirrors",
      "headlights",
      "tail_lights",
      "seats",
    ],
    damageNotes:
      "Minor dents on left door. Windshield cracked. Engine starts normally.",
    conditionPhotoUrls: ["/mock/photo1.jpg", "/mock/photo2.jpg"],
    recordedBy: "TS-PS-0312",
    recordedAt: "2026-02-01T10:00:00Z",
  },
  {
    id: "vc2",
    seizureId: "s2",
    overallCondition: "poor",
    removablePartsPresent: ["headlights", "seats"],
    damageNotes:
      "Heavy rear collision damage. Missing front wheel. Requires towing.",
    conditionPhotoUrls: ["/mock/photo3.jpg", "/mock/photo4.jpg"],
    recordedBy: "TS-PS-0312",
    recordedAt: "2026-02-03T11:30:00Z",
  },
]

const courtStays: CourtStay[] = [
  {
    id: "cs1",
    seizureId: "s1",
    lotId: "lot1",
    courtName: "Hyderabad High Court",
    caseNumber: "WP-2026-1234",
    stayOrderDate: "2026-02-28T00:00:00Z",
    nextHearingDate: "2026-03-15T00:00:00Z",
    stayReason: "Owner filed writ petition challenging seizure validity.",
    status: "active",
    recordedBy: "TS-LEG-0024",
    recordedAt: "2026-02-28T14:00:00Z",
  },
  {
    id: "cs2",
    seizureId: "s2",
    courtName: "City Civil Court, Hyderabad",
    caseNumber: "OS-2025-5678",
    stayOrderDate: "2025-12-01T00:00:00Z",
    nextHearingDate: "2026-01-10T00:00:00Z",
    stayReason: "Third-party claim on hypothecated vehicle.",
    status: "vacated",
    recordedBy: "TS-LEG-0024",
    recordedAt: "2025-12-01T10:00:00Z",
    vacatedAt: "2026-01-20T00:00:00Z",
    vacatedBy: "TS-LEG-0024",
    vacateReason: "Court dismissed the petition after hearing.",
  },
]

const autoBids: AutoBidConfig[] = [
  {
    id: "ab1",
    lotId: "lot1",
    bidderId: "u7",
    maxAmount: 420000,
    createdAt: "2026-03-01T10:00:00Z",
    isActive: true,
    lastExecutedAt: "2026-03-01T10:30:00Z",
  },
]

const emdRefunds: EMDRefund[] = [
  {
    id: "ref1",
    lotId: "lot1",
    bidderId: "u7",
    bidderName: "Mohammed Ismail",
    emdAmount: 35000,
    status: "eligible",
    eligibleAt: "2026-03-01T12:00:00Z",
  },
  {
    id: "ref2",
    lotId: "lot1",
    bidderId: "u6",
    bidderName: "Srinivas IPS",
    emdAmount: 35000,
    status: "initiated",
    eligibleAt: "2026-03-01T12:00:00Z",
    initiatedAt: "2026-03-02T09:00:00Z",
    initiatedBy: "TS-FIN-0033",
  },
  {
    id: "ref3",
    lotId: "lot1",
    bidderId: "u5",
    bidderName: "Lakshmi Devi",
    emdAmount: 35000,
    status: "completed",
    eligibleAt: "2026-03-01T12:00:00Z",
    initiatedAt: "2026-03-02T09:30:00Z",
    initiatedBy: "TS-FIN-0033",
    completedAt: "2026-03-03T11:00:00Z",
    utrNumber: "UTR2026030300123",
  },
]

const saleConfirmations: SaleConfirmation[] = [
  {
    id: "sc1",
    lotId: "lot1",
    lotNumber: "LOT-2026-001",
    winnerBidderId: "u7",
    winnerBidderName: "Mohammed Ismail",
    winningAmount: 380000,
    paymentDeadline: "2026-03-08T12:00:00Z",
    paymentStatus: "overdue",
    confirmedAt: "2026-03-01T12:00:00Z",
    confirmedBy: "TS-AUC-0011",
    h2BidderId: "u6",
    h2BidderName: "Srinivas IPS",
    h2Amount: 365000,
  },
]

const watchlist: WatchlistItem[] = [
  {
    id: "wl1",
    bidderId: "u7",
    lotId: "lot1",
    addedAt: "2026-02-25T10:00:00Z",
  },
]

let systemConfig: SystemConfig = {
  autoExtendMinutes: 10,
  autoExtendWindowMinutes: 10,
  maxExtensions: 5,
  emdRefundWindowDays: 7,
  salePaymentDeadlineDays: 7,
  claimPeriodDays: 180,
  defaultBidIncrement: 500,
  bidRateLimitMs: 1000,
}

// Track last bid timestamp per bidder for rate limiting
const lastBidTimestamp: Record<string, number> = {}

// -----------------------------------------------------------------------
// Activity Log Seed Data
// -----------------------------------------------------------------------

const activityLog: ActivityLogEntry[] = [
  {
    id: "al1",
    type: "manual_seizure",
    title: "New seizure registered",
    description:
      "Vehicle TS09EA1234 (Honda Activa 6G) manually entered and submitted for SHO approval",
    seizureId: "s1",
    seizureNumber: "SEZ-2026-0001",
    registrationNumber: "TS09EA1234",
    performedBy: "Ravi Kumar",
    performedByRole: "PS",
    timestamp: "2026-01-15T09:14:22Z",
  },
  {
    id: "al2",
    type: "manual_seizure",
    title: "New seizure registered",
    description: "Vehicle TS09KA5678 (Maruti Swift) manually entered",
    seizureId: "s2",
    seizureNumber: "SEZ-2026-0002",
    registrationNumber: "TS09KA5678",
    performedBy: "Ravi Kumar",
    performedByRole: "PS",
    timestamp: "2026-01-18T11:30:00Z",
  },
  {
    id: "al3",
    type: "doc_upload",
    title: "Documents uploaded",
    description: "Seizure memo and FIR copy uploaded for TS09EA1234",
    seizureId: "s1",
    seizureNumber: "SEZ-2026-0001",
    registrationNumber: "TS09EA1234",
    performedBy: "Ravi Kumar",
    performedByRole: "PS",
    timestamp: "2026-01-15T10:05:11Z",
    metadata: { docs: "seizureMemo, firCopy" },
  },
  {
    id: "al4",
    type: "status_change",
    title: "Status updated",
    description: "SEZ-2026-0001 moved to pending_approval after SHO review",
    seizureId: "s1",
    seizureNumber: "SEZ-2026-0001",
    registrationNumber: "TS09EA1234",
    performedBy: "Suresh Reddy",
    performedByRole: "SHO",
    timestamp: "2026-01-16T14:22:00Z",
    metadata: { from: "submitted", to: "pending_approval" },
  },
  {
    id: "al5",
    type: "csv_import",
    title: "Bulk CSV import",
    description:
      "3 vehicles imported via CSV: TS09KL2468, TS09MN3579, TS09PQ4680",
    performedBy: "Ravi Kumar",
    performedByRole: "PS",
    timestamp: "2026-02-01T08:45:00Z",
    metadata: { count: "3", source: "csv" },
  },
  {
    id: "al6",
    type: "doc_upload",
    title: "Documents uploaded",
    description: "RC copy and vehicle photos uploaded for TS09KL2468",
    seizureId: "s6",
    seizureNumber: "SEZ-2026-0006",
    registrationNumber: "TS09KL2468",
    performedBy: "Ravi Kumar",
    performedByRole: "PS",
    timestamp: "2026-02-01T09:12:34Z",
    metadata: { docs: "rcCopy, vehiclePhotos" },
  },
  {
    id: "al7",
    type: "notice_recorded",
    title: "Notice recorded",
    description: "Registered Post notice sent for SEZ-2026-0001 (TS09EA1234)",
    seizureId: "s1",
    seizureNumber: "SEZ-2026-0001",
    registrationNumber: "TS09EA1234",
    performedBy: "Ravi Kumar",
    performedByRole: "PS",
    timestamp: "2026-02-05T10:00:00Z",
    metadata: { noticeType: "registered_post", noticeNumber: "RP/2026/001" },
  },
  {
    id: "al8",
    type: "csv_import",
    title: "Bulk CSV import",
    description: "1 vehicle imported via CSV: TS12CD8602",
    performedBy: "Ravi Kumar",
    performedByRole: "PS",
    timestamp: "2026-02-10T14:20:00Z",
    metadata: { count: "1", source: "csv" },
  },
  {
    id: "al9",
    type: "doc_upload",
    title: "Documents uploaded",
    description: "Seizure memo uploaded for TS12CD8602",
    seizureId: "s14",
    seizureNumber: "SEZ-2026-0014",
    registrationNumber: "TS12CD8602",
    performedBy: "Ravi Kumar",
    performedByRole: "PS",
    timestamp: "2026-02-10T14:35:00Z",
    metadata: { docs: "seizureMemo" },
  },
]

// -----------------------------------------------------------------------
// Store
// -----------------------------------------------------------------------

export class MockStore {
  async login(creds: {
    employeeId: string
    password: string
  }): Promise<AuthSession> {
    await delay(MOCK_DELAY)
    const user = users.find((u) => u.employeeId === creds.employeeId)
    if (!user || USER_PASSWORDS[creds.employeeId] !== creds.password)
      throw new Error("Invalid credentials")
    const session: AuthSession = {
      token: `svams_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      csrfToken: Math.random().toString(36).slice(2),
      user,
      expiresAt: new Date(Date.now() + 3600000).toISOString(),
    }
    return session
  }

  async getUser(id: string): Promise<User | undefined> {
    await delay(MOCK_DELAY)
    return users.find((u) => u.id === id)
  }

  async getUsers(): Promise<User[]> {
    await delay(MOCK_DELAY)
    return [...users]
  }

  // Vehicles
  async getVehicles(
    params?: VehicleFilters,
  ): Promise<PaginatedResponse<Vehicle>> {
    await delay(MOCK_DELAY)
    let result = [...vehicles]
    if (params?.search) {
      const q = params.search.toLowerCase()
      result = result.filter(
        (v) =>
          v.registrationNumber.toLowerCase().includes(q) ||
          v.make.toLowerCase().includes(q) ||
          v.model.toLowerCase().includes(q) ||
          v.ownerName.toLowerCase().includes(q),
      )
    }
    if (params?.vehicleType) {
      result = result.filter((v) => v.vehicleType === params.vehicleType)
    }
    if (params?.status) {
      let vehicleIds: string[]
      if (params.status === "eligible") {
        vehicleIds = seizures
          .filter((s) => s.eligibleForAuction)
          .map((s) => s.vehicleId)
      } else if (params.status === "auctioned") {
        vehicleIds = seizures
          .filter((s) => s.status === "auctioned" || s.status === "sold")
          .map((s) => s.vehicleId)
      } else if (params.status === "court_stay") {
        vehicleIds = seizures.filter((s) => s.courtStay).map((s) => s.vehicleId)
      } else {
        vehicleIds = seizures
          .filter((s) => s.status === params.status)
          .map((s) => s.vehicleId)
      }
      result = result.filter((v) => vehicleIds.includes(v.id))
    }
    if (params?.policeStation) {
      const stationVehicleIds = seizures
        .filter((s) => s.policeStation === params.policeStation)
        .map((s) => s.vehicleId)
      result = result.filter((v) => stationVehicleIds.includes(v.id))
    }
    const page = params?.page ?? 1
    const limit = params?.limit ?? 10
    const start = (page - 1) * limit
    const paginated = result.slice(start, start + limit)
    return {
      data: paginated,
      total: result.length,
      page,
      limit,
      totalPages: Math.ceil(result.length / limit),
    }
  }

  async getVehicle(id: string): Promise<Vehicle | undefined> {
    await delay(MOCK_DELAY)
    return vehicles.find((v) => v.id === id)
  }

  async getPSDashboardStats(): Promise<{
    totalSeized: number
    pendingNotices: number
    eligibleForAuction: number
    auctionedOrSold: number
    claimPeriodExpiring: number
    shoApprovalsPending: number
    courtStayActive: number
    totalValuation: number
  }> {
    await delay(MOCK_DELAY)
    const now = Date.now()
    const fourteenDays = 14 * 24 * 60 * 60 * 1000
    const activeSeizures = seizures.filter(
      (s) => s.status !== "auctioned" && s.status !== "sold",
    )
    const activeVehicleIds = activeSeizures.map((s) => s.vehicleId)
    return {
      totalSeized: seizures.length,
      pendingNotices: seizures.filter(
        (s) =>
          s.complianceNoticeCount < 3 &&
          s.status !== "auctioned" &&
          s.status !== "sold",
      ).length,
      eligibleForAuction: seizures.filter((s) => s.eligibleForAuction).length,
      auctionedOrSold: seizures.filter(
        (s) => s.status === "auctioned" || s.status === "sold",
      ).length,
      claimPeriodExpiring: seizures.filter((s) => {
        if (!s.claimPeriodEndDate) return false
        const ms = new Date(s.claimPeriodEndDate).getTime() - now
        return ms >= 0 && ms <= fourteenDays
      }).length,
      shoApprovalsPending: seizures.filter(
        (s) => s.status === "pending_approval",
      ).length,
      courtStayActive: seizures.filter(
        (s) => s.courtStay && s.status === "court_stay",
      ).length,
      totalValuation: vehicles
        .filter((v) => activeVehicleIds.includes(v.id))
        .reduce((sum, v) => sum + v.currentValue, 0),
    }
  }

  // Seizures
  async getSeizures(
    params?: PaginationParams,
  ): Promise<PaginatedResponse<Seizure>> {
    await delay(MOCK_DELAY)
    let result = [...seizures]
    const page = params?.page ?? 1
    const limit = params?.limit ?? 10
    const start = (page - 1) * limit
    const paginated = result.slice(start, start + limit)
    return {
      data: paginated,
      total: result.length,
      page,
      limit,
      totalPages: Math.ceil(result.length / limit),
    }
  }

  async getSeizure(id: string): Promise<Seizure | undefined> {
    await delay(MOCK_DELAY)
    return seizures.find((s) => s.id === id)
  }

  async createSeizure(data: Partial<Seizure>): Promise<Seizure> {
    await delay(MOCK_DELAY)
    const seizure: Seizure = {
      id: `s${seizures.length + 1}`,
      seizureNumber: `SEZ-2026-${String(seizures.length + 1).padStart(4, "0")}`,
      status: "draft",
      documents: [],
      notices: [],
      complianceNoticeCount: 0,
      eligibleForAuction: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...data,
    } as Seizure
    seizures.push(seizure)
    // auto-log
    activityLog.unshift({
      id: `al${activityLog.length + 1}`,
      type: "manual_seizure",
      title: "New seizure registered",
      description: `Vehicle ${(data as any).vehicle?.registrationNumber ?? "—"} registered`,
      seizureId: seizure.id,
      seizureNumber: seizure.seizureNumber,
      registrationNumber: (data as any).vehicle?.registrationNumber,
      performedBy: (data as any).seizedByName ?? "Officer",
      performedByRole: "PS",
      timestamp: new Date().toISOString(),
    })
    return seizure
  }

  async updateSeizure(id: string, data: Partial<Seizure>): Promise<Seizure> {
    await delay(MOCK_DELAY)
    const idx = seizures.findIndex((s) => s.id === id)
    if (idx === -1) throw new Error("Seizure not found")
    seizures[idx] = {
      ...seizures[idx],
      ...data,
      updatedAt: new Date().toISOString(),
    }
    return seizures[idx]
  }

  // Notices
  async getNotices(seizureId: string): Promise<Notice[]> {
    await delay(MOCK_DELAY)
    return notices.filter((n) => n.seizureId === seizureId)
  }

  async createNotice(data: Partial<Notice>): Promise<Notice> {
    await delay(MOCK_DELAY)
    const notice: Notice = {
      id: `n${notices.length + 1}`,
      noticeType: "registered_post",
      status: "pending",
      attempts: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...data,
    } as Notice
    notices.push(notice)
    return notice
  }

  async updateNotice(id: string, data: Partial<Notice>): Promise<Notice> {
    await delay(MOCK_DELAY)
    const idx = notices.findIndex((n) => n.id === id)
    if (idx === -1) throw new Error("Notice not found")
    notices[idx] = {
      ...notices[idx],
      ...data,
      updatedAt: new Date().toISOString(),
    }
    return notices[idx]
  }

  // Lots
  async getLots(
    params?: PaginationParams,
  ): Promise<PaginatedResponse<AuctionLot>> {
    await delay(MOCK_DELAY)
    let result = [...lots]
    const page = params?.page ?? 1
    const limit = params?.limit ?? 10
    const start = (page - 1) * limit
    const paginated = result.slice(start, start + limit)
    return {
      data: paginated,
      total: result.length,
      page,
      limit,
      totalPages: Math.ceil(result.length / limit),
    }
  }

  async getLot(id: string): Promise<AuctionLot | undefined> {
    await delay(MOCK_DELAY)
    return lots.find((l) => l.id === id)
  }

  async createLot(data: Partial<AuctionLot>): Promise<AuctionLot> {
    await delay(MOCK_DELAY)
    const lot: AuctionLot = {
      id: `lot${lots.length + 1}`,
      lotNumber: `LOT-2026-${String(lots.length + 1).padStart(3, "0")}`,
      status: "draft",
      currentBid: 0,
      minBid: 0,
      vehicleIds: [],
      vehicles: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...data,
    } as AuctionLot
    lots.push(lot)
    return lot
  }

  async updateLot(id: string, data: Partial<AuctionLot>): Promise<AuctionLot> {
    await delay(MOCK_DELAY)
    const idx = lots.findIndex((l) => l.id === id)
    if (idx === -1) throw new Error("Lot not found")
    lots[idx] = { ...lots[idx], ...data, updatedAt: new Date().toISOString() }
    return lots[idx]
  }

  // Bids
  async getBids(lotId: string): Promise<Bid[]> {
    await delay(MOCK_DELAY)
    return bids.filter((b) => b.lotId === lotId)
  }

  async placeBid(data: Partial<Bid>): Promise<Bid> {
    await delay(MOCK_DELAY)
    const bid: Bid = {
      id: `b${bids.length + 1}`,
      status: "active",
      isAutoBid: false,
      placedAt: new Date().toISOString(),
      ...data,
    } as Bid
    bids.push(bid)
    const lot = lots.find((l) => l.id === bid.lotId)
    if (lot) {
      lot.currentBid = bid.amount
      lot.currentBidderId = bid.bidderId
      lot.currentBidderName = bid.bidderName
      lot.updatedAt = new Date().toISOString()
    }
    return bid
  }

  // Notice Rules
  async getNoticeRules(): Promise<NoticeRule[]> {
    await delay(MOCK_DELAY)
    return [...noticeRules]
  }

  async updateNoticeRule(
    id: string,
    data: Partial<NoticeRule>,
  ): Promise<NoticeRule> {
    await delay(MOCK_DELAY)
    const idx = noticeRules.findIndex((r) => r.id === id)
    if (idx === -1) throw new Error("Notice rule not found")
    noticeRules[idx] = {
      ...noticeRules[idx],
      ...data,
      updatedAt: new Date().toISOString(),
    }
    return noticeRules[idx]
  }

  // Audit Logs
  async getAuditLogs(
    params?: PaginationParams,
  ): Promise<PaginatedResponse<AuditLog>> {
    await delay(MOCK_DELAY)
    const page = params?.page ?? 1
    const limit = params?.limit ?? 10
    const start = (page - 1) * limit
    const paginated = auditLogs.slice(start, start + limit)
    return {
      data: paginated,
      total: auditLogs.length,
      page,
      limit,
      totalPages: Math.ceil(auditLogs.length / limit),
    }
  }

  async addAuditLog(data: Partial<AuditLog>): Promise<AuditLog> {
    await delay(MOCK_DELAY)
    const log: AuditLog = {
      id: `al${auditLogs.length + 1}`,
      createdAt: new Date().toISOString(),
      severity: "info",
      ...data,
    } as AuditLog
    auditLogs.push(log)
    return log
  }

  // Notifications
  async getNotifications(recipientRole?: RoleCode): Promise<Notification[]> {
    await delay(MOCK_DELAY)
    if (recipientRole)
      return notifications.filter((n) => n.recipientRole === recipientRole)
    return [...notifications]
  }

  async createNotification(data: Partial<Notification>): Promise<Notification> {
    await delay(MOCK_DELAY)
    const notif: Notification = {
      id: `nt${notifications.length + 1}`,
      read: false,
      createdAt: new Date().toISOString(),
      ...data,
    } as Notification
    notifications.push(notif)
    return notif
  }

  async markNotificationRead(id: string): Promise<void> {
    await delay(MOCK_DELAY)
    const n = notifications.find((x) => x.id === id)
    if (n) n.read = true
  }

  // ── Vehicle Condition ────────────────────────────────────────────────

  async getVehicleCondition(
    seizureId: string,
  ): Promise<VehicleConditionRecord | undefined> {
    await delay(MOCK_DELAY)
    return vehicleConditions.find((c) => c.seizureId === seizureId)
  }

  async createVehicleCondition(
    data: VehicleConditionCreateInput & { recordedBy: string },
  ): Promise<VehicleConditionRecord> {
    await delay(MOCK_DELAY)
    const existing = vehicleConditions.findIndex(
      (c) => c.seizureId === data.seizureId,
    )
    const record: VehicleConditionRecord = {
      id:
        existing >= 0
          ? vehicleConditions[existing].id
          : `vc${vehicleConditions.length + 1}`,
      recordedAt: new Date().toISOString(),
      ...data,
    }
    if (existing >= 0) {
      vehicleConditions[existing] = record
    } else {
      vehicleConditions.push(record)
    }
    return record
  }

  async updateVehicleCondition(
    conditionId: string,
    data: Partial<VehicleConditionRecord>,
  ): Promise<VehicleConditionRecord> {
    await delay(MOCK_DELAY)
    const idx = vehicleConditions.findIndex((c) => c.id === conditionId)
    if (idx === -1) throw new Error("Condition record not found")
    vehicleConditions[idx] = { ...vehicleConditions[idx], ...data }
    return vehicleConditions[idx]
  }

  // ── Claim Period ─────────────────────────────────────────────────────

  async startClaimPeriod(seizureId: string): Promise<Seizure> {
    await delay(MOCK_DELAY)
    const idx = seizures.findIndex((s) => s.id === seizureId)
    if (idx === -1) throw new Error("Seizure not found")
    const start = new Date().toISOString()
    const end = new Date(
      Date.now() + systemConfig.claimPeriodDays * 86400000,
    ).toISOString()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const s = seizures[idx] as any
    s.claimPeriodStatus = "active"
    s.claimPeriodStartDate = start
    s.claimPeriodEndDate = end
    s.updatedAt = new Date().toISOString()
    return seizures[idx]
  }

  async waiveClaimPeriod(
    seizureId: string,
    reason: string,
    approvedBy: string,
  ): Promise<Seizure> {
    await delay(MOCK_DELAY)
    const idx = seizures.findIndex((s) => s.id === seizureId)
    if (idx === -1) throw new Error("Seizure not found")
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const s = seizures[idx] as any
    s.claimPeriodStatus = "waived"
    s.claimWaiverReason = reason
    s.claimWaiverApprovedBy = approvedBy
    s.updatedAt = new Date().toISOString()
    return seizures[idx]
  }

  // ── Court Stays ──────────────────────────────────────────────────────

  async getCourtStays(
    filters?: CourtStayFilters,
  ): Promise<PaginatedResponse<CourtStay>> {
    await delay(MOCK_DELAY)
    let result = [...courtStays]
    if (filters?.status)
      result = result.filter((c) => c.status === filters.status)
    if (filters?.seizureId)
      result = result.filter((c) => c.seizureId === filters.seizureId)
    if (filters?.lotId) result = result.filter((c) => c.lotId === filters.lotId)
    if (filters?.search) {
      const q = filters.search.toLowerCase()
      result = result.filter(
        (c) =>
          c.caseNumber.toLowerCase().includes(q) ||
          c.courtName.toLowerCase().includes(q),
      )
    }
    const page = filters?.page ?? 1
    const limit = filters?.limit ?? 20
    const start = (page - 1) * limit
    return {
      data: result.slice(start, start + limit),
      total: result.length,
      page,
      limit,
      totalPages: Math.ceil(result.length / limit),
    }
  }

  async createCourtStay(
    data: CourtStayCreateInput & { recordedBy: string },
  ): Promise<CourtStay> {
    await delay(MOCK_DELAY)
    const stay: CourtStay = {
      id: `cs${courtStays.length + 1}`,
      status: "active",
      recordedAt: new Date().toISOString(),
      ...data,
    }
    courtStays.push(stay)
    // mark seizure with court stay
    const szIdx = seizures.findIndex((s) => s.id === data.seizureId)
    if (szIdx >= 0) {
      seizures[szIdx].courtStay = true
      seizures[szIdx].courtStayDetails =
        `${data.courtName} — ${data.caseNumber}`
    }
    // place lot on hold if lotId provided
    if (data.lotId) {
      const lotIdx = lots.findIndex((l) => l.id === data.lotId)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if (lotIdx >= 0) (lots[lotIdx] as any).courtHold = true
    }
    return stay
  }

  async vacateCourtStay(
    stayId: string,
    vacateReason: string,
    vacatedBy: string,
  ): Promise<CourtStay> {
    await delay(MOCK_DELAY)
    const idx = courtStays.findIndex((c) => c.id === stayId)
    if (idx === -1) throw new Error("Court stay not found")
    courtStays[idx] = {
      ...courtStays[idx],
      status: "vacated",
      vacatedAt: new Date().toISOString(),
      vacatedBy,
      vacateReason,
    }
    return courtStays[idx]
  }

  async placeLotOnCourtHold(
    lotId: string,
    stayId: string,
  ): Promise<AuctionLot> {
    await delay(MOCK_DELAY)
    const idx = lots.findIndex((l) => l.id === lotId)
    if (idx === -1) throw new Error("Lot not found")
    const stay = courtStays.find((c) => c.id === stayId)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const lot = lots[idx] as any
    lot.courtHold = true
    lot.courtHoldReason = stay
      ? `${stay.courtName} — ${stay.caseNumber}`
      : "Court order"
    lot.courtHoldPlacedAt = new Date().toISOString()
    lot.confirmationStatus = "held_by_court"
    lot.updatedAt = new Date().toISOString()
    return lots[idx]
  }

  async releaseLotFromCourtHold(
    lotId: string,
    resolution: "confirm_winner" | "cancel_and_relist",
  ): Promise<AuctionLot> {
    await delay(MOCK_DELAY)
    const idx = lots.findIndex((l) => l.id === lotId)
    if (idx === -1) throw new Error("Lot not found")
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const lot = lots[idx] as any
    lot.courtHold = false
    lot.courtHoldReason = undefined
    if (resolution === "confirm_winner") {
      lot.confirmationStatus = "confirmed"
      lot.status = "sold"
    } else {
      lot.confirmationStatus = "cancelled"
      lot.status = "cancelled"
    }
    lot.updatedAt = new Date().toISOString()
    return lots[idx]
  }

  // ── Atomic Bid (B1 + B2) ─────────────────────────────────────────────

  async placeBidAtomic(
    lotId: string,
    bidderId: string,
    amount: number,
    opts?: { isProxy?: boolean },
  ): Promise<BidResult> {
    await delay(MOCK_DELAY)
    const lot = lots.find((l) => l.id === lotId)
    if (!lot) return { success: false, reason: "LOT_NOT_FOUND" }
    if (lot.status !== "live") return { success: false, reason: "LOT_NOT_LIVE" }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((lot as any).courtHold) return { success: false, reason: "COURT_HOLD" }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const hardClose = (lot as any).hardCloseTime
    if (hardClose && new Date() >= new Date(hardClose))
      return { success: false, reason: "HARD_CLOSED" }

    // Rate limit check
    if (!opts?.isProxy) {
      const last = lastBidTimestamp[bidderId] ?? 0
      if (Date.now() - last < systemConfig.bidRateLimitMs)
        return { success: false, reason: "RATE_LIMITED" }
    }

    const currentHighestBid = bids
      .filter((b) => b.lotId === lotId)
      .sort((a, b) => b.amount - a.amount)[0]
    const currentHighest = currentHighestBid?.amount ?? lot.startingBid
    const minNext = currentHighest + lot.bidIncrement

    if (amount < minNext)
      return {
        success: false,
        reason: "BELOW_MIN_INCREMENT",
        minimumRequired: minNext,
      }
    if (currentHighestBid?.bidderId === bidderId)
      return { success: false, reason: "SELF_OUTBID" }

    const bidder = users.find((u) => u.id === bidderId)
    const bid: Bid = {
      id: `b${bids.length + 1}`,
      lotId,
      bidderId,
      bidderName: bidder?.name ?? "Unknown",
      amount,
      status: "winning",
      isAutoBid: opts?.isProxy ?? false,
      placedAt: new Date().toISOString(),
    }
    bids.push(bid)
    // mark previous winning bid as outbid
    if (currentHighestBid) {
      const prevIdx = bids.findIndex((b) => b.id === currentHighestBid.id)
      if (prevIdx >= 0) bids[prevIdx].status = "outbid"
    }

    lot.currentBid = amount
    lot.currentBidderId = bidderId
    lot.currentBidderName = bidder?.name ?? "Unknown"
    lot.updatedAt = new Date().toISOString()

    // Anti-sniping extension
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const extLot = lot as any
    let extensionApplied = false
    let newEndDate: string | undefined
    const extCount: number = extLot.extensionCount ?? 0
    const maxExt: number = extLot.maxExtensions ?? systemConfig.maxExtensions
    const windowMin: number =
      extLot.autoExtendWindowMinutes ?? systemConfig.autoExtendWindowMinutes
    const extMin: number =
      extLot.autoExtendMinutes ?? systemConfig.autoExtendMinutes
    const endMs = new Date(lot.endDate).getTime()
    const windowStart = endMs - windowMin * 60000
    if (Date.now() >= windowStart && extCount < maxExt) {
      const newEnd = new Date(endMs + extMin * 60000).toISOString()
      lot.endDate = newEnd
      extLot.extensionCount = extCount + 1
      extensionApplied = true
      newEndDate = newEnd
    }

    lastBidTimestamp[bidderId] = Date.now()

    // Resolve proxy bids
    await this._resolveAutoBids(lotId, 0)

    return {
      success: true,
      bid,
      newMinimum: amount + lot.bidIncrement,
      extensionApplied,
      newEndDate,
    }
  }

  private async _resolveAutoBids(lotId: string, depth: number): Promise<void> {
    if (depth > 10) return
    const lot = lots.find((l) => l.id === lotId)
    if (!lot) return
    const activeBids = autoBids
      .filter((a) => a.lotId === lotId && a.isActive)
      .sort((a, b) =>
        b.maxAmount !== a.maxAmount
          ? b.maxAmount - a.maxAmount
          : new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      )
    const currentHighest = bids
      .filter((b) => b.lotId === lotId)
      .sort((a, b) => b.amount - a.amount)[0]
    if (!currentHighest) return
    for (const auto of activeBids) {
      if (currentHighest.bidderId === auto.bidderId) break
      const minNext = currentHighest.amount + lot.bidIncrement
      if (auto.maxAmount >= minNext) {
        await this.placeBidAtomic(lotId, auto.bidderId, minNext, {
          isProxy: true,
        })
        auto.lastExecutedAt = new Date().toISOString()
        break
      }
    }
  }

  // ── Auto-Bid ──────────────────────────────────────────────────────────

  async getAutoBid(
    lotId: string,
    bidderId: string,
  ): Promise<AutoBidConfig | undefined> {
    await delay(MOCK_DELAY)
    return autoBids.find(
      (a) => a.lotId === lotId && a.bidderId === bidderId && a.isActive,
    )
  }

  async setAutoBid(
    lotId: string,
    bidderId: string,
    maxAmount: number,
  ): Promise<AutoBidConfig> {
    await delay(MOCK_DELAY)
    const existing = autoBids.findIndex(
      (a) => a.lotId === lotId && a.bidderId === bidderId,
    )
    if (existing >= 0) {
      autoBids[existing].maxAmount = maxAmount
      autoBids[existing].isActive = true
      return autoBids[existing]
    }
    const config: AutoBidConfig = {
      id: `ab${autoBids.length + 1}`,
      lotId,
      bidderId,
      maxAmount,
      createdAt: new Date().toISOString(),
      isActive: true,
    }
    autoBids.push(config)
    return config
  }

  async cancelAutoBid(lotId: string, bidderId: string): Promise<void> {
    await delay(MOCK_DELAY)
    const idx = autoBids.findIndex(
      (a) => a.lotId === lotId && a.bidderId === bidderId,
    )
    if (idx >= 0) autoBids[idx].isActive = false
  }

  // ── EMD Refunds ───────────────────────────────────────────────────────

  async getEMDRefunds(
    filters?: EMDRefundFilters,
  ): Promise<PaginatedResponse<EMDRefund>> {
    await delay(MOCK_DELAY)
    let result = [...emdRefunds]
    if (filters?.status)
      result = result.filter((r) => r.status === filters.status)
    if (filters?.lotId) result = result.filter((r) => r.lotId === filters.lotId)
    if (filters?.bidderId)
      result = result.filter((r) => r.bidderId === filters.bidderId)
    if (filters?.search) {
      const q = filters.search.toLowerCase()
      result = result.filter(
        (r) =>
          r.bidderName.toLowerCase().includes(q) ||
          r.lotId.toLowerCase().includes(q) ||
          (r.utrNumber ?? "").toLowerCase().includes(q),
      )
    }
    const page = filters?.page ?? 1
    const limit = filters?.limit ?? 20
    const start = (page - 1) * limit
    return {
      data: result.slice(start, start + limit),
      total: result.length,
      page,
      limit,
      totalPages: Math.ceil(result.length / limit),
    }
  }

  async initiateRefund(
    refundId: string,
    initiatedBy: string,
  ): Promise<EMDRefund> {
    await delay(MOCK_DELAY)
    const idx = emdRefunds.findIndex((r) => r.id === refundId)
    if (idx === -1) throw new Error("Refund not found")
    emdRefunds[idx].status = "initiated"
    emdRefunds[idx].initiatedAt = new Date().toISOString()
    emdRefunds[idx].initiatedBy = initiatedBy
    return emdRefunds[idx]
  }

  async completeRefund(
    refundId: string,
    utrNumber: string,
  ): Promise<EMDRefund> {
    await delay(MOCK_DELAY)
    const idx = emdRefunds.findIndex((r) => r.id === refundId)
    if (idx === -1) throw new Error("Refund not found")
    emdRefunds[idx].status = "completed"
    emdRefunds[idx].completedAt = new Date().toISOString()
    emdRefunds[idx].utrNumber = utrNumber
    return emdRefunds[idx]
  }

  async failRefund(
    refundId: string,
    failureReason: string,
  ): Promise<EMDRefund> {
    await delay(MOCK_DELAY)
    const idx = emdRefunds.findIndex((r) => r.id === refundId)
    if (idx === -1) throw new Error("Refund not found")
    emdRefunds[idx].status = "failed"
    emdRefunds[idx].failureReason = failureReason
    return emdRefunds[idx]
  }

  async forfeitEMD(
    refundId: string,
    forfeitReason: string,
  ): Promise<EMDRefund> {
    await delay(MOCK_DELAY)
    const idx = emdRefunds.findIndex((r) => r.id === refundId)
    if (idx === -1) throw new Error("Refund not found")
    emdRefunds[idx].status = "forfeited"
    emdRefunds[idx].forfeitReason = forfeitReason
    return emdRefunds[idx]
  }

  // ── Sale Confirmations ────────────────────────────────────────────────

  async getSaleConfirmations(
    filters?: SaleConfirmationFilters,
  ): Promise<PaginatedResponse<SaleConfirmation>> {
    await delay(MOCK_DELAY)
    let result = [...saleConfirmations]
    if (filters?.paymentStatus)
      result = result.filter((s) => s.paymentStatus === filters.paymentStatus)
    if (filters?.lotId) result = result.filter((s) => s.lotId === filters.lotId)
    // mock: check for overdue
    const now = new Date()
    result.forEach((sc) => {
      if (
        sc.paymentStatus === "pending" &&
        now > new Date(sc.paymentDeadline)
      ) {
        sc.paymentStatus = "overdue"
      }
    })
    const page = filters?.page ?? 1
    const limit = filters?.limit ?? 20
    const start = (page - 1) * limit
    return {
      data: result.slice(start, start + limit),
      total: result.length,
      page,
      limit,
      totalPages: Math.ceil(result.length / limit),
    }
  }

  async markSalePaid(
    confirmationId: string,
    utrNumber: string,
    amount: number,
  ): Promise<SaleConfirmation> {
    await delay(MOCK_DELAY)
    const idx = saleConfirmations.findIndex((s) => s.id === confirmationId)
    if (idx === -1) throw new Error("Sale confirmation not found")
    saleConfirmations[idx].paymentStatus = "paid"
    saleConfirmations[idx].paidAt = new Date().toISOString()
    saleConfirmations[idx].paidAmount = amount
    saleConfirmations[idx].utrNumber = utrNumber
    return saleConfirmations[idx]
  }

  async handleDefault(
    confirmationId: string,
    action: "offered_to_h2" | "relisted" | "cancelled",
  ): Promise<SaleConfirmation> {
    await delay(MOCK_DELAY)
    const idx = saleConfirmations.findIndex((s) => s.id === confirmationId)
    if (idx === -1) throw new Error("Sale confirmation not found")
    saleConfirmations[idx].paymentStatus = "defaulted"
    saleConfirmations[idx].defaultedAt = new Date().toISOString()
    saleConfirmations[idx].defaultAction = action
    // forfeit winner EMD
    const winnerRefundIdx = emdRefunds.findIndex(
      (r) =>
        r.lotId === saleConfirmations[idx].lotId &&
        r.bidderId === saleConfirmations[idx].winnerBidderId,
    )
    if (winnerRefundIdx >= 0) {
      emdRefunds[winnerRefundIdx].status = "forfeited"
      emdRefunds[winnerRefundIdx].forfeitReason = "Payment default"
    }
    return saleConfirmations[idx]
  }

  // ── Watchlist ─────────────────────────────────────────────────────────

  async getWatchlist(bidderId: string): Promise<WatchlistItem[]> {
    await delay(MOCK_DELAY)
    return watchlist.filter((w) => w.bidderId === bidderId)
  }

  async addToWatchlist(
    bidderId: string,
    lotId: string,
  ): Promise<WatchlistItem> {
    await delay(MOCK_DELAY)
    const existing = watchlist.find(
      (w) => w.bidderId === bidderId && w.lotId === lotId,
    )
    if (existing) return existing
    const item: WatchlistItem = {
      id: `wl${watchlist.length + 1}`,
      bidderId,
      lotId,
      addedAt: new Date().toISOString(),
    }
    watchlist.push(item)
    return item
  }

  async removeFromWatchlist(bidderId: string, lotId: string): Promise<void> {
    await delay(MOCK_DELAY)
    const idx = watchlist.findIndex(
      (w) => w.bidderId === bidderId && w.lotId === lotId,
    )
    if (idx >= 0) watchlist.splice(idx, 1)
  }

  // ── System Config ─────────────────────────────────────────────────────

  async getSystemConfig(): Promise<SystemConfig> {
    await delay(MOCK_DELAY)
    return { ...systemConfig }
  }

  async updateSystemConfig(data: Partial<SystemConfig>): Promise<SystemConfig> {
    await delay(MOCK_DELAY)
    systemConfig = { ...systemConfig, ...data }
    return { ...systemConfig }
  }

  // ── Activity Log ──────────────────────────────────────────────────────

  async getActivityLog(limit = 50): Promise<ActivityLogEntry[]> {
    await delay(MOCK_DELAY)
    return activityLog.slice(0, limit)
  }

  async addActivityLog(
    entry: Omit<ActivityLogEntry, "id">,
  ): Promise<ActivityLogEntry> {
    await delay(0)
    const full: ActivityLogEntry = {
      ...entry,
      id: `al${activityLog.length + 1}`,
    }
    activityLog.unshift(full)
    return full
  }

  // ── Eligible Vehicles (updated rule) ──────────────────────────────────

  async getEligibleVehicles(): Promise<Seizure[]> {
    await delay(MOCK_DELAY)
    const activeStaySeizureIds = new Set(
      courtStays.filter((c) => c.status === "active").map((c) => c.seizureId),
    )
    return seizures.filter((s) => {
      if (activeStaySeizureIds.has(s.id)) return false
      if (s.courtStay) return false
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const ext = s as any
      const claimOk =
        !ext.claimPeriodStatus ||
        ext.claimPeriodStatus === "expired" ||
        ext.claimPeriodStatus === "waived"
      return s.complianceNoticeCount >= 3 && s.eligibleForAuction && claimOk
    })
  }
}

export const mockStore = new MockStore()
