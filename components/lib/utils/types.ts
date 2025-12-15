export type RescuerLocation = {
  id: string; // location id
  latitude: number;
  longitude: number;
  updated_at: string;
  entity_type: "rescuer" | "user";
  user: {
    id: string;
    name: string;
    email: string | null;
    phone_number: string | null;
    user_type: "rescuer" | "user";
  };
};

export type MarkerData = {
  id: string; // uuid
  type: string;
  description: string | null;
  latitude: number;
  longitude: number;
  brgy_id: string | null;
  status: string;
  brgy_name: string | null;
  user_id: string | null; // reporter
  user_name: string | null;
  user_phone_number: string | null;
  rescuer_id: string | null;
  rescuer_name: string | null;
  rescuer_phone_number: string | null;
  imageUrl?: string | null; // optional, if you later include it
};

export interface EvacuationCenter {
  id: string;
  name: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  status: string;
  imageUrl: string | null;
  barangays: { id: string; name: string }[];
}

export type Announcement = {
  id: string;
  title: string;
  description?: string;
  status: "information" | "urgent" | "warning" | string;
  date: string;
};
