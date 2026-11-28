-- Migration 0002: Expand vehicle_type enum to 9 precise categories
-- and add vehicle_sub_category column to vehicles table.

-- Step 1: Rename the old enum so we can create a new one with the same name
ALTER TYPE vehicle_type RENAME TO vehicle_type_old;

-- Step 2: Create the new enum with all 9 types
CREATE TYPE vehicle_type AS ENUM (
  '2W',
  '3W',
  'LMV',
  'LGV',
  'MMV',
  'HMV',
  'Farm',
  'Construction',
  'Special'
);

-- Step 3: Migrate vehicles.vehicle_type column
--   Old values: '2W' → '2W', '4W' → 'LMV', 'Commercial' → 'HMV'
ALTER TABLE vehicles
  ALTER COLUMN vehicle_type TYPE vehicle_type
  USING (
    CASE vehicle_type::TEXT
      WHEN '2W'         THEN '2W'::vehicle_type
      WHEN '4W'         THEN 'LMV'::vehicle_type
      WHEN 'Commercial' THEN 'HMV'::vehicle_type
      ELSE 'LMV'::vehicle_type
    END
  );

-- Step 4: Migrate notice_rules.vehicle_type column
ALTER TABLE notice_rules
  ALTER COLUMN vehicle_type TYPE vehicle_type
  USING (
    CASE vehicle_type::TEXT
      WHEN '2W'         THEN '2W'::vehicle_type
      WHEN '4W'         THEN 'LMV'::vehicle_type
      WHEN 'Commercial' THEN 'HMV'::vehicle_type
      ELSE 'LMV'::vehicle_type
    END
  );

-- Step 5: Drop the old enum
DROP TYPE vehicle_type_old;

-- Step 6: Add vehicle_sub_category column
ALTER TABLE vehicles
  ADD COLUMN IF NOT EXISTS vehicle_sub_category TEXT;
