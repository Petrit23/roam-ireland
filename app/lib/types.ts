// Shapes returned by the database (see supabase/migrations).
export type Category = 'nature' | 'history' | 'town' | 'adventure' | 'culture' | 'coast' | 'hidden_gem';

export type Place = {
  id: string;
  name: string;
  county_code: string;
  county_name: string;
  category: Category;
  lat: number;
  lng: number;
  radius_m: number;
  description: string;
  access_notes: string;
  safety_notes: string;
  image_url: string | null;
  info_url: string | null;
  attribution: string | null;
  visited: boolean;
};

export type Challenge = {
  id: string;
  place_id: string;
  title: string;
  task: string;
  difficulty: number;
  xp: number;
  evidence: 'gps' | 'gps_photo';
  is_weekly: boolean;
  active_from: string | null;
  active_to: string | null;
};

export type CheckInResult = {
  status: 'accepted' | 'pending' | 'rejected' | 'already_completed';
  reason: string | null;
  distance_m: number | null;
  xp_awarded: number;
  new_badges: string[];
  new_county: boolean;
};

export type Progress = {
  xp: number;
  level: number;
  places: number;
  counties: string[];
  badges: string[];
  pending: number;
};

export type LeaderboardRow = {
  user_id: string;
  display_name: string;
  xp: number;
  level: number;
  places: number;
  counties: number;
  is_me: boolean;
};

export type Badge = { code: string; name: string; description: string; tier: string };
export type County = { code: string; name: string; province: string; jurisdiction: 'IE' | 'NI' };
export type Profile = {
  id: string;
  display_name: string;
  visibility: 'private' | 'friends' | 'public';
  friend_code: string;
};
