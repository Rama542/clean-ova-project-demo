-- Cleanova — MySQL 8.0 schema + seed data
-- Run: mysql -u root -p < database/schema.sql

CREATE DATABASE IF NOT EXISTS cleanova_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE cleanova_db;

-- Customers sign in with Google. Phone is collected after sign-in (needed by staff on arrival).
CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  phone VARCHAR(20) NULL UNIQUE,
  avatar_url VARCHAR(500) NULL,
  google_uid VARCHAR(190) NOT NULL UNIQUE,
  fcm_token TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_phone (phone)
) ENGINE=InnoDB;

-- Staff are created by admins; they sign in with the Google account matching `email`.
CREATE TABLE IF NOT EXISTS staff (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  phone VARCHAR(20) NOT NULL,
  google_uid VARCHAR(190) NULL UNIQUE,
  status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  current_location_lat DECIMAL(10, 8) NULL,
  current_location_lng DECIMAL(11, 8) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_staff_status (status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS service_areas (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  pincode VARCHAR(10) NOT NULL UNIQUE,
  area_name VARCHAR(100) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_service_pincode (pincode, is_active)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS pricing (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  car_type ENUM('hatchback', 'sedan', 'suv') NOT NULL,
  service_type ENUM('normal', 'deep') NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_car_service (car_type, service_type)
) ENGINE=InnoDB;

-- job_status 'pending' = paid/awaiting dispatch (no staff yet).
CREATE TABLE IF NOT EXISTS bookings (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_code VARCHAR(20) NOT NULL UNIQUE,
  user_id BIGINT UNSIGNED NOT NULL,
  staff_id BIGINT UNSIGNED NULL,
  car_type ENUM('hatchback', 'sedan', 'suv') NOT NULL,
  service_type ENUM('normal', 'deep') NOT NULL,
  pincode VARCHAR(10) NOT NULL,
  address TEXT NOT NULL,
  booking_date DATE NOT NULL,
  time_slot VARCHAR(10) NOT NULL,
  total_amount DECIMAL(10, 2) NOT NULL,
  payment_status ENUM('pending', 'paid', 'refunded') NOT NULL DEFAULT 'pending',
  job_status ENUM('pending', 'assigned', 'in_progress', 'completed', 'cancelled') NOT NULL DEFAULT 'pending',
  start_otp VARCHAR(10) NULL,
  otp_verified_at TIMESTAMP NULL,
  razorpay_order_id VARCHAR(100) NULL UNIQUE,
  razorpay_payment_id VARCHAR(100) NULL,
  before_photos JSON NULL,
  after_photos JSON NULL,
  staff_remarks TEXT NULL,
  completed_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_bookings_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT fk_bookings_staff FOREIGN KEY (staff_id) REFERENCES staff (id) ON DELETE SET NULL,
  INDEX idx_conflict_check (staff_id, booking_date, time_slot, job_status),
  INDEX idx_customer_history (user_id, created_at),
  INDEX idx_slot_capacity (booking_date, time_slot, pincode)
) ENGINE=InnoDB;

-- Seed data
INSERT INTO service_areas (pincode, area_name) VALUES
  ('560067', 'Kadugodi'), ('560066', 'Whitefield'), ('560037', 'Marathahalli')
ON DUPLICATE KEY UPDATE area_name = VALUES(area_name);

INSERT INTO pricing (car_type, service_type, price) VALUES
  ('hatchback', 'normal', 299), ('hatchback', 'deep', 599),
  ('sedan', 'normal', 349),     ('sedan', 'deep', 699),
  ('suv', 'normal', 399),       ('suv', 'deep', 799)
ON DUPLICATE KEY UPDATE price = price;
