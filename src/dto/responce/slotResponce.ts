export interface slotResponce {
  id: string;
  zone_name: string;
  total_slots: number;
  occupied_slots: number;
  latitude: number;
  longitude: number;
  status: string;
  updated_at?: string;
}
