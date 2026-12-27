-- PlacePulse Demo Seed Data (Goa Pilot Destination)
-- IMPORTANT: All records created here are DEMO data (is_demo = true / source = 'demo').
-- They must NEVER be presented in the UI as live government or sensor feeds.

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
  15.4909,
  73.8278,
  10,
  'Asia/Kolkata',
  true,
  true
) on conflict (slug) do nothing;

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

insert into public.places (
  id, destination_id, zone_id, slug, name, category, description,
  lat, lng, recommended_capacity, best_visit_window, avg_visit_duration_min,
  tags, is_alternative_candidate, is_active
) values
  (
    '33333333-3333-3333-3333-000000000001',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000001',
    'baga-beach', 'Baga Beach', 'beach',
    'Popular North Goa shoreline with heavy peak-hour footfall and water sports.',
    15.5553, 73.7517, 6500, '06:30–09:30', 150,
    array['beach', 'lively', 'water-sports'], false, true
  ),
  (
    '33333333-3333-3333-3333-000000000002',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000001',
    'calangute-beach', 'Calangute Beach', 'beach',
    'Wide sandy beach connecting North Goa hub with major parking and transit access.',
    15.5439, 73.7553, 8000, '07:00–10:00', 120,
    array['beach', 'family', 'high-footfall'], false, true
  ),
  (
    '33333333-3333-3333-3333-000000000003',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000002',
    'fontainhas', 'Fontainhas Latin Quarter', 'heritage',
    'Historic walkable neighbourhood known for Indo-Portuguese architecture and galleries.',
    15.4959, 73.8318, 2000, '08:00–11:00', 90,
    array['heritage', 'walking', 'quiet'], true, true
  ),
  (
    '33333333-3333-3333-3333-000000000004',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000003',
    'chapora-fort', 'Chapora Fort', 'viewpoint',
    'Cliffside fort overlooking the Chapora River mouth; peaks around sunset.',
    15.6056, 73.7364, 1500, '07:00–09:30', 60,
    array['viewpoint', 'sunset', 'heritage'], false, true
  ),
  (
    '33333333-3333-3333-3333-000000000005',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000004',
    'benaulim-beach', 'Benaulim Beach', 'beach',
    'Calm South Goa shoreline with spacious seating and lower peak congestion.',
    15.2577, 73.9225, 3500, '07:00–11:00 / 16:00–18:30', 150,
    array['beach', 'calm', 'sustainable'], true, true
  ),
  (
    '33333333-3333-3333-3333-000000000006',
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000004',
    'agonda-beach', 'Agonda Beach', 'beach',
    'Protected quieter beach ideal for travelers looking to avoid crowded hubs.',
    15.0445, 73.9866, 2200, 'All day (off-peak)', 180,
    array['beach', 'quiet', 'eco'], true, true
  )
on conflict (destination_id, slug) do nothing;

insert into public.pressure_snapshots (
  destination_id, zone_id, place_id, pressure_score, pressure_level,
  occupancy_ratio, incident_weight, facility_strain, traffic_index,
  signal_breakdown, source, confidence, is_demo, recorded_at
) values
  (
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000001',
    null, 78, 'high',
    1.18, 0.72, 0.60, 0.85,
    '{"note":"Demo snapshot representing peak evening coastal corridor load","occupancy_source":"synthetic"}'::jsonb,
    'demo', 'low', true, timezone('utc', now()) - interval '15 minutes'
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000002',
    null, 44, 'moderate',
    0.58, 0.25, 0.30, 0.50,
    '{"note":"Demo snapshot for heritage quarter","occupancy_source":"synthetic"}'::jsonb,
    'demo', 'low', true, timezone('utc', now()) - interval '15 minutes'
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000003',
    null, 62, 'elevated',
    0.85, 0.48, 0.45, 0.72,
    '{"note":"Demo snapshot for sunset approach window","occupancy_source":"synthetic"}'::jsonb,
    'demo', 'low', true, timezone('utc', now()) - interval '15 minutes'
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000004',
    null, 26, 'low',
    0.34, 0.10, 0.15, 0.22,
    '{"note":"Demo snapshot for low-pressure alternative corridor","occupancy_source":"synthetic"}'::jsonb,
    'demo', 'low', true, timezone('utc', now()) - interval '15 minutes'
  );

insert into public.recommendations (
  destination_id, zone_id, source_place_id, suggested_place_id,
  target_audience, recommendation_type, title, rationale,
  priority_score, status, source, confidence, is_demo
) values
  (
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000001',
    '33333333-3333-3333-3333-000000000001',
    '33333333-3333-3333-3333-000000000005',
    'tourist', 'alternative_place',
    'Consider Benaulim Beach for a calmer evening',
    'Demo rule output: North Coast Hub pressure score is 78/100 (high), while South Coast Calm is 26/100 (low).',
    82, 'active', 'demo', 'low', true
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-000000000001',
    null, null,
    'authority', 'resource_deployment',
    'Pre-position waste & parking marshals in Calangute–Baga',
    'Demo rule output: Combined occupancy ratio (1.18) and traffic index (0.85) push North Coast Hub into high pressure.',
    88, 'active', 'demo', 'low', true
  );
