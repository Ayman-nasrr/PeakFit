/*
  PeakFit Sports - SQL Server seed data
  Source: Task2/data.sql plus Section 7/8 demo setup from 007_008_backend_extensions.sql.
  Target: SQL Server Express. Run ONCE after PeakFit_SQLServer_01_Schema.sql.

  Important:
  - This script refuses to run if the main seed tables already contain rows.
  - The demo password_hash values imported for sample customers/admins are placeholders,
    not working login credentials. Create a real admin later through the SQL Server version
    of the backend bootstrap script, and register a fresh customer through the website.
  - The two audit/security tables remain empty until the corresponding application features
    are used (stock adjustments and password resets).
*/
USE [PeakFit_Sports];
SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    IF EXISTS (SELECT 1 FROM dbo.roles)
       OR EXISTS (SELECT 1 FROM dbo.categories)
       OR EXISTS (SELECT 1 FROM dbo.customers)
       OR EXISTS (SELECT 1 FROM dbo.products)
    BEGIN
        THROW 51000, 'Seed data was not inserted: one or more main tables already contain rows. Do not run this script twice.', 1;
    END;

    -- Compatibility fix: catalog.js selects products.created_at, but the original
    -- Section 2 schema does not define it. Add the column without disturbing existing rows.
    IF COL_LENGTH(N'dbo.products', N'created_at') IS NULL
    BEGIN
        ALTER TABLE dbo.products
        ADD created_at DATETIME2(0) NOT NULL
            CONSTRAINT DF_products_created_at DEFAULT (SYSDATETIME()) WITH VALUES;
    END;

    -- Section 2 sample data (preserved from the supplied data.sql).
SET IDENTITY_INSERT dbo.roles ON;
INSERT INTO dbo.roles (role_id, role_name, description) VALUES
  (1, 'Super Administrator', 'Full administrative access.'),
  (2, 'Catalog Manager', 'Creates and updates product listings.'),
  (3, 'Inventory Manager', 'Monitors stock quantities and product availability.'),
  (4, 'Order Manager', 'Reviews and updates order processing.'),
  (5, 'Fulfillment Manager', 'Coordinates packing and dispatch.'),
  (6, 'Customer Support', 'Handles customer questions and service requests.'),
  (7, 'Finance Manager', 'Reviews payments and revenue reports.'),
  (8, 'Content Manager', 'Maintains product descriptions and images.'),
  (9, 'Marketing Manager', 'Coordinates promotions and campaigns.'),
  (10, 'Security Auditor', 'Reviews administrative activity and access.');
SET IDENTITY_INSERT dbo.roles OFF;

SET IDENTITY_INSERT dbo.categories ON;
INSERT INTO dbo.categories (category_id, category_name, description, is_active) VALUES
  (1, 'Strength Training', 'Dumbbells, benches, bars and resistance equipment.', 1),
  (2, 'Cardio Equipment', 'Equipment for aerobic and endurance training.', 1),
  (3, 'Yoga and Flexibility', 'Mats, blocks, straps and flexibility accessories.', 1),
  (4, 'Football Gear', 'Football, goalkeeping and training gear.', 1),
  (5, 'Running Essentials', 'Shoes, hydration and running accessories.', 1),
  (6, 'Sportswear', 'Training tops, shorts and performance apparel.', 1),
  (7, 'Accessories', 'Bottles, bags, gloves and gym accessories.', 1),
  (8, 'Recovery and Mobility', 'Foam rollers and recovery tools.', 1),
  (9, 'Team Sports', 'Equipment for team training and practice.', 1),
  (10, 'Outdoor Fitness', 'Portable equipment for outdoor workouts.', 1);
SET IDENTITY_INSERT dbo.categories OFF;

SET IDENTITY_INSERT dbo.customers ON;
INSERT INTO dbo.customers (customer_id, full_name, email, password_hash, phone, created_at, is_active) VALUES
  (1, 'Ahmed Mahmoud', 'ahmed.mahmoud@example.com', '$2y$demo_hash_cust_01_not_a_real_password', '01010000001', '2026-01-03 10:15:00', 1),
  (2, 'Mona Ibrahim', 'mona.ibrahim@example.com', '$2y$demo_hash_cust_02_not_a_real_password', '01010000002', '2026-01-05 12:20:00', 1),
  (3, 'Youssef Ali', 'youssef.ali@example.com', '$2y$demo_hash_cust_03_not_a_real_password', '01010000003', '2026-01-07 15:40:00', 1),
  (4, 'Salma Mostafa', 'salma.mostafa@example.com', '$2y$demo_hash_cust_04_not_a_real_password', '01010000004', '2026-01-09 18:00:00', 1),
  (5, 'Omar Hassan', 'omar.hassan@example.com', '$2y$demo_hash_cust_05_not_a_real_password', '01010000005', '2026-01-12 09:25:00', 1),
  (6, 'Nada Khaled', 'nada.khaled@example.com', '$2y$demo_hash_cust_06_not_a_real_password', '01010000006', '2026-01-15 11:10:00', 1),
  (7, 'Karim Fathy', 'karim.fathy@example.com', '$2y$demo_hash_cust_07_not_a_real_password', '01010000007', '2026-01-19 14:35:00', 1),
  (8, 'Farida Adel', 'farida.adel@example.com', '$2y$demo_hash_cust_08_not_a_real_password', '01010000008', '2026-01-23 16:55:00', 1),
  (9, 'Adam Samir', 'adam.samir@example.com', '$2y$demo_hash_cust_09_not_a_real_password', '01010000009', '2026-02-02 13:05:00', 1),
  (10, 'Laila Tarek', 'laila.tarek@example.com', '$2y$demo_hash_cust_10_not_a_real_password', '01010000010', '2026-02-08 17:25:00', 1),
  (11, 'Ziad Nabil', 'ziad.nabil@example.com', '$2y$demo_hash_cust_11_not_a_real_password', '01010000011', '2026-02-11 10:45:00', 1),
  (12, 'Hana Emad', 'hana.emad@example.com', '$2y$demo_hash_cust_12_not_a_real_password', '01010000012', '2026-02-16 20:10:00', 1),
  (13, 'Mostafa Galal', 'mostafa.galal@example.com', '$2y$demo_hash_cust_13_not_a_real_password', '01010000013', '2026-02-21 08:30:00', 1),
  (14, 'Reem Wael', 'reem.wael@example.com', '$2y$demo_hash_cust_14_not_a_real_password', '01010000014', '2026-02-25 13:45:00', 1);
SET IDENTITY_INSERT dbo.customers OFF;

SET IDENTITY_INSERT dbo.shipping_methods ON;
INSERT INTO dbo.shipping_methods (shipping_method_id, method_name, fee, estimated_days, is_active) VALUES
  (1, 'Cairo Standard', 40.0, '2-3 business days', 1),
  (2, 'Cairo Express', 70.0, '1 business day', 1),
  (3, 'Alexandria Standard', 50.0, '2-4 business days', 1),
  (4, 'Alexandria Express', 85.0, '1-2 business days', 1),
  (5, 'Delta Standard', 55.0, '3-4 business days', 1),
  (6, 'Upper Egypt Standard', 80.0, '3-5 business days', 1),
  (7, 'Upper Egypt Express', 120.0, '2-3 business days', 1),
  (8, 'National Standard', 95.0, '3-6 business days', 1),
  (9, 'Cairo Same Day', 100.0, 'Same day', 1),
  (10, 'Pickup Point', 25.0, '1-3 business days', 1);
SET IDENTITY_INSERT dbo.shipping_methods OFF;

SET IDENTITY_INSERT dbo.admins ON;
INSERT INTO dbo.admins (admin_id, role_id, full_name, email, password_hash, is_active, created_at) VALUES
  (1, 1, 'Nour Hassan', 'nour.hassan@peakfit.example.com', '$2y$demo_hash_admin_01_not_a_real_password', 1, '2026-01-01 09:00:00'),
  (2, 2, 'Omar Adel', 'omar.adel@peakfit.example.com', '$2y$demo_hash_admin_02_not_a_real_password', 1, '2026-01-02 09:00:00'),
  (3, 3, 'Mariam Fathy', 'mariam.fathy@peakfit.example.com', '$2y$demo_hash_admin_03_not_a_real_password', 1, '2026-01-03 09:00:00'),
  (4, 4, 'Youssef Samir', 'youssef.samir@peakfit.example.com', '$2y$demo_hash_admin_04_not_a_real_password', 1, '2026-01-04 09:00:00'),
  (5, 5, 'Salma Tarek', 'salma.tarek@peakfit.example.com', '$2y$demo_hash_admin_05_not_a_real_password', 1, '2026-01-05 09:00:00'),
  (6, 6, 'Karim Mostafa', 'karim.mostafa@peakfit.example.com', '$2y$demo_hash_admin_06_not_a_real_password', 1, '2026-01-06 09:00:00'),
  (7, 7, 'Farida Hany', 'farida.hany@peakfit.example.com', '$2y$demo_hash_admin_07_not_a_real_password', 1, '2026-01-07 09:00:00'),
  (8, 8, 'Adam Nabil', 'adam.nabil@peakfit.example.com', '$2y$demo_hash_admin_08_not_a_real_password', 1, '2026-01-08 09:00:00'),
  (9, 9, 'Laila Emad', 'laila.emad@peakfit.example.com', '$2y$demo_hash_admin_09_not_a_real_password', 1, '2026-01-09 09:00:00'),
  (10, 10, 'Ziad Ashraf', 'ziad.ashraf@peakfit.example.com', '$2y$demo_hash_admin_10_not_a_real_password', 1, '2026-01-10 09:00:00');
SET IDENTITY_INSERT dbo.admins OFF;

SET IDENTITY_INSERT dbo.products ON;
INSERT INTO dbo.products (product_id, category_id, sku, product_name, description, brand, price, stock_quantity, image_url, product_status) VALUES
  (2001, 1, 'STR-DMB-10', 'Adjustable Dumbbell Pair', 'Pair of adjustable dumbbells for progressive strength training.', 'IronCore', 1299.0, 12, '/images/adjustable-dumbbells.jpg', 'Active'),
  (2002, 1, 'STR-BEN-01', 'Foldable Weight Bench', 'Compact foldable bench for home workouts.', 'PeakForm', 2199.0, 8, '/images/foldable-bench.jpg', 'Active'),
  (2003, 1, 'STR-BND-05', 'Resistance Band Set', 'Five resistance levels with carry pouch.', 'FlexLoop', 349.0, 35, '/images/resistance-bands.jpg', 'Active'),
  (2004, 2, 'CAR-ROP-01', 'Digital Jump Rope', 'Weighted handles and digital counter.', 'CardioPulse', 279.0, 9, '/images/digital-jump-rope.jpg', 'Active'),
  (2005, 2, 'CAR-STEP-02', 'Aerobic Step Platform', 'Non-slip platform for cardio circuits.', 'PeakForm', 899.0, 15, '/images/step-platform.jpg', 'Active'),
  (2006, 2, 'CAR-ROLR-03', 'Compact Ab Roller', 'Dual-wheel abdominal training roller.', 'CoreDrive', 399.0, 22, '/images/ab-roller.jpg', 'Active'),
  (2007, 3, 'YOG-MAT-06', '6mm Yoga Mat', 'Textured exercise mat with carrying strap.', 'CalmMove', 499.0, 28, '/images/yoga-mat.jpg', 'Active'),
  (2008, 3, 'YOG-BLK-02', 'Cork Yoga Block', 'Firm cork support block for stretching.', 'CalmMove', 229.0, 14, '/images/yoga-block.jpg', 'Active'),
  (2009, 3, 'YOG-STR-01', 'Stretching Strap', 'Adjustable strap for mobility sessions.', 'FlexLoop', 159.0, 45, '/images/stretch-strap.jpg', 'Active'),
  (2010, 4, 'FOT-BAL-05', 'Training Football Size 5', 'Durable training football for outdoor practice.', 'GoalLine', 649.0, 17, '/images/training-football.jpg', 'Active'),
  (2011, 4, 'FOT-GLO-08', 'Goalkeeper Gloves', 'Grip-focused gloves for training sessions.', 'GoalLine', 799.0, 7, '/images/goalkeeper-gloves.jpg', 'Active'),
  (2012, 4, 'FOT-CNE-20', 'Training Cone Set', 'Twenty bright cones for drills and agility.', 'GoalLine', 299.0, 38, '/images/training-cones.jpg', 'Active'),
  (2013, 5, 'RUN-BTL-07', 'Running Belt Bottle', 'Light running belt with a small water bottle.', 'StrideWay', 449.0, 10, '/images/running-belt.jpg', 'Active'),
  (2014, 5, 'RUN-SCK-03', 'Performance Running Socks', 'Breathable cushioned running socks.', 'StrideWay', 189.0, 32, '/images/running-socks.jpg', 'Active'),
  (2015, 5, 'RUN-VST-01', 'Reflective Running Vest', 'Lightweight reflective vest for outdoor runs.', 'StrideWay', 579.0, 6, '/images/running-vest.jpg', 'Active'),
  (2016, 6, 'APP-TSH-M', 'Dry-Fit Training T-Shirt', 'Quick-dry training shirt, medium size.', 'PeakFit Apparel', 399.0, 26, '/images/dryfit-shirt.jpg', 'Active'),
  (2017, 6, 'APP-SHT-L', 'Training Shorts Large', 'Lightweight shorts for gym and running.', 'PeakFit Apparel', 329.0, 31, '/images/training-shorts.jpg', 'Active'),
  (2018, 7, 'ACC-BTL-1L', '1L Sports Water Bottle', 'Reusable BPA-free sports bottle.', 'HydraSport', 249.0, 40, '/images/water-bottle.jpg', 'Active'),
  (2019, 7, 'ACC-GLV-02', 'Gym Training Gloves', 'Padded palm gloves with wrist support.', 'IronCore', 369.0, 13, '/images/gym-gloves.jpg', 'Active'),
  (2020, 8, 'REC-ROL-33', 'Foam Recovery Roller', 'Textured foam roller for post-workout recovery.', 'RecoverLab', 699.0, 11, '/images/foam-roller.jpg', 'Active'),
  (2021, 8, 'REC-BAL-01', 'Massage Ball Set', 'Two massage balls for targeted mobility work.', 'RecoverLab', 219.0, 24, '/images/massage-balls.jpg', 'Active'),
  (2022, 9, 'TMS-BIB-10', 'Training Bib Set', 'Ten lightweight bibs for team drills.', 'GoalLine', 499.0, 18, '/images/training-bibs.jpg', 'Active'),
  (2023, 10, 'OUT-STR-02', 'Portable Suspension Trainer', 'Portable bodyweight training strap kit.', 'OutdoorX', 1499.0, 5, '/images/suspension-trainer.jpg', 'Active'),
  (2024, 10, 'OUT-MAT-01', 'Outdoor Workout Mat', 'Durable mat for outdoor bodyweight exercises.', 'OutdoorX', 599.0, 16, '/images/outdoor-mat.jpg', 'Active');
SET IDENTITY_INSERT dbo.products OFF;

SET IDENTITY_INSERT dbo.addresses ON;
INSERT INTO dbo.addresses (address_id, customer_id, recipient_name, phone, city, area, street_address, postal_code, is_default) VALUES
  (1, 1, 'Ahmed Mahmoud', '01010000001', 'Minya', 'New Minya', 'Building 12, Street 4', '61519', 1),
  (2, 1, 'Ahmed Mahmoud', '01010000001', 'Minya', 'Central District', 'Apartment 6, El Gomhoria Street', '61511', 0),
  (3, 2, 'Mona Ibrahim', '01010000002', 'Cairo', 'Nasr City', 'Building 25, Abbas El Akkad', '11765', 1),
  (4, 2, 'Mona Ibrahim', '01010000002', 'Cairo', 'Heliopolis', 'Apartment 9, El Merghany Street', '11341', 0),
  (5, 3, 'Youssef Ali', '01010000003', 'Giza', 'Dokki', 'Building 7, Tahrir Street', '12611', 1),
  (6, 4, 'Salma Mostafa', '01010000004', 'Alexandria', 'Sidi Gaber', 'Apartment 3, Mostafa Kamel Street', '21615', 1),
  (7, 5, 'Omar Hassan', '01010000005', 'Assiut', 'East Assiut', 'Building 14, University Street', '71515', 1),
  (8, 5, 'Omar Hassan', '01010000005', 'Assiut', 'West Assiut', 'Apartment 5, El Nilo Street', '71511', 0),
  (9, 6, 'Nada Khaled', '01010000006', 'Cairo', 'Maadi', 'Building 8, Road 9', '11728', 1),
  (10, 7, 'Karim Fathy', '01010000007', 'Mansoura', 'El Galaa', 'Apartment 2, El Galaa Street', '35511', 1),
  (11, 8, 'Farida Adel', '01010000008', 'Tanta', 'El Bahr', 'Building 19, El Bahr Street', '31512', 1),
  (12, 9, 'Adam Samir', '01010000009', 'Luxor', 'East Bank', 'Apartment 4, Television Street', '85951', 1),
  (13, 10, 'Laila Tarek', '01010000010', 'Cairo', 'Shubra', 'Building 33, Rod El Farag', '11231', 1),
  (14, 11, 'Ziad Nabil', '01010000011', 'Minya', 'Mallawi', 'Apartment 7, El Corniche', '61611', 1),
  (15, 12, 'Hana Emad', '01010000012', 'Ismailia', 'El Sheikh Zayed', 'Building 6, 3rd District', '41511', 1);
SET IDENTITY_INSERT dbo.addresses OFF;

SET IDENTITY_INSERT dbo.carts ON;
INSERT INTO dbo.carts (cart_id, customer_id, cart_status, created_at, updated_at) VALUES
  (1, 1, 'Active', '2026-09-02 10:00:00', '2026-10-02 10:30:00'),
  (2, 2, 'Checked Out', '2026-09-03 10:00:00', '2026-10-03 10:30:00'),
  (3, 3, 'Checked Out', '2026-09-04 10:00:00', '2026-10-04 10:30:00'),
  (4, 4, 'Active', '2026-09-05 10:00:00', '2026-10-05 10:30:00'),
  (5, 5, 'Checked Out', '2026-09-06 10:00:00', '2026-10-06 10:30:00'),
  (6, 6, 'Checked Out', '2026-09-07 10:00:00', '2026-10-07 10:30:00'),
  (7, 7, 'Active', '2026-09-08 10:00:00', '2026-10-08 10:30:00'),
  (8, 8, 'Checked Out', '2026-09-09 10:00:00', '2026-10-09 10:30:00'),
  (9, 9, 'Checked Out', '2026-09-10 10:00:00', '2026-10-10 10:30:00'),
  (10, 10, 'Active', '2026-09-11 10:00:00', '2026-10-11 10:30:00'),
  (11, 11, 'Abandoned', '2026-09-12 10:00:00', '2026-10-12 10:30:00'),
  (12, 12, 'Active', '2026-09-13 10:00:00', '2026-10-13 10:30:00');
SET IDENTITY_INSERT dbo.carts OFF;

SET IDENTITY_INSERT dbo.cart_items ON;
INSERT INTO dbo.cart_items (cart_item_id, cart_id, product_id, quantity, added_at) VALUES
  (3001, 1, 2001, 1, '2026-10-01 12:00:00'),
  (3002, 2, 2004, 2, '2026-10-02 12:00:00'),
  (3003, 3, 2007, 3, '2026-10-03 12:00:00'),
  (3004, 4, 2010, 1, '2026-10-04 12:00:00'),
  (3005, 5, 2013, 2, '2026-10-05 12:00:00'),
  (3006, 6, 2016, 3, '2026-10-06 12:00:00'),
  (3007, 7, 2019, 1, '2026-10-07 12:00:00'),
  (3008, 8, 2022, 2, '2026-10-08 12:00:00'),
  (3009, 9, 2001, 3, '2026-10-09 12:00:00'),
  (3010, 10, 2004, 1, '2026-10-10 12:00:00'),
  (3011, 11, 2007, 2, '2026-10-11 12:00:00'),
  (3012, 12, 2010, 3, '2026-10-12 12:00:00'),
  (3013, 1, 2014, 1, '2026-10-13 12:00:00'),
  (3014, 2, 2017, 2, '2026-10-14 12:00:00'),
  (3015, 3, 2020, 3, '2026-10-15 12:00:00'),
  (3016, 4, 2023, 1, '2026-10-16 12:00:00'),
  (3017, 5, 2002, 2, '2026-10-17 12:00:00'),
  (3018, 6, 2005, 3, '2026-10-18 12:00:00'),
  (3019, 7, 2008, 1, '2026-10-19 12:00:00'),
  (3020, 8, 2011, 2, '2026-10-20 12:00:00'),
  (3021, 9, 2014, 3, '2026-10-01 12:00:00'),
  (3022, 10, 2017, 1, '2026-10-02 12:00:00'),
  (3023, 11, 2020, 2, '2026-10-03 12:00:00'),
  (3024, 12, 2023, 3, '2026-10-04 12:00:00');
SET IDENTITY_INSERT dbo.cart_items OFF;

SET IDENTITY_INSERT dbo.product_specifications ON;
INSERT INTO dbo.product_specifications (specification_id, product_id, spec_name, spec_value, display_order) VALUES
  (5001, 2001, 'Material', 'Steel and rubber', 1),
  (5002, 2001, 'Recommended use', 'Home training', 2),
  (5003, 2002, 'Material', 'Reinforced polymer', 1),
  (5004, 2002, 'Recommended use', 'Gym training', 2),
  (5005, 2003, 'Material', 'TPE blend', 1),
  (5006, 2003, 'Recommended use', 'Outdoor practice', 2),
  (5007, 2004, 'Material', 'Nylon blend', 1),
  (5008, 2004, 'Recommended use', 'Mobility and recovery', 2),
  (5009, 2005, 'Material', 'Polyester blend', 1),
  (5010, 2005, 'Recommended use', 'Home training', 2),
  (5011, 2006, 'Material', 'Steel and rubber', 1),
  (5012, 2006, 'Recommended use', 'Gym training', 2),
  (5013, 2007, 'Material', 'Reinforced polymer', 1),
  (5014, 2007, 'Recommended use', 'Outdoor practice', 2),
  (5015, 2008, 'Material', 'TPE blend', 1),
  (5016, 2008, 'Recommended use', 'Mobility and recovery', 2),
  (5017, 2009, 'Material', 'Nylon blend', 1),
  (5018, 2009, 'Recommended use', 'Home training', 2),
  (5019, 2010, 'Material', 'Polyester blend', 1),
  (5020, 2010, 'Recommended use', 'Gym training', 2),
  (5021, 2011, 'Material', 'Steel and rubber', 1),
  (5022, 2011, 'Recommended use', 'Outdoor practice', 2),
  (5023, 2012, 'Material', 'Reinforced polymer', 1),
  (5024, 2012, 'Recommended use', 'Mobility and recovery', 2),
  (5025, 2013, 'Material', 'TPE blend', 1),
  (5026, 2013, 'Recommended use', 'Home training', 2),
  (5027, 2014, 'Material', 'Nylon blend', 1),
  (5028, 2014, 'Recommended use', 'Gym training', 2),
  (5029, 2015, 'Material', 'Polyester blend', 1),
  (5030, 2015, 'Recommended use', 'Outdoor practice', 2),
  (5031, 2016, 'Material', 'Steel and rubber', 1),
  (5032, 2016, 'Recommended use', 'Mobility and recovery', 2),
  (5033, 2017, 'Material', 'Reinforced polymer', 1),
  (5034, 2017, 'Recommended use', 'Home training', 2),
  (5035, 2018, 'Material', 'TPE blend', 1),
  (5036, 2018, 'Recommended use', 'Gym training', 2),
  (5037, 2019, 'Material', 'Nylon blend', 1),
  (5038, 2019, 'Recommended use', 'Outdoor practice', 2),
  (5039, 2020, 'Material', 'Polyester blend', 1),
  (5040, 2020, 'Recommended use', 'Mobility and recovery', 2),
  (5041, 2021, 'Material', 'Steel and rubber', 1),
  (5042, 2021, 'Recommended use', 'Home training', 2),
  (5043, 2022, 'Material', 'Reinforced polymer', 1),
  (5044, 2022, 'Recommended use', 'Gym training', 2),
  (5045, 2023, 'Material', 'TPE blend', 1),
  (5046, 2023, 'Recommended use', 'Outdoor practice', 2),
  (5047, 2024, 'Material', 'Nylon blend', 1),
  (5048, 2024, 'Recommended use', 'Mobility and recovery', 2);
SET IDENTITY_INSERT dbo.product_specifications OFF;

SET IDENTITY_INSERT dbo.reviews ON;
INSERT INTO dbo.reviews (review_id, customer_id, product_id, rating, review_text, review_date) VALUES
  (4001, 1, 2001, 5, 'Solid build and useful for home workouts.', '2026-03-02 09:30:00'),
  (4002, 2, 2007, 4, 'Comfortable mat with good grip.', '2026-03-05 11:15:00'),
  (4003, 3, 2010, 5, 'Good ball for weekly practice.', '2026-03-09 18:20:00'),
  (4004, 4, 2016, 4, 'Breathable material and accurate sizing.', '2026-03-13 14:05:00'),
  (4005, 5, 2018, 5, 'Easy to clean and fits in my gym bag.', '2026-03-17 10:00:00'),
  (4006, 6, 2020, 4, 'Helpful texture for post-training recovery.', '2026-03-20 16:45:00'),
  (4007, 7, 2003, 5, 'Several resistance levels in one set.', '2026-03-22 13:25:00'),
  (4008, 8, 2012, 4, 'Useful for organizing agility drills.', '2026-03-25 17:10:00'),
  (4009, 9, 2014, 5, 'Comfortable socks for longer runs.', '2026-04-01 08:50:00'),
  (4010, 10, 2005, 4, 'Stable platform for cardio sessions.', '2026-04-04 12:40:00'),
  (4011, 11, 2019, 3, 'Good padding, though sizing is snug.', '2026-04-08 19:00:00'),
  (4012, 12, 2024, 4, 'Lightweight and easy to carry.', '2026-04-11 15:30:00'),
  (4013, 1, 2018, 5, 'The bottle cap seals securely.', '2026-04-15 10:20:00'),
  (4014, 2, 2009, 4, 'Useful for daily mobility work.', '2026-04-19 11:35:00'),
  (4015, 3, 2022, 5, 'Bright colors are easy to see on the field.', '2026-04-22 16:15:00'),
  (4016, 4, 2002, 4, 'Bench folds away to save space.', '2026-04-25 14:55:00'),
  (4017, 5, 2013, 3, 'Practical for short runs.', '2026-05-02 07:45:00'),
  (4018, 6, 2021, 5, 'Useful set for targeted recovery.', '2026-05-05 20:10:00');
SET IDENTITY_INSERT dbo.reviews OFF;

SET IDENTITY_INSERT dbo.orders ON;
INSERT INTO dbo.orders (order_id, customer_id, shipping_address_id, shipping_method_id, order_date, order_status, shipping_fee) VALUES
  (1001, 1, 1, 1, '2026-01-03 10:15:00', 'Delivered', 40.0),
  (1002, 2, 3, 2, '2026-01-10 11:15:00', 'Delivered', 70.0),
  (1003, 3, 5, 3, '2026-01-17 12:15:00', 'Shipped', 50.0),
  (1004, 4, 6, 4, '2026-02-03 13:15:00', 'Delivered', 85.0),
  (1005, 5, 7, 5, '2026-02-10 14:15:00', 'Processing', 55.0),
  (1006, 6, 9, 6, '2026-02-17 15:15:00', 'Delivered', 80.0),
  (1007, 7, 10, 7, '2026-03-03 16:15:00', 'Shipped', 120.0),
  (1008, 8, 11, 8, '2026-03-10 17:15:00', 'Delivered', 95.0),
  (1009, 9, 12, 9, '2026-03-17 10:15:00', 'Pending', 100.0),
  (1010, 10, 13, 10, '2026-04-03 11:15:00', 'Delivered', 25.0),
  (1011, 11, 14, 1, '2026-04-10 12:15:00', 'Delivered', 40.0),
  (1012, 12, 15, 2, '2026-04-17 13:15:00', 'Processing', 70.0),
  (1013, 1, 1, 3, '2026-05-03 14:15:00', 'Shipped', 50.0),
  (1014, 2, 3, 4, '2026-05-10 15:15:00', 'Delivered', 85.0),
  (1015, 3, 5, 5, '2026-05-17 16:15:00', 'Pending', 55.0),
  (1016, 4, 6, 6, '2026-06-03 17:15:00', 'Shipped', 80.0),
  (1017, 5, 7, 7, '2026-06-10 10:15:00', 'Processing', 120.0),
  (1018, 6, 9, 8, '2026-06-17 11:15:00', 'Pending', 95.0);
SET IDENTITY_INSERT dbo.orders OFF;

SET IDENTITY_INSERT dbo.order_items ON;
INSERT INTO dbo.order_items (order_item_id, order_id, product_id, quantity, unit_price_at_purchase) VALUES
  (6001, 1001, 2001, 1, 1234.05),
  (6002, 1001, 2006, 2, 399.0),
  (6003, 1001, 2011, 3, 799.0),
  (6004, 1002, 2002, 2, 2199.0),
  (6005, 1002, 2007, 3, 499.0),
  (6006, 1003, 2003, 3, 349.0),
  (6007, 1003, 2008, 1, 229.0),
  (6008, 1004, 2004, 1, 279.0),
  (6009, 1004, 2009, 2, 159.0),
  (6010, 1004, 2014, 3, 189.0),
  (6011, 1005, 2005, 2, 899.0),
  (6012, 1005, 2010, 3, 649.0),
  (6013, 1006, 2006, 3, 399.0),
  (6014, 1006, 2011, 1, 799.0),
  (6015, 1007, 2007, 1, 499.0),
  (6016, 1007, 2012, 2, 284.05),
  (6017, 1007, 2017, 3, 329.0),
  (6018, 1008, 2008, 2, 217.55),
  (6019, 1008, 2013, 3, 449.0),
  (6020, 1009, 2009, 3, 159.0),
  (6021, 1009, 2014, 1, 189.0),
  (6022, 1010, 2010, 1, 649.0),
  (6023, 1010, 2015, 2, 579.0),
  (6024, 1010, 2020, 3, 699.0),
  (6025, 1011, 2011, 2, 799.0),
  (6026, 1011, 2016, 3, 399.0),
  (6027, 1012, 2012, 3, 299.0),
  (6028, 1012, 2017, 1, 329.0),
  (6029, 1013, 2013, 1, 449.0),
  (6030, 1013, 2018, 2, 249.0),
  (6031, 1013, 2023, 3, 1424.05),
  (6032, 1014, 2014, 2, 189.0),
  (6033, 1014, 2019, 3, 350.55),
  (6034, 1015, 2015, 3, 550.05),
  (6035, 1015, 2020, 1, 699.0),
  (6036, 1016, 2016, 1, 399.0),
  (6037, 1016, 2021, 2, 219.0),
  (6038, 1016, 2002, 3, 2199.0),
  (6039, 1017, 2017, 2, 329.0),
  (6040, 1017, 2022, 3, 499.0),
  (6041, 1018, 2018, 3, 249.0),
  (6042, 1018, 2023, 1, 1499.0);
SET IDENTITY_INSERT dbo.order_items OFF;

SET IDENTITY_INSERT dbo.payments ON;
INSERT INTO dbo.payments (payment_id, order_id, amount, payment_method, payment_status, transaction_ref, paid_at, created_at) VALUES
  (7001, 1001, 4469.05, 'Card', 'Paid', 'TXN-OK-1001', '2026-01-03 10:25:00', '2026-01-03 10:25:00'),
  (7002, 1002, 5965.0, 'Mobile Wallet', 'Paid', 'TXN-OK-1002', '2026-01-10 11:25:00', '2026-01-10 11:25:00'),
  (7003, 1003, 1326.0, 'Cash on Delivery', 'Paid', 'TXN-OK-1003', '2026-01-17 12:25:00', '2026-01-17 12:25:00'),
  (7004, 1004, 1249.0, 'Card', 'Paid', 'TXN-OK-1004', '2026-02-03 13:25:00', '2026-02-03 13:25:00'),
  (7005, 1005, 3800.0, 'Bank Transfer', 'Paid', 'TXN-OK-1005', '2026-02-10 14:25:00', '2026-02-10 14:25:00'),
  (7006, 1006, 2076.0, 'Card', 'Paid', 'TXN-OK-1006', '2026-02-17 15:25:00', '2026-02-17 15:25:00'),
  (7007, 1007, 2174.1, 'Mobile Wallet', 'Paid', 'TXN-OK-1007', '2026-03-03 16:25:00', '2026-03-03 16:25:00'),
  (7008, 1008, 1877.1, 'Cash on Delivery', 'Paid', 'TXN-OK-1008', '2026-03-10 17:25:00', '2026-03-10 17:25:00'),
  (7009, 1009, 766.0, 'Card', 'Pending', NULL, NULL, '2026-03-17 10:15:00'),
  (7010, 1010, 3929.0, 'Bank Transfer', 'Paid', 'TXN-OK-1010', '2026-04-03 11:25:00', '2026-04-03 11:25:00'),
  (7011, 1011, 2835.0, 'Card', 'Paid', 'TXN-OK-1011', '2026-04-10 12:25:00', '2026-04-10 12:25:00'),
  (7012, 1012, 1296.0, 'Mobile Wallet', 'Failed', 'TXN-RETRY-1012', NULL, '2026-04-17 13:15:00'),
  (7013, 1012, 1296.0, 'Mobile Wallet', 'Paid', 'TXN-OK-1012', '2026-04-17 14:15:00', '2026-04-17 14:15:00'),
  (7014, 1013, 5269.15, 'Cash on Delivery', 'Paid', 'TXN-OK-1013', '2026-05-03 14:25:00', '2026-05-03 14:25:00'),
  (7015, 1014, 1514.65, 'Card', 'Paid', 'TXN-OK-1014', '2026-05-10 15:25:00', '2026-05-10 15:25:00'),
  (7016, 1015, 2404.15, 'Bank Transfer', 'Failed', 'TXN-RETRY-1015', NULL, '2026-05-17 16:15:00'),
  (7017, 1015, 2404.15, 'Bank Transfer', 'Paid', 'TXN-OK-1015', '2026-05-17 17:15:00', '2026-05-17 17:15:00'),
  (7018, 1016, 7514.0, 'Card', 'Paid', 'TXN-OK-1016', '2026-06-03 17:25:00', '2026-06-03 17:25:00'),
  (7019, 1017, 2275.0, 'Mobile Wallet', 'Paid', 'TXN-OK-1017', '2026-06-10 10:25:00', '2026-06-10 10:25:00'),
  (7020, 1018, 2341.0, 'Cash on Delivery', 'Failed', 'TXN-FAIL-1018', NULL, '2026-06-17 11:15:00');
SET IDENTITY_INSERT dbo.payments OFF;

    -- Section 7/8 role labels, while retaining the original ten specialist roles.
    IF NOT EXISTS (SELECT 1 FROM dbo.roles WHERE role_name = N'Guest')
        INSERT INTO dbo.roles (role_name, [description]) VALUES (N'Guest', N'Unauthenticated visitor role.');
    IF NOT EXISTS (SELECT 1 FROM dbo.roles WHERE role_name = N'Customer')
        INSERT INTO dbo.roles (role_name, [description]) VALUES (N'Customer', N'Registered storefront customer role.');
    IF NOT EXISTS (SELECT 1 FROM dbo.roles WHERE role_name = N'Admin')
        INSERT INTO dbo.roles (role_name, [description]) VALUES (N'Admin', N'Administrative access to the protected PeakFit back office.');

    -- Baseline Standard variant for every original catalogue product.
    INSERT INTO dbo.product_variants
        (product_id, variant_name, variant_sku, price, stock_quantity)
    SELECT p.product_id, N'Standard', CONCAT(p.sku, N'-BASE'), p.price, p.stock_quantity
    FROM dbo.products AS p
    WHERE NOT EXISTS (
        SELECT 1 FROM dbo.product_variants AS v WHERE v.product_id = p.product_id
    );

    -- Replace selected baseline variants with the meaningful variants from Section 7/8.
    DELETE FROM dbo.product_variants
    WHERE product_id IN (2001, 2003, 2004, 2010, 2012, 2018, 2019)
      AND variant_name = N'Standard';

    INSERT INTO dbo.product_variants
        (product_id, variant_name, size, variant_sku, price, stock_quantity)
    VALUES
        (2001, N'Standard pair', N'Pair', N'STR-DMB-10-PAIR', 1299.00, 8),
        (2001, N'Single dumbbell', N'Single', N'STR-DMB-10-SINGLE', 699.00, 4),
        (2003, N'Light set', N'Light', N'STR-BND-05-LIGHT', 349.00, 20),
        (2003, N'Mixed resistance set', N'Mixed', N'STR-BND-05-MIXED', 449.00, 15),
        (2004, N'Standard length', N'Standard', N'CAR-ROP-01-STD', 279.00, 9),
        (2010, N'Size 4', N'4', N'FOT-BAL-05-S4', 649.00, 8),
        (2010, N'Size 5', N'5', N'FOT-BAL-05-S5', 649.00, 9),
        (2012, N'10-piece set', N'10 pieces', N'FOT-CNE-20-10', 199.00, 18),
        (2012, N'20-piece set', N'20 pieces', N'FOT-CNE-20-20', 299.00, 20),
        (2018, N'500 ml', N'500 ml', N'ACC-BTL-1L-500', 180.00, 20),
        (2018, N'750 ml', N'750 ml', N'ACC-BTL-1L-750', 220.00, 20),
        (2019, N'Small', N'Small', N'ACC-GLV-02-S', 369.00, 4),
        (2019, N'Medium', N'Medium', N'ACC-GLV-02-M', 369.00, 5),
        (2019, N'Large', N'Large', N'ACC-GLV-02-L', 369.00, 4);

    -- Keep product stock and base price synchronized with the active variants.
    ;WITH VariantTotals AS (
        SELECT product_id,
               SUM(stock_quantity) AS total_stock,
               MIN(price) AS base_price
        FROM dbo.product_variants
        WHERE is_active = 1
        GROUP BY product_id
    )
    UPDATE p
       SET p.stock_quantity = vt.total_stock,
           p.price = vt.base_price,
           p.product_status = CASE
               WHEN p.product_status = N'Discontinued' THEN N'Discontinued'
               WHEN vt.total_stock = 0 THEN N'Out of Stock'
               ELSE N'Active'
           END
    FROM dbo.products AS p
    INNER JOIN VariantTotals AS vt ON vt.product_id = p.product_id;

    -- Reuse the matching accepted Section 5 artwork for the seeded products.
    INSERT INTO dbo.product_images
        (product_id, image_path, alt_text, is_main, sort_order)
    SELECT p.product_id,
           m.image_path,
           CONCAT(p.product_name, N' product image'),
           1,
           1
    FROM dbo.products AS p
    INNER JOIN (VALUES
        (N'STR-DMB-10', N'assets/images/product-dumbbells.svg'),
        (N'STR-BND-05', N'assets/images/product-bands.svg'),
        (N'ACC-GLV-02', N'assets/images/product-gloves.svg'),
        (N'FOT-BAL-05', N'assets/images/product-football.svg'),
        (N'FOT-CNE-20', N'assets/images/product-cones.svg'),
        (N'ACC-BTL-1L', N'assets/images/product-bottle.svg'),
        (N'CAR-ROP-01', N'assets/images/product-rope.svg')
    ) AS m(sku, image_path) ON m.sku = p.sku
    WHERE NOT EXISTS (
        SELECT 1 FROM dbo.product_images AS pi WHERE pi.product_id = p.product_id
    );

    UPDATE p
       SET p.image_url = CONCAT(N'/', pi.image_path)
    FROM dbo.products AS p
    INNER JOIN dbo.product_images AS pi
        ON pi.product_id = p.product_id AND pi.is_main = 1;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;

-- Verification summary: seeded counts plus Section 7/8 extension tables.
SELECT N'roles' AS table_name, COUNT(*) AS total_rows FROM dbo.roles
UNION ALL SELECT N'categories', COUNT(*) FROM dbo.categories
UNION ALL SELECT N'customers', COUNT(*) FROM dbo.customers
UNION ALL SELECT N'admins', COUNT(*) FROM dbo.admins
UNION ALL SELECT N'products', COUNT(*) FROM dbo.products
UNION ALL SELECT N'addresses', COUNT(*) FROM dbo.addresses
UNION ALL SELECT N'carts', COUNT(*) FROM dbo.carts
UNION ALL SELECT N'cart_items', COUNT(*) FROM dbo.cart_items
UNION ALL SELECT N'shipping_methods', COUNT(*) FROM dbo.shipping_methods
UNION ALL SELECT N'product_specifications', COUNT(*) FROM dbo.product_specifications
UNION ALL SELECT N'reviews', COUNT(*) FROM dbo.reviews
UNION ALL SELECT N'orders', COUNT(*) FROM dbo.orders
UNION ALL SELECT N'order_items', COUNT(*) FROM dbo.order_items
UNION ALL SELECT N'payments', COUNT(*) FROM dbo.payments
UNION ALL SELECT N'product_variants', COUNT(*) FROM dbo.product_variants
UNION ALL SELECT N'product_images', COUNT(*) FROM dbo.product_images
UNION ALL SELECT N'stock_movements', COUNT(*) FROM dbo.stock_movements
UNION ALL SELECT N'password_reset_tokens', COUNT(*) FROM dbo.password_reset_tokens
ORDER BY table_name;


