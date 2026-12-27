export type UserRole = "tourist" | "authority" | "field_worker" | "admin";

export type DataSourceType = "demo" | "manual" | "sensor" | "partner_api" | "computed";

export type ConfidenceLevel = "low" | "medium" | "high";

export type PressureLevel = "low" | "moderate" | "elevated" | "high" | "critical";

export type PlaceCategory =
  | "beach"
  | "heritage"
  | "nature"
  | "market"
  | "viewpoint"
  | "cultural"
  | "transit"
  | "other";

export type FacilityType =
  | "restroom"
  | "parking"
  | "medical"
  | "lifeguard"
  | "waste_station"
  | "drinking_water"
  | "info_desk"
  | "transit_stop";

export type FacilityStatus = "operational" | "degraded" | "offline" | "unknown";

export type IncidentCategory =
  | "overcrowding"
  | "waste"
  | "safety"
  | "infrastructure"
  | "traffic"
  | "environment"
  | "facility_issue"
  | "other";

export type IncidentSeverity = "low" | "medium" | "high" | "critical";

export type IncidentStatus =
  | "reported"
  | "triaged"
  | "assigned"
  | "in_progress"
  | "resolved"
  | "dismissed";

export type TaskPriority = "low" | "medium" | "high" | "urgent";

export type TaskStatus =
  | "pending"
  | "accepted"
  | "in_progress"
  | "submitted"
  | "verified"
  | "reopened"
  | "cancelled";

export type EvidenceType = "photo" | "note" | "measurement" | "checklist";

export type RecommendationTarget = "tourist" | "authority";

export type RecommendationType =
  | "alternative_place"
  | "visit_timing"
  | "resource_deployment"
  | "traffic_control"
  | "facility_action"
  | "alert";

export type RecommendationStatus = "active" | "accepted" | "dismissed" | "expired";

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
  phone: string | null;
  avatar_url: string | null;
  assigned_destination_id: string | null;
  assigned_zone_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Destination {
  id: string;
  slug: string;
  name: string;
  region: string;
  country: string;
  description: string | null;
  center_lat: number;
  center_lng: number;
  default_zoom: number;
  timezone: string;
  is_active: boolean;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface Zone {
  id: string;
  destination_id: string;
  slug: string;
  name: string;
  zone_type: string;
  description: string | null;
  center_lat: number;
  center_lng: number;
  boundary_geojson: Record<string, unknown> | null;
  recommended_capacity: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Place {
  id: string;
  destination_id: string;
  zone_id: string;
  slug: string;
  name: string;
  category: PlaceCategory;
  description: string | null;
  lat: number;
  lng: number;
  address: string | null;
  recommended_capacity: number | null;
  best_visit_window: string | null;
  avg_visit_duration_min: number | null;
  image_url: string | null;
  tags: string[];
  is_alternative_candidate: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Facility {
  id: string;
  destination_id: string;
  zone_id: string;
  place_id: string | null;
  name: string;
  facility_type: FacilityType;
  status: FacilityStatus;
  lat: number;
  lng: number;
  capacity_notes: string | null;
  last_checked_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PressureSnapshot {
  id: string;
  destination_id: string;
  zone_id: string;
  place_id: string | null;
  pressure_score: number;
  pressure_level: PressureLevel;
  occupancy_ratio: number | null;
  incident_weight: number | null;
  facility_strain: number | null;
  traffic_index: number | null;
  signal_breakdown: Record<string, unknown>;
  source: DataSourceType;
  confidence: ConfidenceLevel;
  is_demo: boolean;
  recorded_at: string;
  created_at: string;
}

export interface Incident {
  id: string;
  destination_id: string;
  zone_id: string;
  place_id: string | null;
  reporter_id: string | null;
  title: string;
  description: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  status: IncidentStatus;
  lat: number | null;
  lng: number | null;
  photo_url: string | null;
  ai_classification: Record<string, unknown> | null;
  source: DataSourceType;
  is_demo: boolean;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface IncidentUpdate {
  id: string;
  incident_id: string;
  author_id: string | null;
  previous_status: IncidentStatus | null;
  new_status: IncidentStatus;
  note: string | null;
  created_at: string;
}

export interface Task {
  id: string;
  destination_id: string;
  zone_id: string;
  incident_id: string | null;
  facility_id: string | null;
  recommendation_id: string | null;
  assigned_to: string | null;
  assigned_by: string | null;
  title: string;
  instructions: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  due_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  verified_at: string | null;
  verified_by: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface TaskEvidence {
  id: string;
  task_id: string;
  submitted_by: string | null;
  evidence_type: EvidenceType;
  media_url: string | null;
  notes: string | null;
  lat: number | null;
  lng: number | null;
  verified: boolean | null;
  review_notes: string | null;
  created_at: string;
}

export interface Recommendation {
  id: string;
  destination_id: string;
  zone_id: string;
  source_place_id: string | null;
  suggested_place_id: string | null;
  target_audience: RecommendationTarget;
  recommendation_type: RecommendationType;
  title: string;
  rationale: string;
  ai_summary: string | null;
  priority_score: number;
  status: RecommendationStatus;
  source: DataSourceType;
  confidence: ConfidenceLevel;
  is_demo: boolean;
  valid_from: string;
  valid_until: string | null;
  created_at: string;
  updated_at: string;
}

export interface SavedItinerary {
  id: string;
  user_id: string;
  destination_id: string;
  title: string;
  visit_date: string | null;
  preferences: Record<string, unknown>;
  stops: ItineraryStop[];
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ItineraryStop {
  place_id: string;
  order: number;
  suggested_time?: string;
  duration_min?: number;
  note?: string;
}
