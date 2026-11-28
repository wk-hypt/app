export interface parking_zonesResponce {
  zone_id: string;
  zone_name: string;
  total_capacity: number;
  occupied_slots: number | null;
  latitude: number | null;
  longitude: number | null;
  status: string;
  photo_url: string | null;
  updated_at: string | null;
}
