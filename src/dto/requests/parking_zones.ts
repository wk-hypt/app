export interface parking_zonesRequests {
  zone_id?: string;
  zone_name?: string;
  total_capacity?: number;
  occupied_slots?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  status?: string;
  photo_url?: string | null;
}
