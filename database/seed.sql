-- PlacePulse Demo Seed Data (Goa Pilot Destination)
-- IMPORTANT: All records created here are DEMO data (is_demo = true / source = 'demo').
-- They must NEVER be presented in the UI as live government or sensor feeds.
-- All inserts use fixed UUIDs with ON CONFLICT DO NOTHING so re-running is safe.

-- 1. Destination: Goa (pilot)
insert into public.destinations (
  id, slug, name, region, country, description,
  center_lat, center_lng, default_zoom, timezone, is_active, is_demo
) values (
  '11111111-1111-1111-1111-111111111111',
  'goa',
  'Goa',
  'Goa',
  'India',
  'Pilot coastal destination covering North Goa beach corridors, heritage quarters, and quieter South Goa alternatives. Seeded with demo data.',
  15.3800,
  73.8500,
  10,
  'Asia/Kolkata',
  true,
  true
) on conflict (slug) do nothing;

-- 2. Zones (4 Goa corridors)
insert into public.zones (
  id, destination_id, slug, name, zone_type, description,
  center_lat, center_lng, recommended_capacity, is_active
) values
  (
    '22222222-2222-2222-2222-000000000001',
    '11111111-1111-1111-1111-111111111111',
    'north-coast-hub',
    'North Coast Hub (Calangute–Baga)',
    'coastal_high_density',
    'High-footfall beach and nightlife corridor requiring active crowd and waste monitoring.',
    15.5494, 73.7535, 18000, true
  ),
  (
    '22222222-2222-2222-2222-000000000002',
    '11111111-1111-1111-1111-111111111111',
    'panaji-heritage',
    'Panaji & Old Goa Heritage',
    'heritage',
    'Cultural core combining Fontainhas, Mandovi riverfront, and Old Goa churches.',
    15.4989, 73.8278, 9000, true
  ),
  (
    '22222222-2222-2222-2222-000000000003',
    '11111111-1111-1111-1111-111111111111',
    'chapora-anjuna',
    'Anjuna–Chapora Corridor',
    'coastal_mixed',
    'Cliffside viewpoints, weekend markets, and narrow coastal approach roads.',
    15.5861, 73.7438, 10000, true
  ),
  (
    '22222222-2222-2222-2222-000000000004',
    '11111111-1111-1111-1111-111111111111',
    'south-coast-calm',
    'South Coast Calm (Benaulim–Agonda)',
    'coastal_low_density',
    'Lower-pressure beaches suited as sustainable visitor redistribution alternatives.',
    15.1741, 73.9380, 7500, true
  )
on conflict (destination_id, slug) do nothing;

-- 3. Places (6 seeded places, aligned with /images/explore/*.jpg from feat/explore)
insert into public.places (
  id, destination_id, zone_id, slug, name, category, description,
  lat, lng, address, recommended_capacity, best_visit_window, avg_visit_duration_min,
  image_url, tags, is_alternative_candidate, is_active
) values
  (
    '33333333-3333-3333-3333-000000000001',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000001',
    'baga-beach', 'Baga Beach', 'beach',
    'Popular North Goa shoreline with heavy peak-hour footfall, water sports, and beachfront dining along the creek corridor.',
    15.5553, 73.7517, 'Baga, Bardez, North Goa', 6500, '06:30–09:30', 150,
    '/images/explore/baga-beach.jpg',
    array['beach', 'lively', 'water-sports', 'dining', 'adventure'], false, true
  ),
  (
    '33333333-3333-3333-3333-000000000002',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000001',
    'calangute-beach', 'Calangute Beach', 'beach',
    'Wide sandy beach connecting North Goa hub with major parking lots, transit stops, and family-friendly shoreline facilities.',
    15.5439, 73.7553, 'Calangute, Bardez, North Goa', 8000, '07:00–10:00', 120,
    '/images/explore/calangute-beach.jpg',
    array['beach', 'family', 'high-footfall', 'markets'], false, true
  ),
  (
    '33333333-3333-3333-3333-000000000003',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000002',
    'fontainhas', 'Fontainhas Latin Quarter', 'heritage',
    'Historic walkable neighbourhood known for Indo-Portuguese architecture, bakeries, galleries, and calm morning lanes.',
    15.4959, 73.8318, 'Mala–Fontainhas, Panaji, Goa', 2000, '08:00–11:00', 90,
    '/images/explore/fontainhas.jpg',
    array['heritage', 'walking', 'quiet', 'culture', 'dining'], true, true
  ),
  (
    '33333333-3333-3333-3333-000000000004',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000003',
    'chapora-fort', 'Chapora Fort', 'viewpoint',
    'Cliffside red-laterite fort overlooking the Chapora River mouth; peaks around sunset.',
    15.6056, 73.7364, 'Chapora, Vagator, North Goa', 1500, '07:00–09:30', 60,
    '/images/explore/chapora-fort.jpg',
    array['viewpoint', 'sunset', 'heritage', 'adventure'], false, true
  ),
  (
    '33333333-3333-3333-3333-000000000005',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000004',
    'benaulim-beach', 'Benaulim Beach', 'beach',
    'Calm South Goa shoreline with spacious seating and lower peak-hour congestion.',
    15.2577, 73.9225, 'Benaulim, Salcete, South Goa', 3500, '07:00–11:00 / 16:00–18:30', 150,
    '/images/explore/benaulim-beach.jpg',
    array['beach', 'calm', 'sustainable', 'family', 'dining'], true, true
  ),
  (
    '33333333-3333-3333-3333-000000000006',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000004',
    'agonda-beach', 'Agonda Beach', 'beach',
    'Protected quieter crescent bay ideal for travellers looking to avoid crowded hubs.',
    15.0445, 73.9866, 'Agonda, Canacona, South Goa', 2200, 'All day (off-peak)', 180,
    '/images/explore/agonda-beach.jpg',
    array['beach', 'quiet', 'eco', 'nature'], true, true
  )
on conflict (destination_id, slug) do nothing;

-- 4. Facilities (11 demo facilities aligned 1:1 with Explore fixtures)
insert into public.facilities (
  id, destination_id, zone_id, place_id, name, facility_type, status,
  lat, lng, capacity_notes, last_checked_at
) values
  (
    '44444444-4444-4444-4444-000000000001',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000001',
    '33333333-3333-3333-3333-000000000001',
    'Baga North Parking Lot', 'parking', 'degraded',
    15.5568, 73.7542, 'Demo: ~92% full during evening peak', timezone('utc', now()) - interval '25 minutes'
  ),
  (
    '44444444-4444-4444-4444-000000000002',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000001',
    '33333333-3333-3333-3333-000000000001',
    'Baga Lifeguard Tower #2', 'lifeguard', 'operational',
    15.5546, 73.7512, 'Demo: Staffed daily 07:00–18:30', timezone('utc', now()) - interval '20 minutes'
  ),
  (
    '44444444-4444-4444-4444-000000000003',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000001',
    '33333333-3333-3333-3333-000000000001',
    'Baga Creek Waste Collection Point', 'waste_station', 'degraded',
    15.5582, 73.7524, 'Demo: Scheduled pickup overdue', timezone('utc', now()) - interval '40 minutes'
  ),
  (
    '44444444-4444-4444-4444-000000000004',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000001',
    '33333333-3333-3333-3333-000000000002',
    'Calangute Plaza Restrooms', 'restroom', 'operational',
    15.5444, 73.7575, 'Demo: Open 06:00–21:00', timezone('utc', now()) - interval '35 minutes'
  ),
  (
    '44444444-4444-4444-4444-000000000005',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000001',
    '33333333-3333-3333-3333-000000000002',
    'Calangute Public Parking', 'parking', 'operational',
    15.5452, 73.7591, 'Demo: Two-wheeler and coach bays', timezone('utc', now()) - interval '30 minutes'
  ),
  (
    '44444444-4444-4444-4444-000000000006',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000002',
    '33333333-3333-3333-3333-000000000003',
    'Patto Visitor Info Desk', 'info_desk', 'operational',
    15.4972, 73.8351, 'Demo: Heritage walk maps and refill point', timezone('utc', now()) - interval '1 hour'
  ),
  (
    '44444444-4444-4444-4444-000000000007',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000002',
    '33333333-3333-3333-3333-000000000003',
    'Fontainhas Water Refill Station', 'drinking_water', 'operational',
    15.4954, 73.8304, 'Demo: Filtered refill station', timezone('utc', now()) - interval '50 minutes'
  ),
  (
    '44444444-4444-4444-4444-000000000008',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000003',
    '33333333-3333-3333-3333-000000000004',
    'Chapora Fort Base Parking', 'parking', 'degraded',
    15.6042, 73.7392, 'Demo: Narrow approach; congested after 16:30', timezone('utc', now()) - interval '25 minutes'
  ),
  (
    '44444444-4444-4444-4444-000000000009',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000004',
    '33333333-3333-3333-3333-000000000005',
    'Benaulim Beach Parking', 'parking', 'operational',
    15.2584, 73.9248, 'Demo: Ample availability', timezone('utc', now()) - interval '20 minutes'
  ),
  (
    '44444444-4444-4444-4444-000000000010',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000004',
    '33333333-3333-3333-3333-000000000005',
    'Benaulim First-Aid & Lifeguard', 'medical', 'operational',
    15.2571, 73.9220, 'Demo: Operational coastal kiosk', timezone('utc', now()) - interval '20 minutes'
  ),
  (
    '44444444-4444-4444-4444-000000000011',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000004',
    '33333333-3333-3333-3333-000000000006',
    'Agonda Eco Restrooms & Shower', 'restroom', 'operational',
    15.0456, 73.9879, 'Demo: Maintained hourly', timezone('utc', now()) - interval '15 minutes'
  )
on conflict (id) do nothing;

-- 5. Pressure Snapshots (6 timestamps per zone over last 24h for trends & outcomes)
-- Scores align with lib/intelligence/pressure-engine.ts default weights:
-- occupancy (40%, capped at 1.5), incidents (25%), facilities (20%), traffic (15%).
insert into public.pressure_snapshots (
  id, destination_id, zone_id, place_id, pressure_score, pressure_level,
  occupancy_ratio, incident_weight, facility_strain, traffic_index,
  signal_breakdown, source, confidence, is_demo, recorded_at
) values
  -- North Coast Hub (shows buildup + peak + partial relief after waste/parking task)
  ('55555555-5555-5555-0001-000000000001', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-000000000001', null, 41, 'moderate', 0.65, 0.30, 0.35, 0.60, '{"phase":"morning_ramp","note":"Demo trend point"}'::jsonb, 'demo', 'low', true, timezone('utc', now()) - interval '20 hours'),
  ('55555555-5555-5555-0001-000000000002', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-000000000001', null, 58, 'elevated', 0.90, 0.50, 0.45, 0.80, '{"phase":"midday","note":"Demo trend point"}'::jsonb, 'demo', 'low', true, timezone('utc', now()) - interval '16 hours'),
  ('55555555-5555-5555-0001-000000000003', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-000000000001', null, 75, 'high',     1.15, 0.72, 0.62, 0.90, '{"phase":"pre_intervention_peak","note":"Demo peak before waste & marshal dispatch"}'::jsonb, 'demo', 'low', true, timezone('utc', now()) - interval '12 hours'),
  ('55555555-5555-5555-0001-000000000004', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-000000000001', null, 81, 'high',     1.28, 0.80, 0.65, 0.92, '{"phase":"peak","note":"Demo highest evening load"}'::jsonb, 'demo', 'low', true, timezone('utc', now()) - interval '8 hours'),
  ('55555555-5555-5555-0001-000000000005', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-000000000001', null, 69, 'elevated', 1.12, 0.58, 0.55, 0.85, '{"phase":"post_intervention","note":"Demo improvement after crew cleared Baga Creek bin"}'::jsonb, 'demo', 'low', true, timezone('utc', now()) - interval '4 hours'),
  ('55555555-5555-5555-0001-000000000006', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-000000000001', null, 74, 'high',     1.18, 0.72, 0.60, 0.85, '{"phase":"latest","note":"Demo snapshot for current corridor load"}'::jsonb, 'demo', 'low', true, timezone('utc', now()) - interval '15 minutes'),

  -- Panaji & Old Goa Heritage (steady moderate)
  ('55555555-5555-5555-0002-000000000001', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-000000000002', null, 28, 'low',      0.38, 0.15, 0.25, 0.60, '{"note":"Demo trend point"}'::jsonb, 'demo', 'low', true, timezone('utc', now()) - interval '20 hours'),
  ('55555555-5555-5555-0002-000000000002', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-000000000002', null, 37, 'moderate', 0.50, 0.20, 0.28, 0.85, '{"note":"Demo trend point"}'::jsonb, 'demo', 'low', true, timezone('utc', now()) - interval '16 hours'),
  ('55555555-5555-5555-0002-000000000003', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-000000000002', null, 42, 'moderate', 0.62, 0.22, 0.30, 0.90, '{"note":"Demo trend point"}'::jsonb, 'demo', 'low', true, timezone('utc', now()) - interval '12 hours'),
  ('55555555-5555-5555-0002-000000000004', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-000000000002', null, 39, 'moderate', 0.56, 0.20, 0.30, 0.85, '{"note":"Demo trend point"}'::jsonb, 'demo', 'low', true, timezone('utc', now()) - interval '8 hours'),
  ('55555555-5555-5555-0002-000000000005', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-000000000002', null, 34, 'moderate', 0.48, 0.18, 0.28, 0.72, '{"note":"Demo trend point"}'::jsonb, 'demo', 'low', true, timezone('utc', now()) - interval '4 hours'),
  ('55555555-5555-5555-0002-000000000006', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-000000000002', null, 35, 'moderate', 0.58, 0.25, 0.30, 0.50, '{"note":"Demo snapshot for heritage quarter"}'::jsonb, 'demo', 'low', true, timezone('utc', now()) - interval '15 minutes'),

  -- Anjuna–Chapora Corridor (builds steeply near sunset)
  ('55555555-5555-5555-0003-000000000001', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-000000000003', null, 28, 'low',      0.40, 0.15, 0.25, 0.55, '{"note":"Demo trend point"}'::jsonb, 'demo', 'low', true, timezone('utc', now()) - interval '20 hours'),
  ('55555555-5555-5555-0003-000000000002', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-000000000003', null, 41, 'moderate', 0.60, 0.30, 0.35, 0.72, '{"note":"Demo trend point"}'::jsonb, 'demo', 'low', true, timezone('utc', now()) - interval '16 hours'),
  ('55555555-5555-5555-0003-000000000003', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-000000000003', null, 50, 'elevated', 0.72, 0.38, 0.40, 0.88, '{"note":"Demo trend point"}'::jsonb, 'demo', 'low', true, timezone('utc', now()) - interval '12 hours'),
  ('55555555-5555-5555-0003-000000000004', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-000000000003', null, 66, 'elevated', 0.98, 0.55, 0.52, 0.98, '{"note":"Demo sunset spike"}'::jsonb, 'demo', 'low', true, timezone('utc', now()) - interval '8 hours'),
  ('55555555-5555-5555-0003-000000000005', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-000000000003', null, 59, 'elevated', 0.88, 0.46, 0.45, 0.94, '{"note":"Demo post-sunset ease"}'::jsonb, 'demo', 'low', true, timezone('utc', now()) - interval '4 hours'),
  ('55555555-5555-5555-0003-000000000006', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-000000000003', null, 54, 'elevated', 0.85, 0.48, 0.45, 0.72, '{"note":"Demo snapshot for sunset approach window"}'::jsonb, 'demo', 'low', true, timezone('utc', now()) - interval '15 minutes'),

  -- South Coast Calm (consistently low — ideal redistribution alternative)
  ('55555555-5555-5555-0004-000000000001', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-000000000004', null, 15, 'low', 0.22, 0.05, 0.12, 0.36, '{"note":"Demo trend point"}'::jsonb, 'demo', 'low', true, timezone('utc', now()) - interval '20 hours'),
  ('55555555-5555-5555-0004-000000000002', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-000000000004', null, 19, 'low', 0.28, 0.08, 0.12, 0.45, '{"note":"Demo trend point"}'::jsonb, 'demo', 'low', true, timezone('utc', now()) - interval '16 hours'),
  ('55555555-5555-5555-0004-000000000003', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-000000000004', null, 24, 'low', 0.36, 0.10, 0.15, 0.56, '{"note":"Demo trend point"}'::jsonb, 'demo', 'low', true, timezone('utc', now()) - interval '12 hours'),
  ('55555555-5555-5555-0004-000000000004', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-000000000004', null, 22, 'low', 0.32, 0.10, 0.15, 0.52, '{"note":"Demo trend point"}'::jsonb, 'demo', 'low', true, timezone('utc', now()) - interval '8 hours'),
  ('55555555-5555-5555-0004-000000000005', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-000000000004', null, 18, 'low', 0.28, 0.08, 0.14, 0.42, '{"note":"Demo trend point"}'::jsonb, 'demo', 'low', true, timezone('utc', now()) - interval '4 hours'),
  ('55555555-5555-5555-0004-000000000006', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-000000000004', null, 18, 'low', 0.34, 0.10, 0.15, 0.22, '{"note":"Demo snapshot for low-pressure alternative corridor"}'::jsonb, 'demo', 'low', true, timezone('utc', now()) - interval '15 minutes')
on conflict (id) do nothing;

-- 6. Incidents (7 demo records spanning lifecycle states, incl. 2 near-duplicate Baga waste reports)
insert into public.incidents (
  id, destination_id, zone_id, place_id, reporter_id,
  title, description, category, severity, status,
  lat, lng, source, is_demo, resolved_at, created_at
) values
  (
    '77777777-7777-7777-7777-000000000001',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000001',
    '33333333-3333-3333-3333-000000000001',
    null,
    'Overflowing waste bin near Baga Creek walkway',
    'Demo report: Bins at the Baga Creek collection point are full and plastic litter is spilling onto the footpath.',
    'waste', 'medium', 'resolved',
    15.5582, 73.7524, 'demo', true,
    timezone('utc', now()) - interval '3 hours',
    timezone('utc', now()) - interval '10 hours'
  ),
  (
    '77777777-7777-7777-7777-000000000002',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000001',
    '33333333-3333-3333-3333-000000000001',
    null,
    'Trash overflowing beside Baga Creek bridge path',
    'Demo near-duplicate report: Waste bins overflowing near Baga Creek walkway with litter blocking pedestrian access.',
    'waste', 'medium', 'reported',
    15.5584, 73.7526, 'demo', true,
    null,
    timezone('utc', now()) - interval '2 hours'
  ),
  (
    '77777777-7777-7777-7777-000000000003',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000001',
    '33333333-3333-3333-3333-000000000001',
    null,
    'Baga North parking lot entry gridlocked',
    'Demo report: Cars queuing onto the main lane with no attendant directing overflow traffic toward Calangute Public Parking.',
    'traffic', 'high', 'assigned',
    15.5568, 73.7542, 'demo', true,
    null,
    timezone('utc', now()) - interval '5 hours'
  ),
  (
    '77777777-7777-7777-7777-000000000004',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000001',
    '33333333-3333-3333-3333-000000000002',
    null,
    'Heavy evening queue at Calangute main access ramp',
    'Demo report: Peak-hour crowding around the central beach walkway slowing family egress.',
    'overcrowding', 'medium', 'triaged',
    15.5441, 73.7558, 'demo', true,
    null,
    timezone('utc', now()) - interval '4 hours'
  ),
  (
    '77777777-7777-7777-7777-000000000005',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000003',
    '33333333-3333-3333-3333-000000000004',
    null,
    'Loose gravel on Chapora Fort sunset trail step',
    'Demo report: Upper trail step near the fort viewpoint has loose laterite gravel creating a slip hazard.',
    'safety', 'high', 'in_progress',
    15.6051, 73.7368, 'demo', true,
    null,
    timezone('utc', now()) - interval '6 hours'
  ),
  (
    '77777777-7777-7777-7777-000000000006',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000002',
    '33333333-3333-3333-3333-000000000003',
    null,
    'Wayfinding plaque faded near Fontainhas lane entry',
    'Demo report: Heritage walk directional sign is hard to read in afternoon glare.',
    'infrastructure', 'low', 'reported',
    15.4961, 73.8315, 'demo', true,
    null,
    timezone('utc', now()) - interval '14 hours'
  ),
  (
    '77777777-7777-7777-7777-000000000007',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000004',
    '33333333-3333-3333-3333-000000000005',
    null,
    'Outdoor shower tap dripping at Benaulim kiosk',
    'Demo report: Minor water leak at coastal wash station requiring washer replacement.',
    'facility_issue', 'low', 'triaged',
    15.2573, 73.9222, 'demo', true,
    null,
    timezone('utc', now()) - interval '9 hours'
  )
on conflict (id) do nothing;

-- 7. Incident Updates (audit timeline for resolved & active demo incidents)
insert into public.incident_updates (
  id, incident_id, author_id, previous_status, new_status, note, created_at
) values
  ('88888888-8888-8888-8888-000000000001', '77777777-7777-7777-7777-000000000001', null, 'reported',    'triaged',     'Demo update: Confirmed at Baga Creek waste point.', timezone('utc', now()) - interval '9 hours'),
  ('88888888-8888-8888-8888-000000000002', '77777777-7777-7777-7777-000000000001', null, 'triaged',     'assigned',    'Demo update: Dispatched sanitation crew to clear bins.', timezone('utc', now()) - interval '7 hours'),
  ('88888888-8888-8888-8888-000000000003', '77777777-7777-7777-7777-000000000001', null, 'assigned',    'in_progress', 'Demo update: Crew on site bag-clearing walkway.', timezone('utc', now()) - interval '5 hours'),
  ('88888888-8888-8888-8888-000000000004', '77777777-7777-7777-7777-000000000001', null, 'in_progress', 'resolved',    'Demo update: Area cleared and verified by Command review.', timezone('utc', now()) - interval '3 hours'),
  ('88888888-8888-8888-8888-000000000005', '77777777-7777-7777-7777-000000000003', null, 'reported',    'triaged',     'Demo update: Verified queue spillback on satellite lane.', timezone('utc', now()) - interval '4 hours 30 minutes'),
  ('88888888-8888-8888-8888-000000000006', '77777777-7777-7777-7777-000000000003', null, 'triaged',     'assigned',    'Demo update: Traffic marshal redirect task created.', timezone('utc', now()) - interval '4 hours'),
  ('88888888-8888-8888-8888-000000000007', '77777777-7777-7777-7777-000000000005', null, 'reported',    'in_progress', 'Demo update: Maintenance team inspecting loose gravel step.', timezone('utc', now()) - interval '2 hours')
on conflict (id) do nothing;

-- 8. Recommendations (tourist alternatives + authority priorities)
insert into public.recommendations (
  id, destination_id, zone_id, source_place_id, suggested_place_id,
  target_audience, recommendation_type, title, rationale,
  priority_score, status, source, confidence, is_demo
) values
  (
    '66666666-6666-6666-6666-000000000001',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000001',
    '33333333-3333-3333-3333-000000000001',
    '33333333-3333-3333-3333-000000000005',
    'tourist', 'alternative_place',
    'Consider Benaulim Beach for a calmer evening',
    'Demo rule output: North Coast Hub pressure score is 74/100 (high), while South Coast Calm is 18/100 (low) with operational parking and first-aid.',
    82, 'active', 'demo', 'low', true
  ),
  (
    '66666666-6666-6666-6666-000000000002',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000001',
    '33333333-3333-3333-3333-000000000002',
    '33333333-3333-3333-3333-000000000006',
    'tourist', 'alternative_place',
    'Agonda Beach offers lower congestion all day',
    'Demo rule output: Calangute sits in North Coast Hub (74/100 high). Agonda is in South Coast Calm (18/100 low) with lower traffic load.',
    76, 'active', 'demo', 'low', true
  ),
  (
    '66666666-6666-6666-6666-000000000003',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000003',
    '33333333-3333-3333-3333-000000000004',
    '33333333-3333-3333-3333-000000000003',
    'tourist', 'visit_timing',
    'Visit Chapora Fort before 09:30 or try Fontainhas',
    'Demo rule output: Anjuna–Chapora Corridor rises to 54/100 (elevated) near sunset. Fontainhas sits at 35/100 (moderate) with shaded lanes.',
    68, 'active', 'demo', 'low', true
  ),
  (
    '66666666-6666-6666-6666-000000000004',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000001',
    null, null,
    'authority', 'resource_deployment',
    'Pre-position waste & parking marshals in Calangute–Baga',
    'Demo rule output: Combined occupancy ratio (1.18) and traffic index (0.85) push North Coast Hub into high pressure.',
    88, 'active', 'demo', 'low', true
  )
on conflict (id) do nothing;

-- 9. Tasks (4 demo field assignments linked to incidents/facilities/recommendations)
insert into public.tasks (
  id, destination_id, zone_id, incident_id, facility_id, recommendation_id,
  title, instructions, priority, status, due_at, started_at, completed_at, verified_at, is_demo
) values
  (
    '99999999-9999-9999-9999-000000000001',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000001',
    '77777777-7777-7777-7777-000000000001',
    '44444444-4444-4444-4444-000000000003',
    '66666666-6666-6666-6666-000000000004',
    'Clear overflowing bin at Baga Creek walkway',
    'Demo task: Empty collection point, bag loose litter along walkway, submit completion note/photo.',
    'high', 'verified',
    timezone('utc', now()) - interval '4 hours',
    timezone('utc', now()) - interval '6 hours',
    timezone('utc', now()) - interval '3 hours 30 minutes',
    timezone('utc', now()) - interval '3 hours',
    true
  ),
  (
    '99999999-9999-9999-9999-000000000002',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000001',
    '77777777-7777-7777-7777-000000000003',
    '44444444-4444-4444-4444-000000000001',
    '66666666-6666-6666-6666-000000000004',
    'Redirect evening overflow from Baga North Lot',
    'Demo task: Place diversion cone and guide incoming cars toward Calangute Public Parking.',
    'urgent', 'pending',
    timezone('utc', now()) + interval '2 hours',
    null, null, null, true
  ),
  (
    '99999999-9999-9999-9999-000000000003',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000003',
    '77777777-7777-7777-7777-000000000005',
    null, null,
    'Sweep loose gravel on Chapora Fort trail step',
    'Demo task: Clear upper viewpoint steps and place temporary caution marker if needed.',
    'high', 'in_progress',
    timezone('utc', now()) + interval '4 hours',
    timezone('utc', now()) - interval '1 hour',
    null, null, true
  ),
  (
    '99999999-9999-9999-9999-000000000004',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000004',
    '77777777-7777-7777-7777-000000000007',
    '44444444-4444-4444-4444-000000000010',
    null,
    'Inspect dripping shower tap at Benaulim kiosk',
    'Demo task: Check washer and log replacement parts if needed.',
    'low', 'accepted',
    timezone('utc', now()) + interval '1 day',
    null, null, null, true
  )
on conflict (id) do nothing;

-- 10. Task Evidence (1 verified demo record tied to the resolved Baga Creek task)
insert into public.task_evidence (
  id, task_id, submitted_by, evidence_type, media_url, notes,
  lat, lng, verified, review_notes, created_at
) values
  (
    'aaaaaaaa-aaaa-aaaa-aaaa-000000000001',
    '99999999-9999-9999-9999-000000000001',
    null, 'note', null,
    'Demo evidence: Bins emptied, 4 waste bags removed, pedestrian walkway swept clear.',
    15.5582, 73.7524, true,
    'Demo verification: Confirmed resolution and linked incident marked resolved.',
    timezone('utc', now()) - interval '3 hours 15 minutes'
  )
on conflict (id) do nothing;
