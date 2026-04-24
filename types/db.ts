// Hand-written DB types; replace with `supabase gen types typescript` output once the project is live.

export type Profile = {
  id: string;
  display_name: string | null;
  friend_code: string;
  expo_push_token: string | null;
  avatar_url: string | null;
  created_at: string;
};

export type Vehicle = {
  id: string;
  owner_id: string;
  nickname: string | null;
  year: number | null;
  make: string | null;
  model: string | null;
  mpg: number;
  created_at: string;
};

export type Friendship = {
  user_id: string;
  friend_id: string;
  created_at: string;
};

export type RideStatus = 'draft' | 'active' | 'completed';

export type Ride = {
  id: string;
  driver_id: string;
  vehicle_id: string | null;
  origin_label: string | null;
  origin_lat: number | null;
  origin_lng: number | null;
  dest_label: string;
  dest_lat: number | null;
  dest_lng: number | null;
  distance_mi: number;
  mpg_snapshot: number;
  price_per_gal: number;
  total_cost: number;
  ride_code: string;
  status: RideStatus;
  scheduled_for: string;
  tolls_amount: number;
  extras_amount: number;
  created_at: string;
};

export type RideParticipant = {
  ride_id: string;
  passenger_id: string;
  share_amount: number;
  notified_at: string | null;
  created_at: string;
};

export type FriendRequestStatus = 'pending' | 'accepted' | 'rejected';

export type FriendRequest = {
  id: string;
  from_user_id: string;
  to_user_id: string;
  status: FriendRequestStatus;
  created_at: string;
  decided_at: string | null;
};

export type RidePostKind = 'driver_wanted' | 'passengers_wanted';
export type RidePostStatus = 'open' | 'cancelled' | 'fulfilled';

export type RidePost = {
  id: string;
  creator_id: string;
  kind: RidePostKind;
  origin_label: string | null;
  dest_label: string;
  scheduled_for: string;
  notes: string | null;
  status: RidePostStatus;
  distance_mi: number | null;
  mpg: number | null;
  price_per_gal: number | null;
  max_seats: number | null;
  tolls_amount: number;
  extras_amount: number;
  ride_code: string;
  created_at: string;
};

export type RidePostInterestRole = 'passenger' | 'driver';
export type RidePostInterestStatus = 'pending' | 'accepted';

export type RidePostMessage = {
  id: string;
  post_id: string;
  sender_id: string;
  content: string;
  read_by: string[];
  created_at: string;
};

export type RidePostInterest = {
  post_id: string;
  user_id: string;
  role: RidePostInterestRole;
  status: RidePostInterestStatus;
  created_at: string;
};
