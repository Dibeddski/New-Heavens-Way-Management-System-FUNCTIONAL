-- NHWMS UI revision fields (tracker items marked Done)
-- Run this migration once against the existing MySQL database before using the
-- extended client/co-purchaser forms.

ALTER TABLE clients
  ADD COLUMN street_address VARCHAR(255) NULL,
  ADD COLUMN zip_code VARCHAR(10) NULL;

ALTER TABLE co_purchaser
  ADD COLUMN relation VARCHAR(80) NULL,
  ADD COLUMN birthdate DATE NULL,
  ADD COLUMN civil_status VARCHAR(40) NULL,
  ADD COLUMN province VARCHAR(120) NULL,
  ADD COLUMN city VARCHAR(120) NULL,
  ADD COLUMN barangay VARCHAR(120) NULL,
  ADD COLUMN street_address VARCHAR(255) NULL,
  ADD COLUMN zip_code VARCHAR(10) NULL;
