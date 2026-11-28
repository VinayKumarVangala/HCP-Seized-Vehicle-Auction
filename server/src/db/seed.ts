/**
 * SVAMS — Database Seed Script
 * Run: npx tsx src/db/seed.ts
 * Populates vehicles, collection records, and departments for local dev.
 */

import { db } from "./index.js"
import { departments, policeStations, vehicles } from "./schema/index.js"

async function seed() {
  console.log("Seeding departments...")
  await db.insert(departments).values([
    { code: "TRAFFIC", name: "Traffic" },
    { code: "LAW_AND_ORDER", name: "Law & Order" },
    { code: "ABANDONED", name: "Abandoned Vehicles" },
  ]).onConflictDoNothing()

  console.log("Seeding police stations...")
  await db.insert(policeStations).values([
    { stationCode: "HYD-CENTRAL", name: "Hyderabad Central", district: "Hyderabad", address: "Tank Bund Road, Hyderabad" },
    { stationCode: "HYD-SEC", name: "Secunderabad PS", district: "Medchal", address: "Rail Nilayam Road, Secunderabad" },
    { stationCode: "HYD-MADHAPUR", name: "Madhapur PS", district: "Ranga Reddy", address: "Road No. 36, Jubilee Hills, Hyderabad" },
    { stationCode: "HYD-LBNAGAR", name: "LB Nagar PS", district: "Ranga Reddy", address: "LB Nagar, Hyderabad" },
    { stationCode: "HYD-UPPAL", name: "Uppal PS", district: "Medchal", address: "Uppal, Hyderabad" },
  ]).onConflictDoNothing()

  console.log("Seeding vehicles (all 9 categories)...")
  await db.insert(vehicles).values([
    // ── Two-Wheelers (2W) ─────────────────────────────────────────
    {
      registrationNumber: "TS09EF8812", chassisNumber: "BAJ200900010001",
      engineNumber: "BJEN200900001", vehicleType: "2W", vehicleSubCategory: "Motorcycle",
      make: "Bajaj", model: "Pulsar 220F", year: 2020, color: "Black", fuelType: "Petrol",
      ownerName: "Ramesh Gupta", ownerAddress: "Banjarahills, Hyderabad",
      rcNumber: "RC0988812", rcExpiry: "2029-05-15", insuranceNumber: "INS09810001",
      insuranceExpiry: "2027-03-10", currentValue: "95000", vahanVerified: true,
    },
    {
      registrationNumber: "TS09GH2255", chassisNumber: "RE212100020001",
      engineNumber: "REEN212100001", vehicleType: "2W", vehicleSubCategory: "Motorcycle",
      make: "Royal Enfield", model: "Classic 350", year: 2021, color: "Gunmetal Grey",
      fuelType: "Petrol", ownerName: "Suresh Yadav", ownerAddress: "Secunderabad",
      rcNumber: "RC0952255", rcExpiry: "2030-08-20", insuranceNumber: "INS09810002",
      insuranceExpiry: "2027-11-05", currentValue: "165000", vahanVerified: true,
    },
    {
      registrationNumber: "TS10AB3366", chassisNumber: "HON221000030001",
      engineNumber: "HONEN221000001", vehicleType: "2W", vehicleSubCategory: "Scooter",
      make: "Honda", model: "Activa 6G", year: 2022, color: "Pearl White", fuelType: "Petrol",
      ownerName: "Anjali Reddy", ownerAddress: "Ameerpet, Hyderabad",
      rcNumber: "RC1033366", rcExpiry: "2031-03-10", insuranceNumber: "INS09810003",
      insuranceExpiry: "2027-05-20", currentValue: "72000", vahanVerified: true,
    },
    {
      registrationNumber: "TS12AB7700", chassisNumber: "OLA231200070001",
      engineNumber: "OLAEN231200001", vehicleType: "2W", vehicleSubCategory: "Electric Scooter",
      make: "Ola", model: "S1 Pro", year: 2023, color: "Matte Black", fuelType: "Electric",
      ownerName: "Pramod Hegde", ownerAddress: "Madhapur, Hyderabad",
      rcNumber: "RC1267700", rcExpiry: "2032-07-20", insuranceNumber: "INS09810007",
      insuranceExpiry: "2027-07-10", currentValue: "130000", vahanVerified: true,
    },
    // ── Three-Wheelers (3W) ─────────────────────────────────────────
    {
      registrationNumber: "TS09KL1144", chassisNumber: "BAJ191100110001",
      engineNumber: "BJEN191100001", vehicleType: "3W", vehicleSubCategory: "Auto Rickshaw",
      make: "Bajaj", model: "RE 4-Stroke", year: 2019, color: "Yellow", fuelType: "CNG",
      ownerName: "Ramaiah Auto", ownerAddress: "Secunderabad, Hyderabad",
      rcNumber: "RC0921144", rcExpiry: "2028-03-15", insuranceNumber: "INS09810011",
      insuranceExpiry: "2027-03-01", currentValue: "95000", vahanVerified: true,
    },
    {
      registrationNumber: "TS10MN2255", chassisNumber: "KIN221000120001",
      engineNumber: "KINEN221000001", vehicleType: "3W", vehicleSubCategory: "E-Rickshaw",
      make: "Kinetic", model: "Safar Smart", year: 2022, color: "Green", fuelType: "Electric",
      ownerName: "Prakash Verma", ownerAddress: "Himayatnagar, Hyderabad",
      rcNumber: "RC1012255", rcExpiry: "2031-10-08", insuranceNumber: "INS09810012",
      insuranceExpiry: "2027-06-18", currentValue: "145000", vahanVerified: true,
    },
    // ── Light Motor Vehicles (LMV) ──────────────────────────────────
    {
      registrationNumber: "TS09VW6699", chassisNumber: "MSZ180900160001",
      engineNumber: "MSZEN180900001", vehicleType: "LMV", vehicleSubCategory: "Hatchback",
      make: "Maruti Suzuki", model: "Alto K10", year: 2018, color: "Blue", fuelType: "Petrol",
      ownerName: "Priya Sharma", ownerAddress: "Madhapur, Hyderabad",
      rcNumber: "RC0956699", rcExpiry: "2027-05-10", insuranceNumber: "INS09810016",
      insuranceExpiry: "2027-04-15", currentValue: "220000", vahanVerified: true,
    },
    {
      registrationNumber: "TS12KL2255", chassisNumber: "HYU211200220001",
      engineNumber: "HYUEN211200001", vehicleType: "LMV", vehicleSubCategory: "SUV",
      make: "Hyundai", model: "Creta SX", year: 2021, color: "Black", fuelType: "Diesel",
      ownerName: "Pradeep Reddy", ownerAddress: "Kondapur, Hyderabad",
      rcNumber: "RC1262255", rcExpiry: "2030-01-25", insuranceNumber: "INS09810022",
      insuranceExpiry: "2027-06-30", currentValue: "1150000", vahanVerified: true,
    },
    {
      registrationNumber: "TS13PQ4477", chassisNumber: "MAH221300240001",
      engineNumber: "MAHEN221300001", vehicleType: "LMV", vehicleSubCategory: "SUV",
      make: "Mahindra", model: "Thar LX", year: 2022, color: "Rocky Beige", fuelType: "Diesel",
      ownerName: "Santosh Kumar", ownerAddress: "Gachibowli, Hyderabad",
      rcNumber: "RC1364477", rcExpiry: "2031-08-15", insuranceNumber: "INS09810024",
      insuranceExpiry: "2026-10-05", currentValue: "1550000", vahanVerified: true,
    },
    {
      registrationNumber: "TS13RS5588", chassisNumber: "TAT231300250001",
      engineNumber: "TATEN231300001", vehicleType: "LMV", vehicleSubCategory: "SUV",
      make: "Tata", model: "Nexon EV", year: 2023, color: "Flame Red", fuelType: "Electric",
      ownerName: "Venu Gopal", ownerAddress: "Madhapur, Hyderabad",
      rcNumber: "RC1365588", rcExpiry: "2032-04-20", insuranceNumber: "INS09810025",
      insuranceExpiry: "2027-02-10", currentValue: "1480000", vahanVerified: true,
    },
    // ── Light Goods Vehicles (LGV) ──────────────────────────────────
    {
      registrationNumber: "TS09EF1144", chassisNumber: "MAH190900310001",
      engineNumber: "MAHEN190900001", vehicleType: "LGV", vehicleSubCategory: "Pickup Truck",
      make: "Mahindra", model: "Bolero Pik-Up", year: 2019, color: "White", fuelType: "Diesel",
      ownerName: "Logistics Pvt Ltd", ownerAddress: "Gachibowli, Hyderabad",
      rcNumber: "RC0901144", rcExpiry: "2028-03-18", insuranceNumber: "INS09810031",
      insuranceExpiry: "2027-01-10", currentValue: "650000", vahanVerified: true,
    },
    {
      registrationNumber: "TS10GH2255", chassisNumber: "TAT201000320001",
      engineNumber: "TATEN201000001", vehicleType: "LGV", vehicleSubCategory: "Mini Truck",
      make: "Tata", model: "Ace Gold", year: 2020, color: "White", fuelType: "Petrol",
      ownerName: "Srinivasa Freight", ownerAddress: "Nacharam, Hyderabad",
      rcNumber: "RC1002255", rcExpiry: "2029-06-22", insuranceNumber: "INS09810032",
      insuranceExpiry: "2027-08-14", currentValue: "480000", vahanVerified: true,
    },
    // ── Medium Motor Vehicles (MMV) ─────────────────────────────────
    {
      registrationNumber: "TS09VW8811", chassisNumber: "FRC190900380001",
      engineNumber: "FRCEN190900001", vehicleType: "MMV", vehicleSubCategory: "Minibus",
      make: "Force", model: "Traveller 3350", year: 2019, color: "White", fuelType: "Diesel",
      ownerName: "City Tours Ltd", ownerAddress: "Banjarahills, Hyderabad",
      rcNumber: "RC0988811", rcExpiry: "2028-03-18", insuranceNumber: "INS09810038",
      insuranceExpiry: "2027-01-10", currentValue: "1250000", vahanVerified: true,
    },
    {
      registrationNumber: "TS10XY9922", chassisNumber: "TAT181000390001",
      engineNumber: "TATEN181000001", vehicleType: "MMV", vehicleSubCategory: "School Bus",
      make: "Tata", model: "Starbus 712", year: 2018, color: "Yellow", fuelType: "Diesel",
      ownerName: "Sunrise Academy", ownerAddress: "Gachibowli, Hyderabad",
      rcNumber: "RC1009922", rcExpiry: "2027-09-30", insuranceNumber: "INS09810039",
      insuranceExpiry: "2026-11-25", currentValue: "1850000", vahanVerified: false,
    },
    // ── Heavy Motor Vehicles (HMV) ──────────────────────────────────
    {
      registrationNumber: "TS09GH3366", chassisNumber: "TAT180900430001",
      engineNumber: "TATEN180900001", vehicleType: "HMV", vehicleSubCategory: "Heavy Truck",
      make: "Tata", model: "LPT 3118", year: 2018, color: "Red", fuelType: "Diesel",
      ownerName: "National Carriers", ownerAddress: "Hitech City, Hyderabad",
      rcNumber: "RC0953366", rcExpiry: "2027-03-18", insuranceNumber: "INS09810043",
      insuranceExpiry: "2027-01-10", currentValue: "3500000", vahanVerified: true,
    },
    {
      registrationNumber: "TS12PQ6699", chassisNumber: "BBZ201200460001",
      engineNumber: "BBZEN201200001", vehicleType: "HMV", vehicleSubCategory: "Tipper",
      make: "BharatBenz", model: "3523R Tipper", year: 2020, color: "Orange", fuelType: "Diesel",
      ownerName: "Deccan Construction", ownerAddress: "Kondapur, Hyderabad",
      rcNumber: "RC1266699", rcExpiry: "2029-04-20", insuranceNumber: "INS09810046",
      insuranceExpiry: "2027-12-10", currentValue: "3200000", vahanVerified: true,
    },
    // ── Farm Equipment (Farm) ───────────────────────────────────────
    {
      registrationNumber: "TS14TU8811", chassisNumber: "MAH181400480001",
      engineNumber: "MAHEN181400001", vehicleType: "Farm", vehicleSubCategory: "Tractor",
      make: "Mahindra", model: "575 DI XP Plus", year: 2018, color: "Red", fuelType: "Diesel",
      ownerName: "Ramaiah Farmers", ownerAddress: "Medchal, Hyderabad",
      rcNumber: "RC1448811", rcExpiry: "2027-03-18", insuranceNumber: "INS09810048",
      insuranceExpiry: "2027-01-10", currentValue: "580000", vahanVerified: true,
    },
    {
      registrationNumber: "TS15VW9922", chassisNumber: "JOD201500490001",
      engineNumber: "JODEN201500001", vehicleType: "Farm", vehicleSubCategory: "Tractor",
      make: "John Deere", model: "5075E", year: 2020, color: "Green", fuelType: "Diesel",
      ownerName: "Govinda Agro", ownerAddress: "Ibrahimpatnam, Hyderabad",
      rcNumber: "RC1559922", rcExpiry: "2029-06-22", insuranceNumber: "INS09810049",
      insuranceExpiry: "2027-08-14", currentValue: "820000", vahanVerified: false,
    },
    // ── Construction Equipment (Construction) ───────────────────────
    {
      registrationNumber: "TS09AB1234", chassisNumber: "JCB190900510001",
      engineNumber: "JCBEN190900001", vehicleType: "Construction", vehicleSubCategory: "JCB / Excavator",
      make: "JCB", model: "3DX Pro", year: 2019, color: "Yellow", fuelType: "Diesel",
      ownerName: "Deccan Infrastructure", ownerAddress: "Kukatpally, Hyderabad",
      rcNumber: "RC0911234", rcExpiry: "2028-03-18", insuranceNumber: "INS09810051",
      insuranceExpiry: "2027-01-10", currentValue: "3200000", vahanVerified: true,
    },
    {
      registrationNumber: "TS10CD5678", chassisNumber: "DYN181000520001",
      engineNumber: "DYNEN181000001", vehicleType: "Construction", vehicleSubCategory: "Road Roller",
      make: "Dynapac", model: "CA152PD", year: 2018, color: "Yellow", fuelType: "Diesel",
      ownerName: "Road Works Ltd", ownerAddress: "Gachibowli, Hyderabad",
      rcNumber: "RC1005678", rcExpiry: "2027-09-30", insuranceNumber: "INS09810052",
      insuranceExpiry: "2026-11-25", currentValue: "4500000", vahanVerified: false,
    },
    // ── Special Purpose (Special) ───────────────────────────────────
    {
      registrationNumber: "TS12GH3456", chassisNumber: "FRC211200540001",
      engineNumber: "FRCEN211200001", vehicleType: "Special", vehicleSubCategory: "Ambulance",
      make: "Force", model: "Trax ICU Ambulance", year: 2021, color: "White", fuelType: "Diesel",
      ownerName: "City Hospital Trust", ownerAddress: "Himayatnagar, Hyderabad",
      rcNumber: "RC1263456", rcExpiry: "2030-04-25", insuranceNumber: "INS09810054",
      insuranceExpiry: "2027-06-30", currentValue: "1850000", vahanVerified: true,
    },
    {
      registrationNumber: "TS13KL7890", chassisNumber: "FRC201300550001",
      engineNumber: "FRCEN201300001", vehicleType: "Special", vehicleSubCategory: "Hearse",
      make: "Force", model: "Traveller Hearse", year: 2020, color: "Black", fuelType: "Diesel",
      ownerName: "Final Journey Services", ownerAddress: "Secunderabad, Hyderabad",
      rcNumber: "RC1367890", rcExpiry: "2029-07-10", insuranceNumber: "INS09810055",
      insuranceExpiry: "2027-04-15", currentValue: "980000", vahanVerified: true,
    },
  ]).onConflictDoNothing()

  console.log("Seed complete.")
  process.exit(0)
}

seed().catch((err) => {
  console.error("Seed failed:", err)
  process.exit(1)
})
